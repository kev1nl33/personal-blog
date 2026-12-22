/* 仅在打开器物弹窗后加载 Three.js。静止时不维持渲染循环。 */
import * as T from '../assets/coffee-bar/vendor/three-170.min.js';
import { grinder, espressoMachine } from './coffee-models.js?v=7951d03d';

const radians = Math.PI / 180;
const clamp = (v,a,b) => Math.min(b,Math.max(a,v));
// 方位、仰角、取景高度、对焦点、是否拆开。两台机器使用独立的局部机位。
const views = {
  p80:[
    [82,6,506,0,178,15,0],
    [49,21,200,0,318,62,0],
    [43,36,272,-26,335,71,1],
    [48,14,285,0,118,54,0]
  ],
  kd310gb:[
    [11,9,678,6,236,21,0],
    [52,9,266,37,275,124,0],
    [16,-42,161,36,249,119,1],
    [12,14,132,176,358,16,0],
    [38,6,301,117,215,99,0],
    [-11,0,112,90,155,47,0]
  ]
};

// 在半球上铺设渐变柔光、反光板与暗面。金属随观察角度连续变亮、变暗。
function studio(renderer) {
  const room=new T.Scene();
  const shell=new T.SphereGeometry(1800,192,72);
  const pos=shell.attributes.position;
  const color=[];
  const smooth=T.MathUtils.smoothstep;
  for(let i=0;i<pos.count;i++) {
    const a=Math.atan2(pos.getX(i),pos.getZ(i))/radians;
    const y=pos.getY(i)/1800;
    const panel=(center,width,falloff)=>{
      const offset=Math.abs(a-center);
      return 1-smooth(Math.min(offset,360-offset),width,width+falloff);
    };
    const top=smooth(y,.55,.95), floor=1-smooth(y,-.88,-.06);
    const windows=(1-top)*(1-floor);
    const key=panel(-41,9,22)*2.33+panel(24,9,26)*2.45;
    const rim=panel(-115,4,14)*2.7+panel(166,4,18)*.33;
    const fill=.036+.33*panel(3,19,65)+.09*panel(-173,22,13);
    const shade=panel(-18,3,7)*.89+panel(71,5,10)*.86+panel(5,3,9)*.82;
    const strip=(panel(116,10,18)+panel(-88,1,6))*2.16;
    const light=windows*((fill+key*(.84+.42*y)+rim)*(1-shade)+strip)+top*.97+floor*.4;
    color.push(light+.03*floor,light,light+.018*windows-.035*floor);
  }
  shell.setAttribute('color',new T.Float32BufferAttribute(color,3));
  const wall=new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true});
  room.add(new T.Mesh(shell,wall));
  const gen=new T.PMREMGenerator(renderer);
  const map=gen.fromScene(room,.014,1,3000);
  gen.dispose();
  // 在冲煮头位置拍摄一次周围机身。旋转观察时沿用这张局部反射贴图。
  function reflect(model) {
    const {head,steel}=model.reflection;
    if(steel.envMap) return;
    const object=model.object;
    const light=new T.DirectionalLight(0xfffcf7,.96);
    light.position.set(-4,8,5);
    room.environment=map.texture;
    room.environmentIntensity=.6;
    // 混合近处的机身倒影与较远处的棚灯，保留镜面边缘的高光。
    const fill=new T.Mesh(shell,new T.MeshBasicMaterial({
      side:T.BackSide,vertexColors:true,transparent:true,opacity:.48,depthWrite:false
    }));
    fill.scale.setScalar(.018);
    fill.renderOrder=5;
    room.add(light,object,fill);
    object.position.set(-head.position.x,-261,-head.position.z);
    head.visible=false;
    const capture=new T.PMREMGenerator(renderer);
    try {
      steel.envMap=capture.fromScene(room,.008,2,3000).texture;
      steel.envMapIntensity=.79;
    } finally {
      capture.dispose();
      room.remove(object,light,fill);
      fill.material.dispose();
      object.position.set(0,0,0);
      head.visible=true;
    }
  }
  return {map,reflect};
}

export function createViewer(canvas) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(24,1,2,6000);
  const {map,reflect}=studio(renderer);
  scene.environment=map.texture;
  const key=new T.DirectionalLight(0xfffbf7,1.05);
  key.position.set(-400,830,425);
  key.target.position.y=200;
  key.castShadow=true;
  key.shadow.mapSize.setScalar(1024);
  Object.assign(key.shadow.camera,{top:430,bottom:-430,left:-400,right:400,near:50,far:1700});
  key.shadow.radius=4.2;
  key.shadow.normalBias=.49;
  key.shadow.bias=-.00014;
  const bounce=new T.DirectionalLight(0xeef4ff,.43);
  bounce.position.set(380,320,200);
  scene.add(key,key.target,bounce);
  const compass=canvas.parentElement.querySelector('.instrument-compass i');
  const lever=canvas.parentElement.querySelector('#steam-lever');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const models={};
  const pointers=new Map();
  let current, model, preset, state, target, last, raf, visible=false;
  const queue=()=>{ if(!raf && visible) raf=requestAnimationFrame(frame); };

  function frame(now) {
    raf=0;
    if(!visible || !model) return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h) return;
    const pixelRatio=Math.min(Math.max(1.5,devicePixelRatio),2,1536/Math.max(w,h));
    if (Math.abs(canvas.width-w*pixelRatio)>=1 || Math.abs(canvas.height-h*pixelRatio)>=1) {
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(w,h,false);
    }
    const dt=last ? Math.min(50,now-last):16;
    last=now;
    const ease=reduced.matches ? 1 : 1-Math.exp(-dt/(pointers.size ? 30 : 118));
    state=state.map((value,i)=>{
      if(Math.abs(target[i]-value)<(i>=6 ? .001 : .025)) return target[i];
      const step=i===7 && !reduced.matches ? 1-Math.exp(-dt/76) : ease;
      return value+(target[i]-value)*step;
    });
    const [azimuth,elevation,span,x,y,z,explode]=state;
    camera.aspect=w/h;
    // 小屏上给标题和缩放键各留一点空间，避免挡住豆仓或机脚。
    const fit=Math.min(1,camera.aspect*1.22,Math.max(.73,(h-90)/(.82*h)));
    const distance=span / (2*Math.tan(radians*camera.fov/2)*fit);
    // 收紧远近裁切面，表针、表盘与分水网的薄层在缩放时仍能正确遮挡。
    camera.near=Math.max(distance*.055,distance-715);
    camera.far=distance+760;
    camera.updateProjectionMatrix();
    const theta=azimuth*radians, phi=elevation*radians;
    camera.position.set(x+Math.cos(phi)*Math.sin(theta)*distance,y+Math.sin(phi)*distance,z+Math.cos(phi)*Math.cos(theta)*distance);
    camera.lookAt(x,y,z);
    model.pose(explode,state[7]);
    renderer.render(scene,camera);
    compass.style.transform='rotate('+azimuth+'deg)';
    if(state.some((v,i)=>v!==target[i])) queue();
    else last=0;
  }
  function select(id,index=0) {
    const swap=current!==id;
    if(swap) {
      if(model) scene.remove(model.object);
      current=id;
      model=models[id] ||= (id==='p80' ? grinder() : espressoMachine());
      renderer.toneMappingExposure=id==='p80' ? 1.04 : .94;
      scene.environmentIntensity=id==='p80' ? .82 : .58;
      if(model.reflection) reflect(model);
      scene.add(model.object);
    }
    visible=true;
    const down=!swap && preset===index ? target[7] : 0;
    preset=index;
    target=[...views[id][index],down];
    if(swap) state=target.slice();
    else {
      target[0]+=360*Math.round((state[0]-target[0])/360);
    }
    queue();
  }
  function zoom(amount) {
    target[2]=clamp(target[2]*amount,75,views[current][0][2]*1.55);
    queue();
  }
  function turn(dx,dy) {
    target[0]-=dx;
    target[1]=clamp(target[1]+dy,-87,87);
    queue();
  }
  // 近看时按 Shift 拖动或双指一起移动，可平移取景点。
  function pan(dx,dy) {
    const k=target[2]/canvas.clientHeight;
    const az=target[0]*radians, el=target[1]*radians;
    target[3]=clamp(target[3]-k*(dx*Math.cos(az)+dy*Math.sin(el)*Math.sin(az)),-205,205);
    target[4]=clamp(target[4]+k*dy*Math.cos(el),0,510);
    target[5]=clamp(target[5]+k*(dx*Math.sin(az)-dy*Math.sin(el)*Math.cos(az)),-165,310);
    queue();
  }
  function command(action) {
    if(action==='reset') select(current,preset);
    if(action==='in') zoom(.78);
    if(action==='out') zoom(1.28);
  }
  canvas.addEventListener('wheel',event=>{
    event.preventDefault();
    zoom(Math.exp(clamp(event.deltaY*(event.deltaMode ? .048 : .00165),-.28,.28)));
  },{passive:false});
  let tap;
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0 || !visible) return;
    tap=!lever.hidden && !pointers.size ? event : null;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,event);
  });
  canvas.addEventListener('pointerup',event=>{
    if(!tap || lever.hidden || !model.hinge) return;
    tap=null;
    const ray=new T.Raycaster();
    ray.setFromCamera({
      x:2*event.offsetX/canvas.clientWidth-1, y:1-2*event.offsetY/canvas.clientHeight
    },camera);
    const hit=ray.intersectObject(model.object)[0];
    if(hit && model.hinge.getObjectById(hit.object.id)) lever.click();
  });
  canvas.addEventListener('lostpointercapture',event=>pointers.delete(event.pointerId));
  canvas.addEventListener('pointermove',event=>{
    const old=pointers.get(event.pointerId);
    if(!old) return;
    if(tap && Math.hypot(event.clientX-tap.clientX,event.clientY-tap.clientY)>5) tap=null;
    pointers.set(event.pointerId,event);
    const other=[...pointers.values()].find(p=>p!==event);
    if(other) {
      const dist=p=>Math.max(1,Math.hypot(other.clientX-p.clientX,other.clientY-p.clientY));
      pan((event.clientX-old.clientX)/2,(event.clientY-old.clientY)/2);
      zoom(dist(old)/dist(event));
    } else if(event.shiftKey) {
      pan(event.clientX-old.clientX,event.clientY-old.clientY);
    } else {
      const scale=275/Math.min(canvas.clientWidth,canvas.clientHeight);
      turn((event.clientX-old.clientX)*scale,(event.clientY-old.clientY)*scale);
    }
  });
  canvas.addEventListener('dblclick',()=>select(current,preset));
  canvas.addEventListener('keydown',e=>{
    const move={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,12],ArrowDown:[0,-12]}[e.key];
    const key={Home:'reset','0':'reset','-':'out','+':'in','=':'in'}[e.key];
    if(!move&&!key) return;
    e.preventDefault();
    if(key) command(key);
    else turn(...move);
  });
  const observer=new ResizeObserver(queue);
  observer.observe(canvas);
  return {
    select, command,
    setLever(down) {
      target[7]=Number(down);
      queue();
    },
    hide() {
      visible=false;
      pointers.clear();
      cancelAnimationFrame(raf);
      raf=last=0;
      current=null;
    }
  };
}
