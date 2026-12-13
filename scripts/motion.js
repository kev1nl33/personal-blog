/* 只在首屏以下的章节进入视口时提示一次，不移动正在点击的控件。 */
document.addEventListener('DOMContentLoaded', () => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches || !window.IntersectionObserver || !Element.prototype.animate) return;

  const targets = document.querySelectorAll('.section-heading, .journal-heading, .coffee-section-heading');
  if (!targets.length) return;
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (!reduced.matches) {
        target.animate([{opacity:.6, translate:'0 10px'}, {opacity:1, translate:'0'}],
          {duration:300, easing:'ease-out'});
      }
    }
  });
  for (const target of targets) {
    if (target.getBoundingClientRect().top > innerHeight) observer.observe(target);
  }
  reduced.addEventListener('change', () => observer.disconnect(), {once:true});
});
