/* 咖啡角独立控制器。文章与器具的锚点、站内导航在没有画布或音频时仍可用。 */
(() => {
  const $ = selector => document.querySelector(selector);
  const menu = $('.bar-menu');
  if (!menu) return;
  document.documentElement.classList.add('nav-ready');
  document.addEventListener('click', event => {
    if (!menu.contains(event.target) || event.target.closest('a')) menu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });

  function openNote() {
    if (['#beans','#notes'].includes(location.hash)) {
      document.querySelector('#archive').scrollIntoView({ behavior:'instant' });
      return;
    }
    const target = document.getElementById(location.hash.slice(1));
    const section = target?.closest('.bar-notes');
    if (!section) return;
    section.open = true;
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  window.addEventListener('hashchange',openNote);
  openNote();

  document.querySelectorAll('.gear-image img').forEach(image => {
    const fallback = document.createElement('span');
    fallback.className = 'equipment-photo-fallback';
    fallback.textContent = image.alt;
    fallback.hidden = true;
    image.closest('figure').appendChild(fallback);
    function showFallback() {
      // 公共脚本先尝试 JPG 回退，只有 JPG 也失败才显示文字。
      if (image.closest('picture')?.querySelector('source')) return;
      image.hidden = true;
      fallback.hidden = false;
    }
    image.addEventListener('error', showFallback);
    if (image.complete && !image.naturalWidth) showFallback();
  });

  const bar = window.CoffeeBar;
  if (!bar?.createScene || !bar.createTicket || !bar.createSound || !$('#scene').getContext?.('2d')) return;
  const scene = bar.createScene();
  const ticket = bar.createTicket();
  const sound = bar.createSound();
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const panel = $('#bar');
  const progress = $('.gauge');
  const stepNames = [...document.querySelectorAll('.bar-steps li')];
  const buttons = [...document.querySelectorAll('.key-bank button')];
  const playKey = $('#pause');
  const tools = $('#tools');
  const selector = $('.selector');
  const service = $('.service');
  const paper = $('.paper-feed');
  const lettering = document.createElement('canvas').getContext('2d');
  const rpm = $('#rpm');
  const knob = $('.knob');
  const soundKey = $('#sound');
  let selected = buttons[0];
  let order;
  let sequence;
  let position;
  let started;
  let elapsed;
  let animation;
  let paused = false;
  const holds = new Set();
  const touchDrink=$('#touch-drink');
  const canvas=$('#scene');
  let pointer;
  const hints={
    water:'左右拖动，改变水流',
    milk:'左右拖动，倒入牛奶',
    blend:'左右拖动，淋入浓缩',
    steam:'轻碰杯面，看看涟漪',
    settle:'轻碰杯面，看看涟漪'
  };

  const active = () => ['making','printing'].includes(panel.dataset.state);
  const setState = name => { panel.dataset.state = name; };
  const announce = text => { $('#announcement').textContent = text; };
  const focus = element => element.focus({ preventScroll: true });
  function effect(type) {
    sound.unlock();
    sound.play(type);
  }

  function choose(button) {
    selected = button;
    scene.load(button.value);
    sound.prepare(button.value);
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  }
  buttons.forEach(button => button.addEventListener('click', () => {
    effect('key');
    choose(button);
  }));
  $('.key-bank').addEventListener('keydown', event => {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    const next = buttons[(buttons.indexOf(event.target) + direction + buttons.length) % buttons.length];
    next.focus();
    next.click();
  });

  // 原生滑块处理键盘与辅助技术。手指可沿圆周转动，也可从中心直接上下拖动。
  function speed(feedback) {
    const value = rpm.valueAsNumber;
    const angle = (value - 900) * 110 / (value > 900 ? 800 : 600);
    rpm.parentElement.style.setProperty('--angle', angle + 'deg');
    rpm.setAttribute('aria-valuetext', `每分钟 ${value} 转`);
    $('#speed').textContent = value;
    if (feedback) effect('tick');
  }
  speed(false);
  rpm.addEventListener('input', () => speed(true));
  knob.title = '旋转或上下拖动，调整研磨转速';
  let drag;
  function turn(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const x = event.clientX - drag.cx;
    const y = event.clientY - drag.cy;
    let value;
    if (drag.linear) {
      value = drag.value + (x - drag.x + drag.y - y) * 1400 / drag.width;
    } else {
      let angle = Math.atan2(x, -y) * 180 / Math.PI;
      if (Math.abs(angle - drag.angle) > 180) angle = Math.sign(drag.angle) * 110;
      drag.angle = angle;
      value = 900 + angle * (angle > 0 ? 800 : 600) / 110;
    }
    const last = rpm.value;
    rpm.value = Math.round(value / 50) * 50;
    if (last !== rpm.value) speed(true);
  }
  knob.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    event.preventDefault();
    knob.setPointerCapture(event.pointerId);
    const rect = knob.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const x = event.clientX - cx;
    const y = event.clientY - cy;
    drag = { id:event.pointerId, width:rect.width, x,y,cx,cy, angle:0, value:rpm.valueAsNumber,
      linear: Math.hypot(x,y) < rect.width * .25 || y > rect.width * .24 };
    turn(event);
  });
  knob.addEventListener('pointermove',turn);
  knob.addEventListener('lostpointercapture',() => { drag = null; });
  knob.addEventListener('click', event => {
    // 不让 label 的默认点击再次按横向坐标重算转速。
    event.preventDefault();
    if (event.pointerType !== 'touch') focus(rpm);
  });

  function recipe(drink) {
    const base=[['grind','研磨','研磨中'],['extract','萃取','萃取中']];
    const finish={
      espresso:[['settle','静置','油脂回旋']],
      americano:[['water','注水','注入热水'],['steam','静置','热气升起']],
      latte:[['ice','加冰','冰块落杯'],['milk','倒奶','倒入牛奶'],['blend','融合','淋入浓缩']]
    };
    return base.concat(finish[drink]).map(([key,label,status])=>({
      key,label,status,length:bar.seconds[key]+(key==='grind' ? (900-rpm.valueAsNumber)/1220 : 0)
    }));
  }

  function interaction(key) {
    pointer=null;
    scene.aim(0);
    const hint=hints[key];
    touchDrink.hidden=!hint || reduce.matches || paused;
    touchDrink.dataset.control=hint?'pour':'tap';
    if (key==='settle'||key==='steam') touchDrink.dataset.control='tap';
    const text=hint || (order.id==='latte' ? '轻碰杯沿，听冰块响' : '轻碰杯面，看看涟漪');
    touchDrink.querySelector('span').textContent=text;
    touchDrink.setAttribute('aria-label',text);
    if(key==='ready') {
      touchDrink.hidden=reduce.matches;
      touchDrink.classList.add('on-cup');
    } else touchDrink.classList.remove('on-cup');
  }
  function stir(x,y) {
    scene.tap(x,y);
    effect(order.id==='latte'?'iceTap':'tap');
    if (panel.dataset.state==='ready') scene.animate(order.id);
  }
  function movePour(e) {
    if (pointer!==e.pointerId) return;
    const rect=canvas.getBoundingClientRect();
    scene.aim((e.clientX-rect.left-rect.width*.485)/(rect.width*.21));
  }
  touchDrink.addEventListener('pointerdown',event=>{
    if (event.button!==0 || pointer!==null) return;
    if (touchDrink.dataset.control!=='pour') return;
    pointer=event.pointerId;
    touchDrink.setPointerCapture(pointer);
    movePour(event);
  });
  touchDrink.addEventListener('pointermove',movePour);
  touchDrink.addEventListener('lostpointercapture',()=>{
    pointer=null;
    scene.aim(0);
  });
  touchDrink.addEventListener('click',event=>{
    const rect=canvas.getBoundingClientRect();
    if (touchDrink.dataset.control==='tap') {
      const x=event.detail?(event.clientX-rect.left)*canvas.width/rect.width:622;
      const y=event.detail?(event.clientY-rect.top)*canvas.height/rect.height:430;
      stir(x,y);
    } else if (!event.detail) {
      scene.aim(Math.sin(elapsed*4)>0?-1:1);
    }
  });
  touchDrink.addEventListener('keydown',event=>{
    if (touchDrink.dataset.control!=='pour') return;
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    scene.aim(event.key==='ArrowLeft'?-1:1);
  });
  touchDrink.addEventListener('keyup',event=>{
    if(['ArrowLeft','ArrowRight'].includes(event.key)) scene.aim(0);
  });
  touchDrink.addEventListener('blur',()=>scene.aim(0));

  function markStep(index) {
    stepNames.forEach((node,i) => {
      if (index === i) node.setAttribute('aria-current','step');
      else node.removeAttribute('aria-current');
    });
    stepNames[1].querySelector('span').textContent = index === 1 && position > 1 ? '调制' : '萃取';
  }

  function showStep(step) {
    const first = step.key === 'grind';
    const second = step.key === 'extract';
    const brand = first ? 'OPTION-O / LAGOM' : second ? 'WPM / WELHOME' : 'KEVIN’S / COFFEE';
    const name = first ? 'P80' : second ? 'KD-310GB' : order.drink.replace('HOT ', '');
    const model = $('#machine');
    $('#brand').textContent = brand;
    model.textContent = name;
    lettering.font = '900 100px ' + getComputedStyle(model).fontFamily;
    // 按当前系统的字形为机型、饮品名和橙色句点预留宽度。
    model.style.fontSize = Math.min(20, 83 / (lettering.measureText(name).width / 100 + .32)) + 'em';
    $('.phase').textContent = step.status;
    $('.order').textContent = order.name;
    markStep(first ? 0 : 1);
    [...$('.recipe').children].forEach((item,i) => {
      if (i === position) item.setAttribute('aria-current','step');
      else item.removeAttribute('aria-current');
    });
    announce(order.name + '，' + step.status);
  }

  function beginStep() {
    const step = sequence[position];
    elapsed = 0;
    step.lastPercent=undefined;
    interaction(step.key);
    if (step.key === 'print') {
      setState('printing');
      $('.making').hidden = true;
      markStep(2);
      scene.finish(order.id);
      if(!reduce.matches) scene.animate(order.id);
      announce('正在打印咖啡券');
    } else {
      showStep(step);
    }
    started = performance.now();
    if (holds.size) return;
    sound.play(step.key,step.length,rpm.valueAsNumber);
    frame(started);
  }

  function frame(now) {
    if (!active() || holds.size) return;
    const step = sequence[position];
    elapsed = Math.max(0,(now - started) / 1000);
    const fraction = Math.min(elapsed / step.length, 1);
    if (step.key === 'print') {
      // 进纸轮慢起步，在齿边之前留一小段停顿。
      const travel=Math.min(1,fraction*1.14);
      const feed=reduce.matches ? 1 : travel-Math.sin(travel*2*Math.PI)*.067;
      paper.style.setProperty('--feed', (9.6 + 90.4 * feed) + '%');
      if (fraction === 1) { serve(); return; }
    } else {
      if (fraction === 1) { position++; beginStep(); return; }
      const percent = (position + fraction) / (sequence.length - 1);
      if (!reduce.matches || step.lastPercent === undefined) {
        scene.render(step.key,elapsed,step.length,rpm.valueAsNumber,reduce.matches);
      }
      if (step.lastPercent !== Math.round(percent * 100)) {
        step.lastPercent = Math.round(percent * 100);
        progress.setAttribute('aria-valuenow',step.lastPercent);
      }
      progress.firstElementChild.style.left = (3.3 + 92.9 * percent) + '%';
    }
    animation = requestAnimationFrame(frame);
  }

  function brew() {
    if (active()) return;
    if (panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ behavior:'instant' });
    effect('power');
    scene.load(selected.value);
    sound.prepare(selected.value);
    order = ticket.prepare(selected);
    sequence = recipe(order.id);
    position = 0;
    $('.recipe').replaceChildren(...sequence.map((step,index) => {
      const item = document.createElement('li');
      const key=document.createElement('button');
      key.type='button';
      key.textContent=step.label;
      key.title='从「'+step.label+'」开始看';
      key.addEventListener('click',()=>{
        if(panel.dataset.state!=='making') return;
        cancelAnimationFrame(animation);
        sound.stop();
        effect('key');
        position=index;
        paused=false;
        holds.delete('button');
        panel.removeAttribute('data-paused');
        playKey.setAttribute('aria-label','暂停制作');
        playKey.querySelector('path').setAttribute('d','M8 5v14M16 5v14');
        beginStep();
      });
      item.append(key);
      return item;
    }));
    sequence.push({ key:'print', length: reduce.matches ? .32 : bar.seconds.print });
    paper.style.removeProperty('--feed');
    selector.hidden = true;
    service.hidden = false;
    $('.making').hidden = false;
    $('.served').hidden = true;
    $('#ticket').setAttribute('aria-hidden','true');
    setState('making');
    beginStep();
    focus(playKey);
  }

  function serve() {
    cancelAnimationFrame(animation);
    sound.stop();
    interaction('ready');
    markStep(2);
    paper.style.setProperty('--feed','100%');
    $('#ticket').removeAttribute('aria-hidden');
    $('.making').hidden = true;
    $('.served').hidden = false;
    progress.setAttribute('aria-valuenow','100');
    ticket.issue(order);
    setState('ready');
    sound.play('stamp');
    announce(`${order.name}做好了。${order.lines.join('')} 出自《${order.title}》。`);
    if (document.activeElement === document.body || panel.contains(document.activeElement)) focus($('#read'));
  }

  function setHold(reason, on) {
    const stopped = holds.size > 0;
    if (on) holds.add(reason);
    else holds.delete(reason);
    if (!active() || stopped === Boolean(holds.size)) return;
    if (holds.size) {
      cancelAnimationFrame(animation);
      sound.stop();
    } else {
      const step = sequence[position];
      sound.play(step.key,step.length,rpm.valueAsNumber,elapsed);
      started = performance.now() - elapsed * 1000;
      animation = requestAnimationFrame(frame);
    }
  }

  function pause(value) {
    paused = value;
    interaction(sequence[position].key);
    setHold('button',paused);
    panel.toggleAttribute('data-paused',paused);
    playKey.setAttribute('aria-label',paused ? '继续制作' : '暂停制作');
    playKey.querySelector('path').setAttribute('d', paused ? 'M7 5 18 12 7 19Z' : 'M8 5v14M16 5v14');
    $('.phase').textContent = paused ? '已暂停' : sequence[position].status;
    announce(paused ? '制作已暂停' : '继续制作');
  }

  $('#brew').addEventListener('click',brew);
  playKey.addEventListener('click',() => {
    effect('key');
    pause(!paused);
  });
  // 弹窗独立于点单流程。打开模型时保留暂停按钮所处状态。
  const toolsVisibility = new MutationObserver(() => setHold('tools',tools.open));
  toolsVisibility.observe(tools,{ attributes:true, attributeFilter:['open'] });
  setHold('tools',tools.open);
  $('#skip').addEventListener('click',() => {
    if (panel.dataset.state !== 'making') return;
    cancelAnimationFrame(animation);
    sound.stop();
    effect('power');
    position = sequence.length - 1;
    holds.delete('button');
    paused = false;
    panel.removeAttribute('data-paused');
    beginStep();
  });
  $('#save').addEventListener('click',() => {
    effect('power');
    ticket.save();
  });
  $('#again').addEventListener('click',() => {
    effect('key');
    touchDrink.hidden=true;
    setState('choose');
    markStep(0);
    scene.reset();
    service.hidden = true;
    selector.hidden = false;
    playKey.setAttribute('aria-label','暂停制作');
    playKey.querySelector('path').setAttribute('d','M8 5v14M16 5v14');
    focus(selected);
    announce('再来一杯，选择饮品');
  });

  function showVolume() {
    soundKey.setAttribute('aria-pressed',String(!sound.muted));
    soundKey.title = sound.muted ? '开声音' : '静音';
  }
  soundKey.addEventListener('click',() => {
    sound.toggle();
    showVolume();
    if (!sound.muted && active() && !holds.size) {
      const step = sequence[position];
      sound.play(step.key,step.length,rpm.valueAsNumber,elapsed);
    } else if (!sound.muted) effect('key');
  });
  reduce.addEventListener('change',()=>{
    if (active()) interaction(sequence[position].key);
    if (panel.dataset.state==='ready') interaction('ready');
  });
  document.addEventListener('visibilitychange', () => setHold('hidden',document.hidden));
  window.addEventListener('pagehide', () => setHold('hidden',true));
  window.addEventListener('pageshow', () => setHold('hidden',document.hidden));
  menu.addEventListener('toggle',() => setHold('menu',menu.open));
  // 全站搜索在首次调用时才插入；关掉弹层后从暂停的同一帧继续。
  const searchVisibility = new MutationObserver(([change]) => {
    if (!change.target.hidden) return;
    setHold('search',false);
    searchVisibility.disconnect();
  });
  document.addEventListener('focusin', event => {
    const search = event.target.closest('.site-search');
    if (!search) return;
    setHold('search',true);
    searchVisibility.observe(search,{ attributes:true, attributeFilter:['hidden'] });
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      setHold('scrolled',entry.intersectionRatio < .5);
    }, { threshold: .5 }).observe(panel);
  }
  showVolume();
  soundKey.hidden = !sound.supported;
  $('.bar-steps').hidden = false;
  $('.bar-fallback').hidden = true;
  selector.hidden = false;
})();
