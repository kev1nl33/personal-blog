/* 收藏原名留在 HTML。搜索和筛选都在本地完成，不请求访客位置。 */
(() => {
  const input = document.querySelector('#cafe-search');
  if (!input) return;
  const list = document.querySelector('#places');
  const count = document.querySelector('#cafe-count');
  const random = document.querySelector('#find-cafe');
  const district = document.querySelector('#district');
  const panel = document.querySelector('#cafe-map');
  const current = document.querySelector('#place-link');
  const details = list.closest('details');
  const normalize = value => value.normalize('NFKD').toLowerCase()
    .replace(/[\p{M}\p{P}\s]/gu, '').replaceAll('七九八', '798');
  const areas = new Map();
  const places = [...list.children].map((row, index) => {
    const link = row.querySelector('a');
    const name = link.querySelector('span').textContent;
    const caption = link.querySelector('small').textContent;
    const note = row.dataset.note?.trim() || '';
    if (note) {
      // 未标点的店和无法打开地图的访客，也可以从目录读到备注。
      const line = document.createElement('small');
      line.className = 'cafe-note';
      line.id = 'cafe-note-' + index;
      line.textContent = note;
      link.append(line);
    }
    const data = new URL(link.href).searchParams;
    const coords = data.get('coordinate')?.split(',').map(Number);
    const area = coords ? caption.split(' · ')[0] : '未标点';
    const terms = [name, data.get('name'), data.get('address'), area, note];
    const search = normalize(terms.join(' '));
    areas.set(area, (areas.get(area) || 0) + 1);
    return { row, link, name, caption, note, area, search, coords };
  });
  for (const [area, size] of [...areas].sort((a, b) => b[1] - a[1])) {
    if (area !== '未标点') district.add(new Option(area + ' · ' + size, area));
  }
  if (areas.has('未标点')) district.add(new Option('未标点 · ' + areas.get('未标点'), '未标点'));

  let visible = places;
  let selected;
  let map;
  let loading = false;
  function clear() {
    selected?.row.removeAttribute('data-picked');
    selected?.pin?.setAttribute('aria-pressed', 'false');
    current.hidden = true;
    selected = null;
  }
  function filter() {
    clear();
    const terms = input.value.trim().split(/\s+/).map(normalize);
    visible = places.filter(place => {
      const match = (!district.value || district.value === place.area) &&
        terms.every(term => place.search.includes(term));
      place.row.hidden = !match;
      return match;
    });
    const pins = visible.filter(place => place.coords);
    const total = visible.length + ' 个地点';
    let summary = total;
    if (!visible.length) summary = '没找到，换个词试试。';
    else if (!pins.length) summary += ' · 仅有店名';
    else if (map && pins.length !== visible.length) summary += ' · 已标 ' + pins.length + ' 个';
    count.textContent = summary;
    random.disabled = !visible.length;
    if (map) {
      panel.hidden = false;
      panel.toggleAttribute('data-empty', !pins.length);
      map.filter(pins, visible.length === places.length);
    }
    list.scrollTop = 0;
  }
  function writeCard(card, { name, caption, note }) {
    const title = document.createElement('strong');
    const address = document.createElement('span');
    title.textContent = name;
    address.textContent = caption;
    card.replaceChildren(title, address);
    if (note) {
      const line = document.createElement('p');
      line.className = 'cafe-note';
      line.textContent = note;
      card.append(line);
    }
  }
  function pick(place, origin) {
    clear();
    if (!place) return;
    selected = place;
    const { row, pin, link, coords } = place;
    row.dataset.picked = '';
    pin?.setAttribute('aria-pressed', 'true');
    if (origin !== 'list') {
      const delta = row.getBoundingClientRect().top - list.getBoundingClientRect().top;
      list.scrollTop += delta + (row.offsetHeight - list.clientHeight) / 2;
    }
    if (map && panel.offsetHeight) {
      current.href = link.href;
      writeCard(current, place);
      current.hidden = false;
      map.select(coords ? place : null, origin !== 'map');
      // 小屏上点列表后，让选中的店和地图一起回到视口。
      if (origin !== 'map' && panel.getBoundingClientRect().bottom < panel.offsetHeight * .65) {
        panel.scrollIntoView({ block: 'nearest' });
      }
    }
    if (origin === 'random') {
      (pin || link).focus({ preventScroll: true });
      if (!panel.offsetHeight) row.scrollIntoView({ block: 'nearest' });
    }
  }
  function enableLocation(place) {
    if (!place.coords) return;
    const { link, name } = place;
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.setAttribute('aria-label', '在图上查看' + name);
    pin.setAttribute('aria-pressed', 'false');
    pin.append(...link.childNodes);
    if (place.note) pin.setAttribute('aria-describedby', pin.querySelector('.cafe-note').id);
    link.setAttribute('aria-label', '在 Apple 地图打开' + name);
    link.title = '在 Apple 地图打开';
    link.before(pin);
    place.pin = pin;
    pin.addEventListener('click', () => pick(place, 'list'));
  }
  // 折叠时零地图请求。底图或 Canvas 失效时，店名仍是可用的 Apple 地图原始链接。
  async function showMap() {
    if (!details.open || loading || map || !window.Path2D) return;
    loading = true;
    try {
      const [{ createMap }, response] = await Promise.all([
        import('./coffee-streets.js?v=350dce0f'), fetch('assets/coffee-bar/beijing.json?v=b778791f')
      ]);
      if (!response.ok) return;
      const drawing = await response.json();
      map = createMap(panel, drawing, place => pick(place, 'map'), writeCard);
      if (!map) return;
      places.forEach(enableLocation);
      const previous = selected;
      filter();
      if (previous) pick(previous, 'map');
    } catch {
      panel.hidden = true;
    } finally {
      loading = false;
    }
  }
  input.addEventListener('input', filter);
  district.addEventListener('change', filter);
  random.addEventListener('click', () => {
    const pool = visible.length > 1 ? visible.filter(place => place !== selected) : visible;
    pick(pool[Math.floor(Math.random() * pool.length)], 'random');
  });
  input.closest('.cafe-controls').hidden = false;
  district.closest('label').hidden = false;
  details.addEventListener('toggle', showMap);
  filter();
  showMap();
})();
