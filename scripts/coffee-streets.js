/* 北京街区示意。线条由本地 OpenStreetMap 路网简化而来，来源见 assets/coffee-bar/SOURCES.md。
   原点是东经 116.4、北纬 39.92，平面上每格约 10 米。标记只取自收藏链接。 */
const lightPalette = {
  land: '#eae3d5', parks: '#cbd1b6', water: '#a7c5c7',
  lanes: '#faf7ed', streets: '#fffaf2', roads: '#fffbf2', ringEdge: '#c3b397', rings: '#fff9ea',
  halo: '#f7f3e8df', district: '#594c3f', label: '#746857',
  pin: '#ae3c14', cluster: '#392719', contrast: '#fffaf1', picked: '#ee490f', highlight: '#bb330d'
};
const darkPalette = {
  land: '#24241f', parks: '#304235', water: '#31505c',
  lanes: '#353530', streets: '#41413a', roads: '#535249', ringEdge: '#373429', rings: '#796c54',
  halo: '#1c1c19eb', district: '#ecebe4', label: '#c9c5b9',
  pin: '#ffad72', cluster: '#f1d8af', contrast: '#201b15', picked: '#ff763d', highlight: '#ffd5ac'
};

export function createMap(panel, drawing, choose, writeCard) {
  const canvas = panel.querySelector('#streets');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const area = panel.querySelector('#map-area');
  const controls = panel.querySelector('.map-zoom');
  const plus = panel.querySelector('#map-plus');
  const minus = panel.querySelector('#map-minus');
  const preview = panel.querySelector('#map-preview');
  const card = panel.querySelector('#place-link');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const paths = {};
  for (const key of ['parks', 'water', 'rivers', 'rings', 'streets', 'lanes', 'roads']) {
    paths[key] = new Path2D(drawing[key]);
  }

  const clamp = (n, a, b) => Math.max(a, Math.min(n, b));
  let width, height, scale, minimum;
  let camera, points = [], active, groups = [], region = 'city';
  const maximum = 5;
  const city = () => ({ x: 94, y: -218, k: Math.min(width / 2200, height / 1580) });
  const xOf = x => (x - camera.x) * camera.k + width / 2;
  const yOf = y => (y - camera.y) * camera.k + height / 2;

  function bounds(items) {
    const xs = items.map(p => p.x);
    const ys = items.map(p => p.y);
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    const k = Math.min((width - 72) / Math.max(1, right - left),
      (height - 134) / Math.max(1, bottom - top), 1.45);
    return { x: (left + right) / 2, y: (top + bottom) / 2 - 17 / k, k };
  }
  // 相近的点合为一枚带数量的圆章，点击放大后按新比例重新分开。
  function clusters() {
    const visible = [];
    for (const point of points) {
      const x = xOf(point.x), y = yOf(point.y);
      if (point === active || x < -10 || x > width + 10 || y < -10 || y > height + 10) continue;
      const near = visible.find(g => Math.hypot(x - g.x, y - g.y) < 28);
      if (near) {
        const n = near.items.push(point);
        near.x += (x - near.x) / n;
        near.y += (y - near.y) / n;
      } else visible.push({ x, y, items: [point] });
    }
    if (active) visible.push({ x: xOf(active.x), y: yOf(active.y), items: [active], picked: true });
    return visible;
  }

  function streets(colors) {
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(camera.k, camera.k);
    ctx.translate(-camera.x, -camera.y);
    ctx.lineCap = ctx.lineJoin = 'round';
    function fill(name, color) {
      ctx.fillStyle = color;
      ctx.fill(paths[name]);
    }
    function stroke(name, color, size) {
      ctx.lineWidth = size / camera.k;
      ctx.strokeStyle = color;
      ctx.stroke(paths[name]);
    }
    const k = clamp(Math.sqrt(camera.k * 4), .6, 2.65);
    fill('parks', colors.parks);
    fill('water', colors.water);
    stroke('rivers', colors.water, 1.45 * k);
    if (camera.k > .43) stroke('lanes', colors.lanes, .82 * k);
    if (camera.k > .105) stroke('streets', colors.streets, .97 * k);
    stroke('roads', colors.roads, 1.85 * k);
    stroke('rings', colors.ringEdge, 3.55 * k);
    stroke('rings', colors.rings, 2.1 * k);
    ctx.restore();
  }
  function labels(colors) {
    const used = groups.map(g => [g.x, g.y, g.items.length > 1 ? 17 : 10]);
    for (const [name, [x, y]] of Object.entries(drawing.labels)) {
      const major = name.endsWith('区') && name !== '798艺术区';
      if ((major && camera.k > .53) || (!major && camera.k < .12)) continue;
      const sx = xOf(x), sy = yOf(y);
      const size = major ? 14 : 12;
      const half = name.length * size / 2 + 4;
      if (sx < half || sx > width - half || sy < 14 || sy > height - 18) continue;
      if (used.some(([u, v, r]) => Math.abs(sx - u) < half + r && Math.abs(sy - v) < 21)) continue;
      used.push([sx, sy, half]);
      ctx.font = (major ? '650 ' : '500 ') + size + 'px system-ui, sans-serif';
      ctx.strokeStyle = colors.halo;
      ctx.lineWidth = 3;
      ctx.strokeText(name, sx, sy);
      ctx.fillStyle = major ? colors.district : colors.label;
      ctx.fillText(name, sx, sy);
    }
  }
  function marker({ x, y, items, picked }, colors) {
    const n = items.length;
    const r = picked ? 10 : n === 1 ? 6 : n > 9 ? 16 : 13;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = picked ? colors.picked : n > 1 ? colors.cluster : colors.pin;
    ctx.fill();
    ctx.lineWidth = picked ? 3 : 1.65;
    ctx.strokeStyle = colors.contrast;
    ctx.stroke();
    if (n > 1) {
      ctx.fillStyle = colors.contrast;
      ctx.font = 'bold 12px Menlo, monospace';
      ctx.fillText(String(n), x, y + .6);
    }
    if (picked) {
      ctx.beginPath();
      ctx.arc(x, y, 15, 0, Math.PI * 2);
      ctx.strokeStyle = colors.highlight;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // 预览不改变已选店铺，也不触发镜头移动。悬浮卡片跟随标点而非鼠标。
  let hovered;
  function hidePreview() {
    if (!hovered) return;
    hovered = null;
    preview.hidden = true;
    canvas.style.cursor = 'grab';
  }
  function showPreview(group) {
    if (!group || group.picked) return hidePreview();
    if (hovered === group) return;
    hovered = group;
    canvas.style.cursor = 'pointer';
    const { x, y, items } = group;
    if (items.length === 1) writeCard(preview, items[0].place);
    else writeCard(preview, {
      name: '附近 ' + items.length + ' 家',
      caption: camera.k >= maximum * .99 ? '点选一家，查看店铺详情' : '点这里放大地图'
    });
    preview.hidden = false;
    panel.style.setProperty('--pin-x',x+'px');
    panel.style.setProperty('--pin-y',y+'px');
    panel.style.setProperty('--pin-size',items.length===1 ? '24px' : '40px');
    preview.style.width = '';
    const top = y - preview.offsetHeight - 22;
    const nearZoom = top < controls.offsetTop + controls.offsetHeight + 8 &&
      x + preview.offsetWidth / 2 > controls.offsetLeft - 8;
    const below = top < 8 || (nearZoom && y + preview.offsetHeight + 48 <= height);
    // 矮屏上方是缩放键，长备注可以借用它左侧的空间。
    if (nearZoom && !below && controls.offsetLeft > 230 && x <= controls.offsetLeft + 32) {
      preview.style.width = Math.min(preview.offsetWidth,controls.offsetLeft - 16) + 'px';
    }
    const w = preview.offsetWidth, h = preview.offsetHeight;
    const right = nearZoom && !below && x <= controls.offsetLeft + 32 ? controls.offsetLeft : width;
    preview.style.left = clamp(x - w / 2, 8, right - w - 8) + 'px';
    preview.style.top = clamp(below ? y + 22 : y - h - 22, 8, height - h - 25) + 'px';
  }
  function drawMap() {
    if (!camera) return;
    const colors = document.documentElement.dataset.theme === 'dark' ? darkPalette : lightPalette;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = colors.land;
    ctx.fillRect(0, 0, width, height);
    streets(colors);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    labels(colors);
    groups.forEach(group => marker(group, colors));
  }
  function paint() {
    hidePreview();
    groups = clusters();
    drawMap();
    plus.disabled = camera.k >= maximum;
    minus.disabled = camera.k <= minimum;
    area.textContent = region === 'city' ? '看全图' : '回城区';
  }
  // 换肤只重绘画布，保持当前镜头、选中的店和悬浮预览。
  window.addEventListener('themechange', drawMap);
  let frame;
  function move(to, animate = false) {
    cancelAnimationFrame(frame);
    to.x = clamp(to.x, -5600, 4000);
    to.y = clamp(to.y, -6200, 3000);
    to.k = clamp(to.k, minimum, maximum);
    const start = camera;
    const then = performance.now();
    function draw(time) {
      const t = 1 - (1 - clamp((time - then) / 320, 0, 1)) ** 3;
      camera = {
        x: start.x + (to.x - start.x) * t,
        y: start.y + (to.y - start.y) * t,
        k: start.k * Math.pow(to.k / start.k, t)
      };
      if (t < 1) frame = requestAnimationFrame(draw);
      else camera = to;
      paint();
    }
    if (animate && camera && !reduced.matches) frame = requestAnimationFrame(draw);
    else { camera = to; paint(); }
  }
  function resize() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    minimum = Math.min(width / 11500, height / 11900);
    scale = Math.min(devicePixelRatio, 2.5);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    move(region === 'city' || !points.length ? city() : region === 'all' ? bounds(points) : camera);
  }
  function zoom(factor, x = width / 2, y = height / 2, animate = false) {
    const k = clamp(camera.k * factor, minimum, maximum);
    const d = 1 / camera.k - 1 / k;
    region = 'detail';
    move({ x: camera.x + (x - width / 2) * d, y: camera.y + (y - height / 2) * d, k }, animate);
  }
  function pan(dx, dy) {
    region = 'detail';
    const { x, y, k } = camera;
    move({ x: x - dx / k, y: y - dy / k, k });
  }
  function overview(scope) {
    region = scope;
    active = null;
    choose(null);
    move(region === 'city' || !points.length ? city() : bounds(points), true);
  }
  function focusGroup(group) {
    if (!group) return;
    const items = group.items;
    if (items.length === 1 || camera.k >= maximum * .99) {
      choose(items[0].place);
      return;
    }
    region = 'detail';
    const next = bounds(items);
    next.k = Math.max(camera.k * 1.9, next.k);
    move(next, true);
  }
  area.addEventListener('click', () => overview(region === 'city' ? 'all' : 'city'));
  plus.addEventListener('click', () => zoom(1.75, width / 2, height / 2, true));
  minus.addEventListener('click', () => zoom(1 / 1.75, width / 2, height / 2, true));

  const pointers = new Map();
  let press;
  function hit(x,y) {
    let closest, distance=16;
    for (const group of groups) {
      const d=Math.hypot(x-group.x,y-group.y);
      if (d<=distance) { closest=group; distance=d; }
    }
    return closest;
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    hidePreview();
    cancelAnimationFrame(frame);
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, event);
    press = pointers.size === 1 ? event : null;
  });
  canvas.addEventListener('pointerleave', hidePreview);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && hovered) {
      event.preventDefault();
      hidePreview();
    }
  });
  canvas.addEventListener('pointermove', event => {
    const before = pointers.get(event.pointerId);
    if (!before) {
      if (event.pointerType !== 'touch') showPreview(hit(event.offsetX, event.offsetY));
      return;
    }
    const dx = event.clientX - before.clientX;
    const dy = event.clientY - before.clientY;
    if (press && Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) < 5) return;
    press = null;
    pointers.set(event.pointerId, event);
    canvas.style.cursor = 'grabbing';
    const other = [...pointers.values()].find(p => p !== event);
    if (!other) { pan(dx, dy); return; }
    const dist = p => Math.max(1, Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY));
    pan(dx / 2, dy / 2);
    zoom(dist(event) / dist(before), (event.offsetX + other.offsetX) / 2, (event.offsetY + other.offsetY) / 2);
  });
  canvas.addEventListener('pointerup', event => {
    canvas.style.cursor = 'grab';
    if (press && pointers.size === 1) focusGroup(hit(event.offsetX, event.offsetY));
  });
  canvas.addEventListener('lostpointercapture', event => {
    pointers.delete(event.pointerId);
    press = null;
  });
  canvas.addEventListener('wheel', event => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    zoom(Math.exp(clamp(-event.deltaY * .01, -.5, .5)), event.offsetX, event.offsetY);
  }, { passive: false });
  canvas.addEventListener('keydown', event => {
    const direction = { ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70] }[event.key];
    if (direction) pan(...direction);
    else if (event.key === 'Home') overview('city');
    else if (['+', '=', '-'].includes(event.key)) zoom(event.key === '-' ? .625 : 1.6);
    else return;
    event.preventDefault();
  });
  new ResizeObserver(resize).observe(canvas);
  return {
    filter(places, cityView) {
      points = places.map(place => {
        const [lat, lon] = place.coords;
        return { place, x: (lon - 116.4) * 8540, y: (39.92 - lat) * 11120 };
      });
      region = cityView ? 'city' : 'all';
      active = null;
      resize();
    },
    select(place, center) {
      active = points.find(point => point.place === place);
      if (!camera) return;
      // 按卡片的实际高度留出空间，窄屏上的多行备注也不会盖住选中的点。
      const available = height - card.offsetHeight - 31;
      if (active && (center || yOf(active.y) > available - 22 || yOf(active.y) < 70)) {
        region = 'detail';
        const k = Math.max(camera.k, center ? .81 : .39);
        move({ x: active.x, y: active.y + (height - available - 48) / (2 * k), k }, true);
      } else paint();
    }
  };
}
