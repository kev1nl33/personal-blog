/* 打开器具才初始化渲染器。两台共用一个 WebGL 上下文，关窗后停止绘制。 */
(() => {
  const modal=document.querySelector('#tools');
  if (!modal?.showModal) return;
  const $=selector=>modal.querySelector(selector);
  let canvas=$('#model-view');
  const status=$('#model-status');
  const poster=$('#model-poster');
  const lever=$('#steam-lever');
  const options=[...modal.querySelectorAll('.tool-pair button')];
  const detail=$('.detail-views');
  const models={
    p80:{
      name:'LAGOM P80',brand:'OPTION-O ／ 磨豆机',
      turntable:'assets/coffee-bar/p80-turn.webp?v=12bd3920',
      views:[
        ['整机','斜置的研磨腔把出粉口送到接粉杯上方。转到机身另一侧，可以看到转速旋钮。'],
        ['刻度环','沿着进豆口往下看，细密的一圈刻线用来标记研磨粗细。'],
        ['看刀盘','上刀座抬起，露出 80 mm 平刀和中央的进豆螺旋。这里展示的是结构示意。'],
        ['出粉口','从出粉嘴、接粉叉到杯口，三者对齐。靠近底座的两枚按键也藏在这个角度。']
      ]
    },
    kd310gb:{
      name:'KD-310GB',brand:'WPM ／ 惠家咖啡机',
      turntable:'assets/coffee-bar/kd310gb-turn.webp?v=a46f24d3',
      views:[
        ['整机','左边是磨豆位，中间是冲煮头。往右转一点，就能看清控制蒸汽的木拨杆。'],
        ['冲煮头','从侧面看，镂空的斜撑连接着机身与 58 mm 不锈钢冲煮头。'],
        ['分水网','轻轻转开手柄，从下方看。热水穿过这层细网，落在粉饼上。'],
        ['蒸汽拨杆','右侧的木柄连着蒸汽阀。下拨开启蒸汽，上提关闭。','lever'],
        ['蒸汽棒','从球形关节一路往下，经过隔热套，末端是两孔喷嘴。'],
        ['压力表','接水盘右上方的小圆表，显示萃取时的压力。']
      ]
    }
  };
  let task,viewer,active,failed=false;
  // WebGL 不可用时，由相同模型预渲染的 24 个整机角度和部件特写继续提供旋转和近看。
  function fallback() {
    if(failed) return;
    failed=true;
    viewer?.hide();
    const replacement=canvas.cloneNode();
    canvas.replaceWith(replacement);
    canvas=replacement;
    const ctx=canvas.getContext('2d');
    poster.hidden=false;
    status.textContent='';
    if(!ctx) {
      modal.dataset.static='';
      $('#orbit-help').textContent='当前设备显示静态模型';
      return;
    }
    modal.dataset.turntable='';
    $('#orbit-help').textContent='左右拖动查看整机';
    const source=new Image();
    const size=500;
    let frame=0,still=0,scale=1,from,sheet,loaded=false;
    canvas.width=canvas.height=size;
    function draw() {
      if(!loaded) return;
      const w=size/scale,edge=(size-w)/2;
      ctx.drawImage(source,(frame%6)*size+edge,Math.floor(frame/6)*size+edge,w,w,0,0,size,size);
      $('.instrument-compass i').style.transform='rotate('+frame*15+'deg)';
    }
    function rotate(step) {
      if(frame>23) showDetail(0);
      frame=(frame+step+24)%24;
      draw();
    }
    function command(action) {
      if(action==='reset') showDetail(0);
      else scale=Math.min(2.2,Math.max(1,scale*(action==='in'?1.25:.8)));
      draw();
    }
    canvas.addEventListener('pointerdown',e=>{
      from=e.clientX;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
      if(!canvas.hasPointerCapture(e.pointerId)) return;
      const step=Math.trunc((from-e.clientX)/14);
      if(step) {rotate(step%24);from-=step*14;}
    });
    canvas.addEventListener('keydown',e=>{
      if(e.key==='ArrowRight'||e.key==='ArrowLeft') rotate(e.key==='ArrowRight'?-1:1);
      else if(['+','=','-','Home'].includes(e.key)) command(e.key==='Home'?'reset':e.key==='-'?'out':'in');
      else return;
      e.preventDefault();
    });
    source.onload=()=>{
      loaded=true;
      poster.hidden=true;
      canvas.hidden=false;
      delete modal.dataset.static;
      draw();
    };
    source.onerror=()=>{
      modal.dataset.static='';
      poster.hidden=false;
    };
    viewer={
      select(id,index=0) {
        frame=still=index ? index+23:0;
        scale=1;
        if(sheet!==id) {
          sheet=id;
          loaded=false;
          canvas.hidden=true;
          poster.hidden=false;
          source.src=models[id].turntable;
        }
        draw();
      },
      setLever(down) {
        // 转台的最后一格为拨杆放下的同机位特写。
        frame=down ? 29 : still;
        draw();
      },
      command, hide() {}
    };
    modal.querySelectorAll('.detail-views button,[data-view]').forEach(button=>{button.disabled=false;});
    showDetail(0);
  }
  function setLever(down) {
    lever.toggleAttribute('data-down',down);
    lever.textContent=down ? '↑ 提起手柄' : '↓ 下拨手柄';
    viewer?.setLever(down);
  }
  lever.addEventListener('click',()=>setLever(!lever.hasAttribute('data-down')));
  function showDetail(index) {
    const [name,note,part]=models[active].views[index];
    lever.hidden=part!=='lever';
    [...detail.children].forEach((el,i)=>el.setAttribute('aria-pressed',String(index===i)));
    $('#model-note').textContent=note;
    canvas.setAttribute('aria-label',models[active].name+' 三维模型，'+name+'。方向键旋转，加减键缩放，Home 键复位。');
    viewer?.select(active,index);
    if(!lever.hidden) setLever(false);
  }
  function showModel(id) {
    active=id;
    const data=models[id];
    modal.dataset.model=id;
    $('#model-maker').textContent=data.brand;
    $('#model-name').textContent=data.name;
    $('#model-story').href='coffee-equipment-'+id+'.html';
    options.forEach(el=>el.setAttribute('aria-pressed',String(el.value===id)));
    detail.replaceChildren(...data.views.map(([name],i)=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=name;
      button.disabled=!viewer;
      button.addEventListener('click',()=>showDetail(i));
      return button;
    }));
    poster.src=document.getElementById(id).querySelector('.gear-image img').src;
    poster.alt=data.name+' 外观模型';
    poster.hidden=Boolean(viewer&&!modal.hasAttribute('data-static'));
    showDetail(0);
    if(task||failed) return;
    if(!window.WebGL2RenderingContext) {fallback();return;}
    status.textContent='正在准备模型…';
    task=import('./coffee-orbit.js?v=b3750432').then(({createViewer})=>{
      viewer=createViewer(canvas);
      if(failed) return;
      if(modal.open) viewer.select(active);
      modal.querySelectorAll('.detail-views button,[data-view]').forEach(button=>{button.disabled=false;});
      status.textContent='';
      poster.hidden=true;
    }).catch(fallback);
  }
  function open(id) {
    if(!modal.open) modal.showModal();
    showModel(id);
  }
  for (const button of document.querySelectorAll('[aria-controls="tools"]')) {
    button.hidden=false;
    button.addEventListener('click',()=>{
      const id=button.dataset.model || (document.querySelector('#machine')?.textContent==='KD-310GB' ? 'kd310gb':'p80');
      open(id);
    });
  }
  for(const option of options) option.addEventListener('click',()=>showModel(option.value));
  for(const item of modal.querySelectorAll('[data-view]')) {
    item.disabled=true;
    item.addEventListener('click',()=>viewer?.command(item.dataset.view));
  }
  modal.addEventListener('close',()=>{
    viewer?.hide();
    if(Object.hasOwn(models,location.hash.slice(1))) history.replaceState(null,'',location.pathname+location.search+'#equipment');
  });
  modal.addEventListener('click',event=>{
    if (event.target!==modal) return;
    const rect=modal.getBoundingClientRect();
    if (event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom) modal.close();
  });
  canvas.addEventListener('webglcontextlost',fallback);
  function openLink() {
    const id=location.hash.slice(1);
    if(Object.hasOwn(models,id)) open(id);
  }
  window.addEventListener('hashchange',openLink);
  openLink();
})();
