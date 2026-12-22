/* 屏幕上的纸张和印章以同一组像素合成 PNG。字体、图形均来自本地。 */
(() => {
  const bar = window.CoffeeBar ||= {};
  const ink = '#221b15';
  const serif = '"Songti SC", "STSong", "Noto Serif CJK SC", "SimSun", serif';
  const mono = '"Courier New", Menlo, monospace';

  function line(ctx, d, width = 1.7, fill) {
    const path = new Path2D(d);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(path);
    }
    ctx.lineWidth = width;
    ctx.strokeStyle = ink;
    ctx.stroke(path);
  }

  function machines(ctx) {
    ctx.save();
    ctx.translate(394, 126);
    ctx.lineCap = ctx.lineJoin = 'round';
    // P80，侧面研磨腔、刻度、出粉嘴与双按键。
    ctx.save();
    ctx.translate(76, 91);
    ctx.rotate(-.386);
    line(ctx, 'M-24-8l-30 38 12 9 20-25m-27 15 20-25', 2, '#ddd3c2');
    line(ctx, 'M-24-49v-26q24-5 48 0v26z', 2, '#eee5d6');
    line(ctx, 'M-23-74q22 4 46 0M-19-72v23m3-22v22m33-22v22m4-23v22', 1.25);
    line(ctx, 'M-31 36v-85q30-4 62 0V60Z', 2.3, '#f6edde');
    line(ctx, 'M-31-47q32 4 62 0M-31-28q30 4 62 0M-30 35l58 22', 1.3);
    for (const x of [-28,-25,-22,-19,19,25,28]) {
      line(ctx, `M${x}-45V${47 + x * .37}`, x === 19 ? 1 : 1.6);
    }
    for (let x = -20; x <= 20; x += 3) line(ctx, `M${x}-50v${x % 5 ? -3 : -6}`, 1.1);
    for (const y of [19,32]) {
      ctx.beginPath();
      ctx.arc(7, y, 4, 0, Math.PI * 2);
      ctx.lineWidth = 2.1;
      ctx.stroke();
    }
    ctx.restore();
    line(ctx, 'M16 135H126l-1 7q-52 2-109 0ZM20 135v6m92-6v6m5-6v6m5-6v6M35 116h17v3H35', 2.1);
    // KD-310GB，机顶豆仓、压力表、木柄与接水盘。
    ctx.translate(154, 0);
    line(ctx, 'M17 27V10Q39 5 66 10v17l-10 9v6H26v-6Z', 2, '#e8decc');
    line(ctx, 'M17 11q24 4 49 0M18 24h47m-47 3h47M25 34h34M21 12v11m5-9v9m35-10v10M30 37h23', 1.4);
    line(ctx, 'M8 42h83l19 5v89H7ZM90 43v93M6 67h84M9 71h75v43H9Z', 2.4, '#e4d9c8');
    for (let x = 12; x < 83; x += 4) line(ctx, `M${x} 73l-2 38`, 1);
    for (let x = 94; x < 109; x += 3) line(ctx, `M${x} 49v83`, 1.2);
    line(ctx, 'M14 52h5v5h-5zm9 0h17v5H23zM99 55h15v8H99zM31 72h26v12H31zm1-3q12-19 24 0ZM36 84v6h16v-6M71 66v15l10 23h-5l-10-22V67m-51 1v37', 2, '#f1e7d7');
    line(ctx, 'M44 84L22 94q-6 6 1 11L46 90zM3 115h89v19H3ZM3 119h89m-81 16v7h14v-7m43 0v7h14v-7m10 0v7h13v-7', 2.2, '#f6eddd');
    line(ctx, 'M24 97l15-8M12 122h65m-65 3h65m-65 3h65M44 65v15m4-16v16', 1);
    for (const x of [61,71,81]) {
      ctx.beginPath();
      ctx.arc(x, 55, 2.6, 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  }

  function print(ctx, value, x, y, size, family, maxWidth, tracking = 0) {
    ctx.font = `bold ${size}px ${family}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = tracking + 'px';
    const scale = Math.min(1, maxWidth / ctx.measureText(value).width);
    if (scale < 1) ctx.font = `bold ${size * scale}px ${family}`;
    ctx.fillText(value, x, y, maxWidth);
  }

  // 长篇名优先在标点后换行，保留书名号和完整出处。
  function printSource(ctx, title) {
    const source = '《' + title + '》';
    ctx.font = 'bold 26px ' + serif;
    if (ctx.measureText(source).width <= 630) {
      print(ctx, source, 37, 563, 30, serif, 634, .78);
      return;
    }
    const chars = Array.from(source);
    const mid = Math.floor(chars.length / 2);
    let cut = mid;
    let best = Infinity;
    for (let i = 1; i < chars.length; i++) {
      if (/[《「（]/.test(chars[i-1]) || /[。，：？！」》） ]/.test(chars[i])) continue;
      if (/[A-Za-z0-9]/.test(chars[i-1]) && /[A-Za-z0-9]/.test(chars[i])) continue;
      const score = Math.abs(i - mid) - (/[，：？！]/.test(chars[i-1]) ? 6 : 0);
      if (score < best) { best = score; cut = i; }
    }
    print(ctx, chars.slice(0, cut).join('').trim(), 37, 550, 28, serif, 634);
    print(ctx, chars.slice(cut).join('').trim(), 51, 587, 28, serif, 620);
  }

  function paper(ctx) {
    const edge = new Path2D('M0 0H720V602a19 19 0 0 0 0 38V832');
    for (let x = 720; x > 0; x -= 24) {
      edge.quadraticCurveTo(x - 6, 824, x - 12, 832);
      edge.quadraticCurveTo(x - 18, 840, x - 24, 832);
    }
    edge.lineTo(0, 640);
    edge.arc(0, 621, 19, Math.PI / 2, -Math.PI / 2, true);
    edge.closePath();
    ctx.clip(edge);
    ctx.fillStyle = '#fcf4e7';
    ctx.fillRect(0, 0, 720, 840);
    // 纸纤维是可平铺的小纹理，避免逐帧生成。
    const tile = document.createElement('canvas');
    tile.width = tile.height = 160;
    const grain = tile.getContext('2d');
    const dots = grain.createImageData(160, 160);
    for (let i = 0; i < dots.data.length; i += 4) {
      dots.data[i] = 96;
      dots.data[i + 1] = 76;
      dots.data[i + 2] = 54;
      dots.data[i + 3] = Math.floor(Math.random() ** 6 * 5) * 5;
    }
    grain.putImageData(dots, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = ctx.createPattern(tile, 'repeat');
    ctx.fillRect(0, 0, 720, 840);
  }

  function drawSeal(canvas) {
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.translate(285, 170);
    ctx.rotate(-.29);
    ctx.strokeStyle = ctx.fillStyle = '#ab3517';
    for (const [r, width] of [[0,7],[11,2]]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, 244 - r, 113 - r, 0, 0, Math.PI * 2);
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    print(ctx, 'Kevin 请客', 0, 26, 86, 'Georgia, ' + serif, 404, 2);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = .76;
    for (let i = 0; i < 3100; i++) {
      ctx.fillRect(Math.random() * 500 - 250, Math.random() * 230 - 115, Math.random() * 5, Math.random() * 3);
    }
    ctx.restore();
  }

  function drawTicket(canvas, info) {
    const { drink, name, number, lines, title } = info;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(2, 2);
    paper(ctx);
    ctx.fillStyle = ink;
    print(ctx, 'KEVIN’S COFFEE', 49, 60, 30, mono, 394, 3.3);
    ctx.textAlign = 'right';
    print(ctx, 'No. ' + number, 670, 60, 29, mono, 200, 1.5);
    ctx.textAlign = 'left';
    line(ctx, 'M49 92H671M49 287H671', 2);
    print(ctx, name, 47, 197, 58, serif, 325, 1.6);
    print(ctx, drink, 49, 248, 30, mono, 330, 4.6);
    machines(ctx);
    ctx.fillStyle = ink;
    const size = Math.min(63, 645 / Math.max(...lines.map(s => Array.from(s).length)));
    lines.forEach((text, i) => print(ctx, text, 44, 403 + i * 88, size, serif, 645));
    printSource(ctx, title);
    ctx.fillStyle = '#937f65';
    for (let x = 36; x <= 684; x += 18) {
      ctx.beginPath();
      ctx.arc(x, 621, 2.45, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = ink;
    print(ctx, 'P80  ×  KD-310GB', 53, 698, 29, mono, 327, 1.6);
    // 装饰条纹随券号变化，不含个人信息。
    for (let x = 54, i = 0; x < 367; i++) {
      const width = 2 + (Number(number) + i * 17 + i % 3) % 8;
      ctx.fillRect(x, 721, width, 55);
      x += width + (i % 4 + 1) * 2;
    }
    ctx.restore();
    canvas.setAttribute('aria-label', `Kevin 的${name}券，编号 ${number}。${lines.join('')} 出自《${title}》。Kevin 请客。`);
  }

  bar.createTicket = function () {
    const canvas = document.querySelector('#ticket');
    const seal = document.querySelector('#seal');
    const save = document.querySelector('#save');
    const read = document.querySelector('#read');
    const quotes = document.querySelector('#excerpts').content;
    let counts = {};
    const key = 'kevin.coffee.v1';
    const loadCount = () => {
      try {
        const stored = JSON.parse(localStorage.getItem(key));
        for (const id of ['total','espresso','americano','latte']) {
          if (Number.isSafeInteger(stored?.[id]) && stored[id] >= 0) counts[id] = stored[id];
        }
      } catch { /* 隐私模式使用本页计数 */ }
    };
    drawSeal(seal);
    return {
      prepare(button) {
        loadCount();
        const id = button.value;
        const options = quotes.querySelectorAll(`[data-drink="${id}"]`);
        const index = counts[id] || 0;
        const quote = options[index % options.length];
        const article = quote.querySelector('a');
        const info = {
          id, index, name: button.querySelector('span').textContent, drink: button.dataset.name,
          number: String((counts.total || 0) + 1).padStart(3, '0'),
          lines: [...quote.querySelector('p').childNodes].filter(n => n.nodeType === 3).map(n => n.textContent),
          title: article.textContent
        };
        drawTicket(canvas, info);
        read.href = article.href + '#:~:text=' + encodeURIComponent(info.lines.join(''));
        read.setAttribute('aria-label', `读原文《${info.title}》（新窗口）`);
        save.href = '#ticket';
        save.download = `Kevin-咖啡券-${info.number}-${info.name}.png`;
        return info;
      },
      issue(info) {
        counts[info.id] = info.index + 1;
        counts.total = Number(info.number);
        try { localStorage.setItem(key, JSON.stringify(counts)); } catch { /* 计数仅在本页生效 */ }
      },
      save() {
        // 点击才编码，动画期间无需分配整张 PNG 的内存。
        const png = document.createElement('canvas');
        png.width = canvas.width;
        png.height = canvas.height;
        const ctx = png.getContext('2d');
        ctx.drawImage(canvas, 0, 0);
        ctx.drawImage(seal, 810, 1300);
        save.href = png.toDataURL('image/png');
      }
    };
  };
})();
