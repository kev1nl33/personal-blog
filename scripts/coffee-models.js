/* 家庭吧台的交互模型。Y 轴向上，Z 轴朝向操作者。结构与拆解仅作外观示意。 */
import * as T from '../assets/coffee-bar/vendor/three-170.min.js';
import { RoundedBoxGeometry } from '../assets/coffee-bar/vendor/RoundedBoxGeometry.js';

const { PI, sin, cos } = Math;
const tau = PI * 2;
const up = new T.Vector3(0,1,0);
const material = (color,metalness = 0,roughness = .45,options) =>
  new T.MeshStandardMaterial({ color,metalness,roughness,...options });

function add(parent,item,x=0,y=0,z=0) {
  item.position.set(x,y,z);
  parent.add(item);
  return item;
}
const group = (p,...xyz) => add(p,new T.Group(),...xyz);
function mesh(p,geo,mat,...xyz) {
  const item = add(p,new T.Mesh(geo,mat),...xyz);
  item.receiveShadow = true;
  item.castShadow = !mat.transparent;
  return item;
}
function box(p,mat,x,y,z,w,h,d,r=0) {
  return mesh(p,r ? new RoundedBoxGeometry(w,h,d,3,r) : new T.BoxGeometry(w,h,d),mat,x,y,z);
}
function cylinder(p,mat,x,y,z,r,h,top=r,n=64) {
  return mesh(p,new T.CylinderGeometry(top,r,h,n),mat,x,y,z);
}
function disc(p,mat,x,y,z,r,h) {
  const d = cylinder(p,mat,x,y,z,r,h);
  d.rotation.x = PI/2;
  return d;
}
function ring(p,mat,x,y,z,r,tube) {
  return mesh(p,new T.TorusGeometry(r,tube,10,72),mat,x,y,z);
}
function rim(...args) {
  const r = ring(...args);
  r.rotation.x = PI/2;
  return r;
}
function sphere(p,mat,x,y,z,r) {
  return mesh(p,new T.SphereGeometry(r,32,20),mat,x,y,z);
}
function pipe(p,mat,points,r) {
  const curve = new T.CatmullRomCurve3(points.map(v => new T.Vector3(...v)));
  return mesh(p,new T.TubeGeometry(curve,Math.max(10,points.length*6),r,16),mat);
}
function lathe(p,mat,profile,x=0,y=0,z=0) {
  return mesh(p,new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),96),mat,x,y,z);
}
// 平滑斜撑宽面的反光，消除弧面上相邻三角形的接缝。
function smoothBridge(geometry) {
  const {position,normal}=geometry.attributes;
  geometry.computeVertexNormals();
  const shared=new Map(), keys=[];
  for(let i=0;i<position.count;i++) {
    const point=new T.Vector3().fromBufferAttribute(position,i);
    const key=point.toArray().map(v=>v.toFixed(3)).join(',');
    keys.push(key);
    if(!shared.has(key)) shared.set(key,new T.Vector3());
    shared.get(key).add(new T.Vector3().fromBufferAttribute(normal,i));
  }
  shared.forEach(n=>n.normalize());
  keys.forEach((key,i)=>{
    const n=shared.get(key);
    normal.setXYZ(i,n.x,n.y,n.z);
  });
}
function label(width,height,paint) {
  const c=document.createElement('canvas');
  c.width=width;
  c.height=height;
  paint(c.getContext('2d'),width,height);
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}
function face(p,x,y,z,w,h,texture) {
  const paint = new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false});
  return mesh(p,new T.PlaneGeometry(w,h),paint,x,y,z);
}

// 喷砂铝的细颗粒和浅木纹。按固定序列生成，避免每次打开时纹理跳变。
function surfaces() {
  let seed=310;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const frost=label(256,256,(ctx,w,h)=>{
    const img=ctx.createImageData(w,h);
    for(let i=0;i<img.data.length;i+=4) {
      const n=Math.round(255-18*random());
      img.data.set([n,n,n,255],i);
    }
    ctx.putImageData(img,0,0);
  });
  frost.wrapS=frost.wrapT=T.RepeatWrapping;
  frost.repeat.set(4,4);
  const grain=label(512,1024,(ctx,w,h)=>{
    const image=ctx.createImageData(w,h);
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
      const u=tau*x/w, v=tau*y/h;
      const offset=u+.013*sin(v+.9*sin(u*3))+.01*cos(2*v+sin(u*2));
      const grain=offset*21+1.4*sin(offset*5)+.6*cos(offset*9);
      const pores=Math.pow((1+sin(grain))/2,5);
      const n=6*sin(grain*.66667)-14*pores+4*cos(3*grain)+(random()-.5)*14;
      image.data.set([224+n,182+n*1.16,124+n*1.37,255],(y*w+x)*4);
    }
    ctx.putImageData(image,0,0);
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  return {
    silver:material(0xedeef0,.972,.38,{map:frost}),
    satin:material(0xd8dcdf,.91,.319,{map:frost}),
    edge:material(0xf6f7f8,.98,.225),
    chrome:material(0xeff2f4,.986,.092),
    darkSteel:material(0x525454,.76,.29),
    rubber:material(0x1c1c1d,.02,.57),
    dark:material(0x1d1e20,.18,.35),
    inside:material(0x09090a,.01,.81),
    sage:material(0x78a27c,.08,.458,{map:frost}),
    sageTrim:material(0x6b936e,.08,.45,{map:frost}),
    glass:material(0x37413f,.17,.135,{transparent:true,opacity:.29,depthWrite:false,side:T.DoubleSide}),
    wood:material(0xf7e9de,0,.46,{map:grain}),
    ink:material(0x28282a,.16,.36)
  };
}

// 沿木料切面投影，木柄端面的纹理也沿原木方向延伸。
function turnedWood(p,m,profile) {
  const piece=lathe(p,m.wood,profile);
  const {position,uv}=piece.geometry.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
    uv.setXY(i,(x+.24*z)/48,(y+z*.7)/146);
  }
  return piece;
}

function ground(p,w,d,x=0,y=.1,z=0) {
  const shadow=label(256,256,(ctx,width,height)=>{
    const g=ctx.createRadialGradient(128,128,0,128,128,128);
    g.addColorStop(0,'#2c211be3');
    g.addColorStop(.49,'#271e1792');
    g.addColorStop(.72,'#39230f32');
    g.addColorStop(1,'#39230f00');
    ctx.fillStyle=g;
    ctx.fillRect(0,0,width,height);
  });
  const object=face(p,x,y,z,w,d,shadow);
  object.rotation.x=-PI/2;
  return object;
}
function screw(p,m,x,y,z,r=2.5) {
  const g=group(p,x,y,z);
  disc(g,m.edge,0,0,0,r,1);
  ring(g,m.darkSteel,0,0,.34,r*.95,.19);
  const hex=cylinder(g,m.rubber,0,0,.52,r*.48,.16,r*.48,6);
  hex.rotation.x=PI/2;
  return g;
}

// 以一圈重复的切削齿描出上下平刀。齿面与齿槽分开反射光线。
function burr(p,m,y,flip=false) {
  const g=group(p,0,y,0);
  if(flip) g.rotation.z=PI;
  lathe(g,m.satin,[[19,-5],[39,-5],[40,-4],[40,0],[33,0],[20,-1.3],[19,-5]]);
  const vertices=[];
  function tooth(count,r1,r2,skew,h,base) {
    for (let i=0;i<count;i++) {
      const a=tau*i/count;
      const vertex=(r,angle,v)=>[r*cos(angle),v,r*sin(angle)];
      const w=tau/count;
      const u=vertex(r1,a,base), v=vertex(r2,a+skew,base);
      const u1=vertex(r1,a+w*.68,base+h),v1=vertex(r2,a+skew+w*.75,base+h);
      const u2=vertex(r1,a+w,base),v2=vertex(r2,a+skew+w,base);
      vertices.push(...u,...u1,...v,...v,...u1,...v1,...u1,...u2,...v1,...v1,...u2,...v2);
    }
  }
  tooth(64,28,39.7,-.19,1.55,0);
  tooth(24,19,28,-.27,2.8,-1.2);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.computeVertexNormals();
  mesh(g,geo,m.edge);
  rim(g,m.edge,0,-4,0,39.7,.42);
}
function scaleBand(p,r,y,h,range) {
  const map=label(4096,160,(ctx,w)=>{
    ctx.fillStyle='#302d2a';
    ctx.textAlign='center';
    ctx.font='bold 55px Arial';
    const count=range.length*10;
    for (let i=0;i<count;i++) {
      const x=(i+5)*w/count;
      const major=i%10===0;
      const h=major?81:i%5===0?66:46;
      ctx.fillRect(x,157-h,major?5:3.5,h);
      if (major) ctx.fillText(range[i/10],x,60);
    }
  });
  return mesh(p,new T.CylinderGeometry(r,r,h,128,1,true),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),0,y,0);
}

// 接粉叉是一片弯曲的开槽金属，背部共用一个固定座，两端各分出上下两片。
function grinderFork(p,m) {
  const fork=group(p,0,116,89);
  disc(fork,m.satin,0,11,-46,9.6,26);
  function segment(a,b,y,depth) {
    const shape=new T.Shape();
    shape.absarc(0,0,38,a,b,false);
    shape.absarc(0,0,33.8,b,a,true);
    shape.closePath();
    const part=mesh(fork,new T.ExtrudeGeometry(shape,{
      depth,curveSegments:38,bevelThickness:.27,bevelSize:.28,bevelSegments:3
    }),m.silver,0,y,0);
    part.rotation.x=-PI/2;
  }
  segment(.59,PI-.59,6.2,9.7);
  segment(-.39,PI+.39,0,6.1);
  segment(-.14,PI+.14,16,6.1);
  for(const y of [5.9,16.2]) screw(fork,m,0,y,-33.4,2.42);
  for(const dir of [-1,1]) {
    for(const [a,y] of [[.39,3.05],[.14,19.05]]) {
      cylinder(fork,m.silver,dir*35.9*cos(a),y,35.9*sin(a),2.37,6.48);
    }
  }
}

// 两枚圆键的端面有同心车纹，外缘为抛光金属。
function grinderKeys(barrel,m) {
  const turning=label(384,384,(ctx,w)=>{
    const r=w/2;
    const glint=ctx.createConicGradient(.33,r,r);
    for(let i=0;i<=8;i++) glint.addColorStop(i/8,i%2===0?'#efefef':'#a0a0a0');
    ctx.fillStyle=glint;
    ctx.fillRect(0,0,w,w);
    ctx.lineWidth=.78;ctx.strokeStyle='#27272733';
    for(let radius=1;radius<r;radius+=2) {
      ctx.beginPath();ctx.arc(r,r,radius,0,tau);ctx.stroke();
    }
  });
  const steel=material(0xf1f2f3,.55,.36,{map:turning});
  for(const y of [31,59]) {
    const key=group(barrel,57.4,y,0);
    key.rotation.y=PI/2;
    disc(key,m.darkSteel,0,0,0,11.1,1.7);
    ring(key,m.chrome,0,0,.67,10.35,.79);
    disc(key,m.edge,0,0,1.12,9.92,1);
    disc(key,m.darkSteel,0,0,1.7,8.66,.32);
    disc(key,m.satin,0,0,2.08,8.1,.85);
    ring(key,m.chrome,0,0,2.47,7.97,.33);
    mesh(key,new T.CircleGeometry(7.77,72),steel,0,0,2.59);
  }
}


export function grinder() {
  const p=new T.Group(), m=surfaces();
  // 跑道形底座，外缘与底部均做倒角。
  const shape=new T.Shape();
  shape.moveTo(-68,-53);
  shape.absarc(0,-53,68,PI,tau,false);
  shape.lineTo(68,53);
  shape.absarc(0,53,68,0,PI,false);
  shape.closePath();
  function base(mat,depth,y,bevel) {
    const plate=mesh(p,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:4,curveSegments:38}),mat,0,y,0);
    plate.rotation.x=-PI/2;
  }
  base(m.silver,8.1,4.2,.95);
  for(const x of [-40,40]) for(const z of [-78,78]) {
    cylinder(p,m.rubber,x,1.65,z,8,3.3);
    screw(p,m,x,.2,z,3).rotation.x=PI/2;
  }
  ground(p,248,392,-5,.05,-6);

  // 机身斜置，铣平下端使整个圆筒沿椭圆面与底板相接。
  const tilt=.367;
  const barrel=group(p,0,13.25,-55);
  barrel.rotation.x=tilt;
  const body=lathe(barrel,m.silver,[[0,0],[55.9,0],[56.9,.55],[57.4,1.6],[57.4,270.15],[57.24,270.38],[56.8,270.55],[0,270]]);
  const a=body.geometry.attributes.position;
  for(let i=0;i<a.count;i++) if(a.getY(i)<4) a.setY(i,a.getY(i)+a.getZ(i)*Math.tan(tilt));
  body.geometry.computeVertexNormals();
  cylinder(barrel,m.satin,0,270.67,0,57.24,.72);
  rim(barrel,m.edge,0,270.49,0,57.25,.2);
  lathe(barrel,m.silver,[[42,271],[56.5,271],[57.4,271.2],[57.4,309.6],[56.6,310.3],[43,310.3],[42,310],[42,271]]);
  rim(barrel,m.edge,0,310,0,56.7,.38);
  cylinder(barrel,m.dark,0,297,0,42,4);
  burr(barrel,m,303);
  cylinder(barrel,m.edge,0,309,0,11,18,6);
  // 螺旋进豆轴。
  const auger=[];
  for(let j=0;j<=40;j++){
    const t=j/40, r=15-9*t;
    auger.push([r*cos(t*10),305+t*17,r*sin(t*10)]);
  }
  pipe(barrel,m.satin,auger,2.1);
  screw(barrel,m,0,322,0,5.2).rotation.x=-PI/2;
  for(let i=0;i<6;i++) {
    const a=i*tau/6;
    screw(barrel,m,47*cos(a),310.4,47*sin(a),2.8).rotation.x=-PI/2;
  }
  const top=group(barrel,0,310.5,0);
  burr(top,m,-3.1,true);
  lathe(top,m.satin,[[18,-2],[38,-2],[40,0],[41,0],[56,0],[57.3,1.2],[57.3,2],[56.6,2.6],[38,2.6],[18,4],[18,-2]]);
  lathe(top,m.silver,[[18,1],[39,1],[40.7,1.7],[40.7,64.9],[40.3,65.5],[37.6,65.6],[37,65],[17,39],[16,36],[16,2],[18,1]]);
  rim(top,m.edge,0,65.36,0,39.8,.32);
  rim(top,m.edge,0,1,0,40.5,.44);
  cylinder(top,m.inside,0,16,0,16,2);
  cylinder(top,m.darkSteel,0,20,0,6,9,4.7);
  rim(top,m.satin,0,21,0,10.2,.85);
  scaleBand(top,40.8,9,14,[5,4,3,2,1,0,9,8,7,6]).rotation.y=.72;
  box(barrel,m.ink,0,308.9,56.97,.74,2.5,1);

  const chute=group(p,0,177,95);
  chute.rotation.x=-.22;
  lathe(chute,m.satin,[[10,0],[13.9,0],[14.6,.83],[14.6,89],[10.5,89],[10,0]]);
  rim(chute,m.edge,0,.43,0,14.23,.35);
  cylinder(chute,m.inside,0,9,0,10.4,3);
  grinderFork(p,m);
  grinderKeys(barrel,m);
  // 接粉杯是真正中空的双壁，底面保留接触阴影。
  ground(p,105,101,0,13.48,89);
  ground(p,82,82,0,13.51,89);
  lathe(p,m.satin,[[0,0],[29,0],[30,1],[36.4,69],[36.3,70.1],[35.8,70.5],[34.4,70.5],[33.9,70.1],[27.5,4],[0,4]],0,13.59,89);
  rim(p,m.edge,0,83.9,89,35.9,.53);

  const dial=group(barrel,-56.8,44,0);
  dial.rotation.z=PI/2;
  cylinder(dial,m.darkSteel,0,1,0,14,2);
  cylinder(dial,m.satin,0,7.7,0,12,12.6);
  scaleBand(dial,12.1,7,9,[3,5,7,9,11,13,15,17]);
  rim(dial,m.edge,0,14,0,11.5,.48);
  cylinder(dial,m.silver,0,14.3,0,11.5,.6);
  box(dial,m.darkSteel,0,14.8,7,.75,.45,7);
  ground(p,176,186,0,13.48,-55);
  const port=group(p,0,33,-108.9);
  port.rotation.y=PI;
  disc(port,m.dark,0,0,0,7.4,6);
  disc(port,m.inside,0,0,3.2,6.3,.4);
  disc(port,m.edge,0,0,3.6,1.6,.8);
  return { object:p, pose:open=>{ top.position.set(-85*open,310.5+open*87,7*open);top.rotation.y=.72*open; } };
}

// 压力表单独绘制标尺与字面。表针、镜圈和表盘各有厚度。
function pressureGauge(p,m,x,y,z) {
  const g=group(p,x,y,z);
  disc(g,m.sageTrim,0,0,0,23.5,4);
  disc(g,m.edge,0,0,2.4,22.8,3.9);
  ring(g,m.chrome,0,0,5,20.5,1.9);
  ring(g,m.darkSteel,0,0,4.9,18.8,.85);
  const scale=label(768,768,ctx=>{
    ctx.translate(384,384);
    ctx.beginPath();ctx.arc(0,0,382,0,tau);ctx.fillStyle='#f6f2e9';ctx.fill();
    ctx.strokeStyle='#a6351e';ctx.lineWidth=23;
    ctx.beginPath();ctx.arc(0,0,320,-1.41,.54);ctx.stroke();
    ctx.fillStyle='#201e18';ctx.font='bold 38px Arial';ctx.textAlign='center';
    for(let i=0;i<=64;i++) {
      const a=-2.32+i*4.64/64;
      ctx.save();
      ctx.rotate(a);ctx.fillRect(-3,-336,i%4===0?7:4,i%4===0?48:25);
      ctx.restore();
      if(i%8===0) ctx.fillText(String(i/4),250*sin(a),-250*cos(a)+10);
    }
    ctx.font='bold 50px Arial';ctx.fillText('WPM',0,-100);
    ctx.font='40px Arial';ctx.fillText('BAR',0,195);

  });
  face(g,0,0,4.95,38,38,scale);
  const needle=group(g,0,0,5.4);
  needle.rotation.z=2.32;
  box(needle,m.dark,0,4.8,0,.68,21,.38,.18);
  box(needle,m.dark,0,-3.9,0,1.87,6,.45,.2);
  disc(needle,m.chrome,0,0,.45,2,.95);
  disc(needle,m.inside,0,0,1,.9,.24);
}

function plaque(p,mat,x,y,z,w,h) {
  const shape=new T.Shape(), r=h/2;
  shape.absarc(w/2-r,0,r,-PI/2,PI/2,false);
  shape.absarc(-w/2+r,0,r,PI/2,3*PI/2,false);
  shape.closePath();
  mesh(p,new T.ExtrudeGeometry(shape,{depth:1.6,bevelThickness:.56,bevelSize:.56,bevelSegments:3}),mat,x,y,z);
}

function controls(p,m) {
  const front=group(p,0,378,38.5);
  plaque(front,m.chrome,-67,0,1.3,54.6,18.6);
  plaque(front,m.inside,-67,0,2.7,51.3,15);
  for (const [x,kind] of [[-109,'power'],[-26,'dial'],[70,'single'],[93,'double'],[116,'water']]) {
    const key=group(front,x,0,0);
    key.rotation.x=PI/2;
    cylinder(key,m.sageTrim,0,1.1,0,10.3,1.1);
    lathe(key,m.chrome,[[5.9,1],[9,1],[9.5,2],[9.4,4.8],[9,5.4],[8,6.2],[6.7,6.2],[6,5.3],[5.9,1]]);
    cylinder(key,m.inside,0,4,0,6.55,3);
    const h=kind==='dial'?11.5:6;
    lathe(key,kind==='dial'?m.satin:m.chrome,[[0,4],[5.65,4],[5.65,h],[5.15,h+.53],[0,h+.66]]);
    if(kind==='dial') rim(key,m.edge,0,h-.17,0,5.42,.4);
    face(front,x,15,1.44,12,9,label(168,126,ctx=>{
      ctx.strokeStyle=ctx.fillStyle='#1a2018';
      ctx.lineWidth=13;
      ctx.lineCap='round';
      if(kind==='power'){
        ctx.beginPath();ctx.arc(84,68,40,-.87,PI+.87);
        ctx.moveTo(84,15);ctx.lineTo(84,57);ctx.stroke();
      } else if(kind==='dial') {
        ctx.translate(84,64);
        for(let i=0;i<8;i++) {
          ctx.fillRect(-8,-48,16,23);
          ctx.rotate(PI/4);
        }
        ctx.beginPath();ctx.arc(0,0,30,0,tau);ctx.lineWidth=18;ctx.stroke();
      } else if(kind==='water') {
        ctx.lineWidth=9;
        ctx.beginPath();ctx.moveTo(58,46);ctx.lineTo(62,103);ctx.lineTo(106,103);ctx.lineTo(110,46);
        ctx.moveTo(61,67);ctx.lineTo(109,67);ctx.stroke();
        ctx.beginPath();ctx.arc(84,25,10,0,tau);ctx.fill();
      } else {
        for(const x of kind==='single' ? [84] : [48,120]){
          ctx.beginPath();ctx.arc(x,29,8,0,tau);ctx.fill();
          ctx.beginPath();ctx.arc(x,54,29,0,PI);ctx.fill();
          ctx.fillRect(x-30,91,60,8);
        }
      }
    }));
  }
}


function steamAssembly(p,m) {
  // 侧面阀座、直杆和逐渐收细的木握把。转轴与拨杆是两件独立的零件。
  const pivot=group(p,151,344,6);
  pivot.rotation.z=-PI/2;
  cylinder(pivot,m.darkSteel,0,.45,0,16.9,1.1);
  lathe(pivot,m.chrome,[[0,1],[16.8,1],[16.7,2.5],[14.6,14],[13.6,16.5],[12.8,17],[0,17]]);
  rim(pivot,m.satin,0,15.8,0,13.58,.47);
  cylinder(pivot,m.edge,0,17.2,0,11.4,.8);
  rim(pivot,m.chrome,0,17.6,0,4.3,.36);
  screw(pivot,m,0,17.65,0,3.65).rotation.x=-PI/2;
  const hinge=group(p,161,344,6);
  cylinder(hinge,m.chrome,0,14,0,4.15,6);
  sphere(hinge,m.chrome,0,16,0,4.08);
  const lever=group(hinge,0,16,0);
  lever.quaternion.setFromUnitVectors(up,new T.Vector3(.8,.55,.22).normalize());
  cylinder(lever,m.chrome,0,12,0,3.94,24.4,3.56);
  cylinder(lever,m.edge,0,23.3,0,4.17,2,4.6);
  turnedWood(lever,m,[[0,24.1],[4.7,24.1],[5.4,24.7],[6,27.4],[9.2,34.6],[10.5,38],[10.8,40.3],[10.4,42.8],[9,45.2],[7.1,47.3],[4.6,48.6],[2.2,49.2],[0,49.4]]);

  // 关节朝前探出，弯头以下的隔热套和两孔喷嘴与钢管共轴。
  disc(p,m.chrome,110,311,45,11.9,12);
  ring(p,m.edge,110,311,50,10.9,1.06);
  sphere(p,m.chrome,110,311,54,9.3);
  pipe(p,m.chrome,[[110,311,54],[110,310,69],[110,308,79],[110,304,83],[110,298,85]],4.05);
  const wand=group(p,110,298,85);
  wand.quaternion.setFromUnitVectors(up,new T.Vector3(.116,-1,.26).normalize());
  cylinder(wand,m.chrome,0,84,0,4.17,169);
  lathe(wand,m.rubber,[[4,2],[7.4,2],[8.1,3.6],[8,10],[7.4,19],[7.4,36],[8,43],[8,45],[7.4,46],[4,46]]);
  const pad=box(wand,m.dark,5.9,24,1,7.8,35,9,3.7);
  pad.rotation.z=.056;
  rim(wand,m.darkSteel,0,166,0,4.32,.37);
  lathe(wand,m.edge,[[4.2,166],[5,167],[5.3,173],[5.2,178],[4.9,179],[2.8,183],[2.1,183.5],[0,183.5]]);
  for(const side of [-1,1]) {
    const jet=group(wand,side*3.83,181.2,0);
    jet.rotation.z=-side*1.11;
    cylinder(jet,m.inside,0,0,0,.88,.42);
  }
  return hinge;
}


// 网片下方能隐约看到分水板的孔阵。用贴图保留细织纹，近看时只有外框与紧固件凸起。
function showerScreen(head,m) {
  const steel=label(768,768,(ctx,w,h)=>{
    ctx.translate(w/2,h/2);
    ctx.fillStyle='#f9f9f9';
    ctx.fillRect(-w/2,-h/2,w,h);
    ctx.fillStyle='#939395';
    for(let y=-5;y<=5;y++) for(let x=-5;x<=5;x++) {
      if(x*x+y*y<3 || x*x+y*y>30) continue;
      ctx.beginPath();
      ctx.arc(x*61,y*61,17,0,tau);
      ctx.fill();
    }
    ctx.rotate(.43);
    for(let i=-560;i<560;i+=7) {
      ctx.fillStyle='#41434595';
      ctx.fillRect(i,-560,3.5,1120);
      ctx.fillRect(-560,i,1120,3.5);
      ctx.fillStyle='#f4f4f2c0';
      ctx.fillRect(i+3.5,-560,1.2,1120);
      ctx.fillRect(-560,i+3.5,1120,1.2);
    }
  });
  const screen=mesh(head,new T.CircleGeometry(26.9,96),material(0xfaf9f6,.45,.55,{map:steel}),0,249,0);
  screen.rotation.x=PI/2;
  rim(head,m.edge,0,249.1,0,27.7,1.05);
  cylinder(head,m.satin,0,248.85,0,6.2,.6);
  cylinder(head,m.edge,0,248.39,0,4.6,1.4,5.2);
  for(const angle of [.31,.31+PI/2]) box(head,m.dark,0,247.62,0,5.7,.24,1.26,.1).rotation.y=angle;

  // 密封圈与两段锁耳内收在冲煮头内壁，给粉碗的两侧卡耳让位。
  const seal=material(0xefe7d6,.015,.65);
  lathe(head,seal,[[28.2,249.5],[29,248.3],[34.6,248.3],[35.5,249.2],[35.5,253],[28.2,253],[28.2,249.5]]);
  rim(head,seal,0,248.55,0,31.1,.65);
  cylinder(head,m.darkSteel,0,252.5,0,42.8,1.2);
  for(const angle of [0,PI]) {
    const lip=new T.Shape();
    lip.absarc(0,0,43,.38,PI-.38,false);
    lip.absarc(0,0,35.6,PI-.38,.38,true);
    lip.closePath();
    const lock=mesh(head,new T.ExtrudeGeometry(lip,{depth:3.8,curveSegments:36,bevelSize:.42,bevelThickness:.38,bevelSegments:3}),m.edge,0,239.5,0);
    lock.rotation.set(-PI/2,0,angle-.81);
    for(const a of [.35,1.94]) {
      const t=angle+a;
      const bolt=group(head,46*cos(t),239.7,46*sin(t));
      cylinder(bolt,m.satin,0,0,0,2.92,1);
      for(const rot of [t,t+PI/2]) box(bolt,m.darkSteel,0,-.54,0,3.75,.21,.82,.1).rotation.y=rot;
    }
  }
}

function portafilter(head,m) {
  const filter=group(head,0,248,0);
  lathe(filter,m.chrome,[[0,-31],[20,-31],[27,-30],[31,-28],[33.6,-25],[34.3,-21],[34.3,-4],[33.5,-3],[30,-3],[29,-26],[0,-26],[0,-31]]);
  lathe(filter,m.edge,[[0,-26],[28,-26],[29,-24],[29,-1],[30,0],[33.4,0],[34,-.6],[34,-2.5],[30,-3],[30,-26],[0,-26]]);
  for(const x of [-36.3,36.3]) box(filter,m.edge,x,-2.75,0,10.3,4.2,19.5,1.5);
  const holes=label(384,384,ctx=>{
    ctx.fillStyle='#373738';
    for(let y=-168;y<=168;y+=9) for(let x=-168;x<=168;x+=9) {
      if(x*x+y*y<28300) ctx.fillRect(x+190,y+190,4,4);
    }
  });
  face(filter,0,-25.65,0,55,55,holes).rotation.x=-PI/2;
  // 一体成形的双出口，弧形分流槽两端朝下。
  cylinder(filter,m.chrome,0,-34,0,10.4,10,13.2);
  rim(filter,m.edge,0,-37.8,0,10.3,.64);
  const spout=new T.Shape();
  spout.moveTo(-19,-54);
  spout.bezierCurveTo(-20,-44,-14,-38,0,-38);
  spout.bezierCurveTo(14,-38,20,-44,19,-54);
  spout.lineTo(15.5,-54);
  spout.bezierCurveTo(13,-47,6,-46,0,-46);
  spout.bezierCurveTo(-6,-46,-13,-47,-15.5,-54);
  spout.closePath();
  mesh(filter,new T.ExtrudeGeometry(spout,{depth:10,bevelSize:1.4,bevelThickness:1.6,bevelSegments:4}),m.chrome,0,0,-5);
  for(const x of [-17.6,17.6]) box(filter,m.inside,x,-55.4,0,2.7,.32,9,.13);

  const handle=group(filter,0,-18,28);
  handle.rotation.x=PI/2+.146;
  lathe(handle,m.chrome,[[0,0],[14,0],[12,12],[10.8,20],[10.8,27],[13,29],[13,31],[0,31]]);
  rim(handle,m.darkSteel,0,31,0,12.65,.52);
  turnedWood(handle,m,[[0,31.5],[12.5,31.5],[13.9,32.2],[14.4,35],[15.1,48],[16,83],[17.5,119],[18.6,136],[18.6,143],[18.3,146],[17.6,147.5],[16,148.4],[0,148.4]]);
  return filter;
}

function brewGroup(p,materials,hinge) {
  const m={...materials,chrome:materials.chrome.clone()};
  const head=group(p,36,0,119);
  m.chrome.metalness=.94;
  // 侧面是镂空的斜撑，前端落在圆形冲煮头的肩部。螺帽位于靠背板的一端。
  const arm=new T.Shape();
  arm.moveTo(-78,238);
  arm.lineTo(-78,331);
  arm.quadraticCurveTo(-77,345,-65,349);
  arm.lineTo(-43,349);
  arm.quadraticCurveTo(-36,349,-32,342);
  arm.lineTo(-3,293);
  arm.quadraticCurveTo(0,285,8,277);
  arm.lineTo(-17,257);
  arm.lineTo(-44,253);
  arm.lineTo(-48,238);
  arm.closePath();
  const gap=new T.Path();
  gap.moveTo(-61,288);
  gap.lineTo(-61,330);
  gap.quadraticCurveTo(-61,335,-57,335);
  gap.lineTo(-46,335);
  gap.quadraticCurveTo(-44,335,-42,332);
  gap.lineTo(-18,292);
  gap.quadraticCurveTo(-14,284,-22,284);
  gap.lineTo(-56,284);
  gap.quadraticCurveTo(-61,284,-61,288);
  arm.holes.push(gap);
  const bridge=new T.ExtrudeGeometry(arm,{depth:36,steps:24,bevelThickness:4.2,bevelSize:2.8,bevelSegments:6});
  const pos=bridge.attributes.position;
  for(let i=0;i<pos.count;i++) {
    const k=T.MathUtils.smoothstep(pos.getY(i),274,349);
    const across=(pos.getZ(i)-18)/22.2;
    const front=T.MathUtils.smoothstep(pos.getX(i)+.59*(pos.getY(i)-293),-17,-4);
    pos.setX(i,pos.getX(i)-front*across*across*7);
    pos.setZ(i,across*22.2*(1.25-.46*k));
  }
  smoothBridge(bridge);
  mesh(head,bridge,m.chrome).rotation.y=-PI/2;
  box(head,m.chrome,0,257,-62,54,38,31,3.6);
  cylinder(head,m.chrome,0,352,-54,9.5,3.5);
  cylinder(head,m.chrome,0,358,-54,8.5,8.6,8.5,6);
  cylinder(head,m.edge,0,363.2,-54,7.3,2.1,5.3,6);
  const hot=face(head,0,307,-7.5,17,13,label(190,150,ctx=>{
    ctx.strokeStyle='#58382ca6';ctx.lineWidth=6;ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(96,10);ctx.lineTo(177,138);ctx.lineTo(14,138);ctx.closePath();ctx.stroke();
    for(const x of [74,95,116]){
      ctx.beginPath();ctx.moveTo(x,112);ctx.bezierCurveTo(x+12,96,x-11,88,x,72);ctx.stroke();
    }
    ctx.fillStyle=ctx.strokeStyle;ctx.fillRect(61,119,69,4);
  }));
  hot.rotation.x=-.534;
  // 冲煮头的底面向内凹，外沿连续倒角。
  lathe(head,materials.chrome,[[42.7,240],[50.5,240],[52,240.5],[52.85,242.4]]);
  lathe(head,m.chrome,[[52.85,242.4],[52.8,270],[52.5,274],[51.7,275.7],[50,277],[46,277.6],[25,278.2],[0,278.2],[0,253.4],[42.7,253.4],[42.7,240]]);
  rim(head,m.chrome,0,241.4,0,52.36,.44);
  // 独立的热水出口在冲煮头后方。
  const water=group(head,0,237,-63);
  water.rotation.x=-.33;
  cylinder(water,m.chrome,0,-4,0,5.2,10);
  cylinder(water,m.chrome,0,-14,0,7.5,12,6.3);
  cylinder(water,m.rubber,0,-20.1,0,5.8,.3);
  showerScreen(head,m);
  const filter=portafilter(head,m);
  return {
    object:p, reflection:{head,steel:m.chrome}, hinge,
    pose(open,lever) {
      hinge.rotation.x=1.45*lever;
      // 先解锁，再下移，最后才向外抽出手柄。
      const drop=T.MathUtils.smoothstep(open,.3,.77);
      const pull=T.MathUtils.smoothstep(open,.58,1);
      filter.rotation.y=-.085-.725*T.MathUtils.smoothstep(open,0,.34);
      filter.position.set(-105*pull,248-72*drop,58*pull);
    }
  };
}


export function espressoMachine() {
  const p=new T.Group(),m=surfaces();
  ground(p,535,500,-10,.05,-5);
  for(const x of [-111,111]) for(const z of [-149,153]) {
    cylinder(p,m.rubber,x,15,z,25,27,24);
    cylinder(p,m.dark,x,4,z,25.4,6);
    rim(p,m.darkSteel,x,8,z,24.6,.65);
    cylinder(p,m.inside,x,1,z,23,2);
    for(let i=0;i<12;i++) {
      const a=tau*i/12;
      cylinder(p,m.dark,x+24.75*cos(a),4,z+24.75*sin(a),.83,5,.83,8);
    }
    ground(p,116,100,x,.3,z);
  }
  // 机壳、两侧折边、水箱上盖和背板散热槽。
  box(p,m.darkSteel,0,32,0,294,11,368,4);
  box(p,m.sage,0,242,-77,296,328,225,4);
  box(p,m.sage,0,241,35,269,324,9,3);
  for(const dir of [-1,1]) {
    box(p,m.sage,143*dir,244,-71,16,337,238,2.3);
    box(p,m.sageTrim,133*dir,242,38,2.5,325,4,1);
    box(p,m.sageTrim,147*dir,240,-185,4,319,4,1);
    for(const y of [103,386])for(const z of [-168,33]){
      screw(p,m,151*dir,y,z,2.65).rotation.y=dir*PI/2;
    }
  }
  box(p,m.sageTrim,0,406,-73,269,8,230,2);
  box(p,m.dark,0,410,-138,262,3.6,83,1.7);
  box(p,m.sage,0,412,-138,261,3.2,81.6,1.4);
  box(p,m.darkSteel,0,414,-136,76,1,10,.49);
  box(p,m.sage,0,415,-139,71,2,6,.9);
  for(const side of [-1,1]) {
    box(p,m.sage,134*side,411,-72,3.7,8,227,1.5);
    for(const z of [-161,23]) screw(p,m,126*side,410.2,z,3).rotation.x=-PI/2;
  }
  box(p,m.sageTrim,0,246,-189.4,271,297,6.4,3.1);
  for(const x of [-125,125]) for(const y of [108,384,243]) screw(p,m,x,y,-193.3,3).rotation.y=PI;
  for(const y of [172,318])for(let i=0;i<8;i++)for(const x of [-63,63]){
    box(p,m.darkSteel,x,y+i*6,-192.67,87,2.8,1.1,.49);
    box(p,m.sage,x,y+i*6+1.95,-193.3,89,2.8,2.6,1.17);
  }
  box(p,m.dark,77,126,-195,36,24,6,2.9);
  box(p,m.inside,77,126,-198,30,19,1.4,.6);
  for(const x of [-8,0,8])box(p,m.satin,77+x,126+(x===0?3:-2),-199.4,1.8,6,2.2);
  const badge=face(p,-56,130,-192.95,97,35,label(776,280,ctx=>{
    ctx.fillStyle='#363532';ctx.fillRect(0,0,776,280);
    ctx.fillStyle='#e4dfd1';ctx.font='900 72px Arial';ctx.fillText('WPM',25,87);
    ctx.font='44px monospace';ctx.fillText('KD-310GB',415,83);
    ctx.fillRect(25,119,712,3);ctx.font='40px Arial';ctx.fillText('ESPRESSO MACHINE',25,188);
    ctx.font='27px Arial';ctx.fillText('WELHOME PRO',25,237);
  }));
  badge.rotation.y=PI;

  // 五金与背板接触处的近场阴影。
  for(const [x,y,w,h] of [[36,291,142,221],[90,155,66,66],[110,311,58,58],[-66,256,164,229]]) {
    ground(p,w,h,x,y,39.68).rotation.x=0;
  }
  ground(p,177,135,-67,410.2,-27);
  ground(p,195,190,35,92,117).material.opacity=.47;
  // 机内磨豆位、粉碗托和烟色豆仓。
  box(p,m.dark,-67,260,40,102,138,10,4.7);
  box(p,m.inside,-67,260,45,95,131,2,.98);
  cylinder(p,m.dark,-67,315,48,23,16);
  cylinder(p,m.darkSteel,-67,302,57,14.2,11.3,18);
  for(let i=0;i<11;i++) {
    const a=i*PI/10;
    box(p,m.dark,-67+15.8*cos(a),302,57+15.8*sin(a),2,9,2,.72).rotation.y=-a;
  }
  const rest=new T.Shape();
  rest.absarc(0,0,39,.13,PI-.13,false);
  rest.absarc(0,0,34,PI-.13,.13,true);
  rest.closePath();
  const fork=mesh(p,new T.ExtrudeGeometry(rest,{depth:6.5,bevelThickness:.8,bevelSize:.6,bevelSegments:3}),m.chrome,-67,276,84);
  fork.rotation.x=-PI/2;
  for(const side of [-1,1]) {
    const tab=new T.Shape();
    tab.moveTo(-4,0);tab.lineTo(4,0);tab.lineTo(4,14);tab.closePath();
    const prong=mesh(p,new T.ExtrudeGeometry(tab,{depth:11.4,bevelSize:.5,bevelThickness:.52,bevelSegments:3}),m.edge,-67+side*35,276,70);
    prong.scale.x=side;
  }
  box(p,m.dark,-67,196,57,91,7,31,3.3);
  box(p,m.darkSteel,-67,236,49,62,21,7,2.8);
  disc(p,m.chrome,-67,239,54,5,5);
  disc(p,m.satin,-67,262,47,2,3);
  const hopper=group(p,-67,408,-27);
  cylinder(hopper,m.rubber,0,6,0,48,12);
  cylinder(hopper,m.dark,0,19,0,37,14,37);
  cylinder(hopper,m.darkSteel,0,26,0,36.8,3);
  cylinder(hopper,m.dark,0,29,0,36,3,34);
  lathe(hopper,m.glass,[[28,28],[35,29],[56,48],[57,51],[58.5,91],[55.5,91],[54,52],[28,30]]);
  rim(hopper,m.darkSteel,0,49,0,55,.86);
  rim(hopper,m.darkSteel,0,88,0,57,1.2);
  cylinder(hopper,m.dark,0,90,0,57.7,6.6);
  turnedWood(hopper,m,[[0,92],[57,92],[58,94],[58,97],[56,100],[49,101],[0,101]]);
  face(hopper,0,18.6,37.12,4,5,label(48,60,ctx=>{
    ctx.fillStyle='#eae9df';
    ctx.beginPath();ctx.moveTo(3,4);ctx.lineTo(45,4);ctx.lineTo(24,56);ctx.fill();
  }));
  box(hopper,m.dark,44,6,6,10,9,17,2.6);
  screw(hopper,m,49,6,6,2.2).rotation.y=PI/2;
  controls(p,m);
  pressureGauge(p,m,90,155,40);

  // 接水盘、金属格栅与铆接铭牌。
  box(p,m.sageTrim,0,58,-74,299,56,230,3);
  box(p,m.sage,0,58,117,298,56,156,3);
  box(p,m.sage,0,56,193,297,53,6,2.5);
  box(p,m.dark,0,86,117,263,3,145,1.3);
  box(p,m.chrome,0,87,117,258,2.4,141,1.15);
  box(p,m.inside,0,88.4,117,250,1,135,.38);
  for (let i=0;i<18;i++) cylinder(p,m.chrome,0,90,52+i*7.66,1.01,248,1.01,12).rotation.z=PI/2;
  for (const x of [-122,-25,25,122]) disc(p,m.chrome,x,90.8,117,1.02,135);
  plaque(p,m.edge,0,56,195.3,92,32);
  plaque(p,m.dark,0,56,196.46,90,30);
  for(const x of [-39,39]) screw(p,m,x,56,198.68,2.52);
  face(p,0,56,198.79,62,25,label(620,250,ctx=>{
    ctx.textAlign='center';ctx.fillStyle='#efeee9';
    ctx.font='1000 166px Arial';ctx.fillText('WPM',310,157);
    ctx.font='bold 52px Arial';ctx.fillText('WELHOME PRO',310,222);
  }));

  const hinge=steamAssembly(p,m);
  return brewGroup(p,m,hinge);
}
