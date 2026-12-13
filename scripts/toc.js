document.addEventListener('DOMContentLoaded', () => {
  const content = document.querySelector('.article-content');
  const panel = document.querySelector('.article-toc');
  const list = document.getElementById('toc-list');
  if (!content || !panel || !list) return;

  const header = document.querySelector('.article-header');
  const layout = document.querySelector('.article-layout');
  const small = window.matchMedia('(max-width: 1100px)');
  const details = panel.querySelector('details');
  const headings = Array.from(content.querySelectorAll('h2,h3'));
  const hasChapters = headings.some(heading => heading.tagName === 'H2');

  // 不改变文章本身的结构。窄屏上把目录移到题记之后，确保读者先看到标题。
  function positionOutline() {
    details.open = !small.matches;
    if (small.matches) header.after(panel);
    else layout.append(panel);
  }

  // 在小屏上允许短题记单独一行。标题的原字符、链接和已有内联标记保持原样。
  function groupTitle() {
    const title = header.querySelector('h1');
    if (!title || title.childElementCount) return;
    const match = title.textContent.match(/^(.{3,10}：)(.{7,})$/u);
    const text = match ? match[2] : title.textContent;
    if (match) {
      const lead = document.createElement('span');
      lead.className = 'title-lead';
      lead.textContent = match[1];
      title.replaceChildren(lead);
    } else {
      title.replaceChildren();
    }
    // 把数量与单位放在一起，例如“一年多”或“77 篇”，避免在行尾拆开。
    const parts = text.split(/((?:[〇零一二两三四五六七八九十百千万]+|\d+)\s*[年月周天篇号倍磅岁个万亿](?:多|半)?)/u);
    parts.forEach((part, index) => {
      if (index % 2 === 0) return title.append(part);
      const measure = document.createElement('span');
      measure.className = 'title-measure';
      measure.textContent = part;
      title.append(measure);
    });
  }

  function setupReadingMode() {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'reading-mode';
    button.dataset.readingMode = '';
    button.setAttribute('aria-pressed', 'false');
    button.innerHTML = '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 7V2h5m6 0h5v5M2 13v5h5m6 0h5v-5"/></svg><span>专注阅读</span>';
    const label = button.querySelector('span');
    header.querySelector('.breadcrumb').after(button);
    const exit = document.createElement('button');
    exit.type = 'button';
    exit.className = 'reading-exit text-link';
    exit.textContent = '退出专注阅读';
    exit.hidden = true;
    document.querySelector('.article-end')?.append(exit);

    function toggleMode(quiet) {
      const before = content.getBoundingClientRect().top;
      document.body.classList.toggle('reading-quiet', quiet);
      button.setAttribute('aria-pressed', String(quiet));
      label.textContent = quiet ? '退出专注' : '专注阅读';
      exit.hidden = !quiet;
      if (!quiet && small.matches) details.open = false;
      const url = new URL(location.href);
      if (quiet) url.searchParams.set('view', 'focus');
      else url.searchParams.delete('view');
      if (url.href !== location.href) history.replaceState(history.state, '', url);
      if (before < 0) {
        window.scrollBy({top:content.getBoundingClientRect().top - before, behavior:'instant'});
      }
      updateCurrent();
    }
    if (new URLSearchParams(location.search).get('view') === 'focus') toggleMode(true);
    exit.addEventListener('click', () => {
      toggleMode(false);
      document.querySelector('.article-end a')?.focus({preventScroll:true});
    });
    button.addEventListener('click', () => toggleMode(!document.body.classList.contains('reading-quiet')));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !event.defaultPrevented && document.body.classList.contains('reading-quiet')) {
        toggleMode(false);
        button.focus({preventScroll:true});
      }
    });
  }

  const existing = new Set(Array.from(document.querySelectorAll('[id]'), el => el.id));
  const links = headings.map((heading, index) => {
    if (!heading.id) {
      let id = 'section-' + (index + 1);
      while (existing.has(id)) id += '-a';
      heading.id = id;
      existing.add(id);
    }
    const link = document.createElement('a');
    link.href = '#' + encodeURIComponent(heading.id);
    link.textContent = heading.textContent;
    if (hasChapters && heading.tagName === 'H3') link.className = 'toc-sub';
    list.appendChild(link);
    return link;
  });

  let pending = false;
  let active;
  function updateCurrent() {
    pending = false;
    const line = document.body.classList.contains('reading-quiet') ? 60 : 140;
    const current = links[Math.max(0, headings.findLastIndex(h => h.getBoundingClientRect().top <= line))];
    if (current === active) return;
    active?.removeAttribute('aria-current');
    current?.setAttribute('aria-current', 'location');
    active = current;
    if (!small.matches && details.open && active && panel.scrollHeight > panel.clientHeight) {
      const top = active.offsetTop - panel.scrollTop;
      if (top < 0 || top + active.offsetHeight > panel.clientHeight) {
        panel.scrollTop = active.offsetTop - (panel.clientHeight - active.offsetHeight) / 2;
      }
    }
  }
  function scheduleUpdate() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(updateCurrent);
  }
  if (document.documentElement.lang.startsWith('zh')) {
    groupTitle();
    setupReadingMode();
  }
  if (!headings.length) return;
  panel.hidden = false;
  positionOutline();
  small.addEventListener('change', () => {
    positionOutline();
    scheduleUpdate();
  });
  window.addEventListener('scroll', scheduleUpdate, {passive:true});
  window.addEventListener('resize', scheduleUpdate);
  updateCurrent();
});
