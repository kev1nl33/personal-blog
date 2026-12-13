document.addEventListener('DOMContentLoaded', () => {
  const grid = document.getElementById('blogGrid');
  if (!grid) return;
  const years = [...grid.querySelectorAll('.archive-year')];
  const cards = [...grid.querySelectorAll('.blog-card')];
  const input = document.getElementById('searchInput');
  const tag = document.getElementById('tagFilter');
  const type = document.getElementById('typeFilter');
  const tagButtons = [...document.querySelectorAll('.tag-btn')];
  const moreTags = document.getElementById('moreTags');
  const clear = document.getElementById('searchClear');
  const reset = document.getElementById('resetFilters');
  const clearSelection = document.getElementById('clearSelection');
  const compactView = document.getElementById('compactView');
  const results = document.querySelector('.archive-results');
  const masthead = document.querySelector('.site-nav');
  const tagPanel = document.querySelector('.archive-tags');
  const compactScreen = window.matchMedia('(max-width: 800px)');
  const count = document.getElementById('searchCount');
  const empty = document.getElementById('searchEmpty');
  const buttons = [...document.querySelectorAll('.category-btn')];
  let category = 'all';
  const records = cards.map(card => ({card, category:card.dataset.category, type:card.dataset.type,
    tags:card.dataset.tags.split(',').filter(Boolean),
    text:[card.querySelector('h2').textContent,card.querySelector('p').textContent,card.dataset.tags].join(' ').toLocaleLowerCase()}));
  function applyFilters(save = false, replace = false) {
    const query = input.value.trim().toLocaleLowerCase();
    let visible = 0;
    records.forEach(record => {
      const match = (category === 'all' || category === record.category) &&
        (type.value === 'all' || type.value === record.type) &&
        (tag.value === 'all' || record.tags.includes(tag.value)) && (!query || record.text.includes(query));
      record.card.hidden = !match;
      if (match) visible++;
    });
    years.forEach(heading => {
      heading.hidden = !records.some(record => !record.card.hidden && record.card.querySelector('time').dateTime.startsWith(heading.dataset.year));
    });
    buttons.forEach(button => {
      const active = button.dataset.category === category;
      button.classList.toggle('active',active); button.setAttribute('aria-pressed',String(active));
    });
    tagButtons.forEach(button => {
      const active = button.dataset.tag === tag.value;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
      if (active && moreTags.contains(button)) moreTags.open = true;
    });
    const filtered = Boolean(query || category !== 'all' || tag.value !== 'all' || type.value !== 'all');
    clearSelection.hidden = !filtered || !visible;
    count.textContent = filtered ? `已筛选出 ${visible} 篇相关文章` : `共 ${visible} 篇文章`;
    empty.hidden = visible !== 0;
    clear.hidden = input.value === '';
    if (save) {
      const url = new URL(location.href);
      for (const [key,value] of [['type',type.value === 'all' ? '' : type.value],['category',category === 'all' ? '' : category],['q',input.value],['tag',tag.value === 'all' ? '' : tag.value]]) {
        if (value) url.searchParams.set(key,value); else url.searchParams.delete(key);
      }
      if (url.href !== location.href) {
        if (replace) history.replaceState(history.state, '', url);
        else history.pushState(null, '', url);
      }
      if (!compactScreen.matches && results.getBoundingClientRect().top < masthead.offsetHeight) {
        results.scrollIntoView({block:'start',behavior:'instant'});
      }
    }
  }
  function restore() {
    const params = new URLSearchParams(location.search);
    category = buttons.some(b => b.dataset.category === params.get('category')) ? params.get('category') : 'all';
    type.value = [...type.options].some(o => o.value === params.get('type')) ? params.get('type') : 'all';
    input.value = params.get('q') || '';
    tag.value = [...tag.options].some(o => o.value === params.get('tag')) ? params.get('tag') : 'all';
    if (tag.value !== 'all') tagPanel.open = true;
    applyFilters();
  }
  buttons.forEach(button => button.addEventListener('click', () => {category=button.dataset.category;applyFilters(true);}));
  // 同一次输入只占一个历史记录，返回时恢复输入前的目录。
  let editing = false;
  input.addEventListener('input', () => {
    applyFilters(true, editing);
    editing = true;
  });
  input.addEventListener('blur', () => { editing = false; });
  tagButtons.forEach(button => button.addEventListener('click', () => {
    tag.value = tag.value === button.dataset.tag ? 'all' : button.dataset.tag;
    applyFilters(true);
  }));
  type.addEventListener('change', () => applyFilters(true));
  tag.addEventListener('change', () => applyFilters(true));
  clear.addEventListener('click', () => { input.value='';applyFilters(true);input.focus(); });
  function resetFilters() {
    category = 'all';
    input.value = '';
    tag.value = 'all';
    type.value = 'all';
    applyFilters(true);
    input.focus();
  }
  reset.addEventListener('click', resetFilters);
  clearSelection.addEventListener('click', resetFilters);
  compactView.hidden = false;
  compactView.addEventListener('click', () => {
    compactView.setAttribute('aria-pressed', String(grid.classList.toggle('is-compact')));
  });
  function syncTagPanel() {
    tagPanel.open = !compactScreen.matches || tag.value !== 'all';
  }
  syncTagPanel();
  compactScreen.addEventListener('change', syncTagPanel);
  window.addEventListener('popstate', restore);
  window.addEventListener('keydown', event => {
    if (event.defaultPrevented) return;
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.closest('input,textarea,select,[contenteditable]')) {
      event.preventDefault();input.focus();
    }
  });
  restore();
});
