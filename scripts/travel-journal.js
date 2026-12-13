/* 相邻的 2–3 张照片为一行，挑选总宽高比接近 2.5 的分组。
   只读 HTML 中已有的尺寸，在图片下载前留好位置，保留原图顺序。 */
function arrangePhotos(grid) {
    const photos = Array.from(grid.querySelectorAll('.journal-photo'));
    if (photos.length < 2) return;
    const ratios = photos.map(figure => {
        const image = figure.querySelector('img');
        return Number(image.getAttribute('width')) / Number(image.getAttribute('height'));
    });
    if (ratios.some(r => !Number.isFinite(r) || r <= 0)) return;

    const costs = Array(photos.length + 1).fill(Infinity);
    const rows = [];
    costs[photos.length] = 0;
    for (let start = photos.length - 2; start >= 0; start--) {
        for (let end = start + 2; end <= Math.min(start + 3, photos.length); end++) {
            const width = ratios.slice(start, end).reduce((sum, ratio) => sum + ratio, 0);
            const cost = (width - 2.5) ** 2 + costs[end];
            if (cost < costs[start]) {
                costs[start] = cost;
                rows[start] = {end, width};
            }
        }
    }

    for (let start = 0; start < photos.length; start = rows[start].end) {
        const {end, width} = rows[start];
        for (let i = start; i < end; i++) {
            photos[i].style.setProperty('--share', ratios[i] / width);
            photos[i].style.setProperty('--spaces', end - start - 1);
        }
    }
    grid.classList.add('is-justified');
}

function setupRoute(nav) {
    const links = Array.from(nav.querySelectorAll('a[href^="#"]'));
    const sections = links.map(link => document.getElementById(link.hash.slice(1)));
    if (!links.length || sections.some(section => !section)) return;
    const strip = nav.querySelector('.journal-index-inner');
    const masthead = document.querySelector('.site-nav');
    let current;
    let ticking = false;
    function update() {
        ticking = false;
        const line = masthead.offsetHeight + nav.offsetHeight + 50;
        let index = 0;
        for (let i = 1; i < sections.length; i++) {
            if (sections[i].getBoundingClientRect().top > line) break;
            index = i;
        }
        const active = links[index];
        if (active === current) return;
        current?.removeAttribute('aria-current');
        active.setAttribute('aria-current', 'location');
        current = active;
        if (strip.scrollWidth > strip.clientWidth) {
            strip.scrollLeft = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
        }
    }
    function requestUpdate() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(update);
    }
    window.addEventListener('scroll', requestUpdate, {passive:true});
    window.addEventListener('resize', requestUpdate);
    window.addEventListener('pageshow', requestUpdate);
    update();
}

function setupLightbox(dialog) {
    const links = Array.from(document.querySelectorAll('.journal-photo-link'));
    if (!links.length || !dialog || typeof dialog.showModal !== 'function') return;
    const image = dialog.querySelector('.journal-lightbox-image');
    const caption = dialog.querySelector('#lightbox-caption');
    const count = dialog.querySelector('[data-count]');
    let selected = 0;
    let trigger;
    let swipe;

    function showPhoto(index) {
        selected = (index + links.length) % links.length;
        const photo = links[selected].querySelector('img');
        image.src = links[selected].href;
        image.alt = caption.textContent = photo.alt;
        count.textContent = `${selected + 1} / ${links.length}`;
    }
    links.forEach((link, index) => {
        link.addEventListener('click', event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            trigger = link;
            showPhoto(index);
            dialog.showModal();
            document.body.classList.add('journal-viewing');
        });
    });

    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
    dialog.querySelector('[data-previous]').addEventListener('click', () => showPhoto(selected - 1));
    dialog.querySelector('[data-next]').addEventListener('click', () => showPhoto(selected + 1));
    dialog.addEventListener('keydown', event => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            showPhoto(selected + (event.key === 'ArrowRight' ? 1 : -1));
        }
    });
    image.addEventListener('touchstart', event => {
        swipe = event.touches.length === 1 ? event.touches[0] : null;
    }, {passive:true});
    image.addEventListener('touchcancel', () => { swipe = null; });
    image.addEventListener('touchend', event => {
        if (!swipe || event.touches.length) return;
        const {clientX, clientY} = event.changedTouches[0];
        const dx = clientX - swipe.clientX;
        const dy = clientY - swipe.clientY;
        swipe = null;
        if (Math.abs(dx) > 48 && Math.abs(dx) > 2 * Math.abs(dy)) {
            showPhoto(selected + (dx > 0 ? -1 : 1));
        }
    }, {passive:true});
    dialog.addEventListener('close', () => {
        document.body.classList.remove('journal-viewing');
        image.removeAttribute('src');
        trigger?.focus({preventScroll:true});
    });
}

document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.journal-grid').forEach(arrangePhotos);
    document.querySelectorAll('.journal-index[data-scrollspy]').forEach(setupRoute);
    setupLightbox(document.querySelector('.journal-lightbox'));
});
