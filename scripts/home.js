/* 三张静态封面由访客翻阅。默认封面和文章入口不依赖脚本。 */
document.addEventListener('DOMContentLoaded', () => {
  const tablist = document.querySelector('.cover-tabs');
  const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));

  const heading = document.querySelector('#cover-title');
  const highlight = heading.querySelector('span');
  const messages = panels.map(panel => document.querySelector(`[data-cover-for="${panel.id}"]`));
  const defaultTitle = heading.firstChild.textContent;
  const defaultHighlight = highlight.textContent;

  function showCover(index, focus = false, save = true) {
    tabs.forEach((tab, i) => {
      const active = index === i;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[i].hidden = !active;
      messages[i].inert = !active;
      messages[i].setAttribute('aria-hidden', String(!active));
    });
    const {title, highlight:marked} = messages[index].dataset;
    heading.firstChild.textContent = title || defaultTitle;
    highlight.textContent = marked || defaultHighlight;
    if (focus) tabs[index].focus({preventScroll:true});
    if (save) {
      const url = new URL(location.href);
      if (index) url.searchParams.set('cover', tabs[index].id.slice(4));
      else url.searchParams.delete('cover');
      if (url.href !== location.href) history.replaceState(history.state, '', url);
    }
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => showCover(i));
    tab.addEventListener('keydown', event => {
      const destinations = {
        ArrowLeft: (i - 1 + tabs.length) % tabs.length,
        ArrowRight: (i + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1
      };
      if (!Object.hasOwn(destinations, event.key)) return;
      event.preventDefault();
      showCover(destinations[event.key], true);
    });
  });
  const requested = new URLSearchParams(location.search).get('cover');
  const initial = tabs.findIndex(tab => tab.id === 'tab-' + requested);
  if (initial > 0) showCover(initial, false, false);
  tablist.hidden = false;

  // 与搜索共用按需索引。网络不可用时，从页面已有的标题中随机挑选。
  const shuffle = document.querySelector('[data-shuffle]');
  shuffle.hidden = false;
  shuffle.addEventListener('click', async () => {
    if (shuffle.hasAttribute('aria-busy')) return;
    shuffle.setAttribute('aria-busy', 'true');
    let choices;
    try {
      const entries = await window.siteSearch.loadIndex();
      choices = entries
        .filter(item => item.type === 'essay' && item.category !== '札记' && /^[\w-]+\.html$/.test(item.url))
        .map(item => item.url);
    } catch {
      choices = [];
    }
    if (!choices.length) {
      choices = Array.from(document.querySelectorAll('.blog-card-title a'), link => link.href);
    }
    shuffle.removeAttribute('aria-busy');
    window.location.assign(choices[Math.floor(Math.random() * choices.length)] || 'blog.html');
  });
});
