/* 所有镜头共用 1254 × 1254 的照片坐标。按经过的秒数采样，暂停、跳过都不补帧。 */
(() => {
  const bar = window.CoffeeBar ||= {};
  const side = 1254;
  // 配方、动效与实录共用这一组秒数。调制镜头的前后各留一点时间给杯子。
  const seconds = bar.seconds = {
    grind:4.15, extract:6.1, settle:4.85, water:5.9, steam:3.4,
    ice:3.26, milk:4.2, blend:5.1, print:1.78
  };
  const tau = 2 * Math.PI;
  const { sin, cos, sqrt, exp } = Math;
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const range = (x, a, b) => ease((x - a) / (b - a));

  // 同一颗粉、气泡在相邻帧保持身份和轨迹。
  let seed = 310;
  const random = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;
  const particles = Array.from({ length: 850 }, () => [random(), random(), random(), random()]);
  const grounds = ['#2f1407', '#4a2110', '#4f230c', '#733716', '#311706', '#884a28'];
  const rim = new Path2D('M405 882Q497 865 606 881C584 900 423 900 405 882Z');
  const fork = new Path2D('M385 642H622V882Q510 911 385 882Z M439 765Q537 774 566 757L565 833Q531 844 425 841V817H513Q527 802 510 800L445 796V782H439Z');

  function colors(gradient, stops) {
    stops.forEach((color, i) => gradient.addColorStop(i / (stops.length - 1), color));
    return gradient;
  }

  function ellipse(ctx, x, y, rx, ry, fill) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, tau);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
  }

  function powder(ctx, time, length, rpm) {
    const dose = range(time, .28, length - .51);
    const speed = Math.sqrt(rpm / 900);
    ctx.save();
    ctx.clip(fork, 'evenodd');
    // 接粉杯口在最前面，粉堆逐渐越过内沿。
    if (dose > .25) {
      ctx.save();
      ctx.clip(rim);
      ellipse(ctx, 502, 909 - 22 * dose, 85, 11, '#361805');
      ctx.restore();
      for (let i = 0; i < particles.length; i++) {
        const [a, b, c] = particles[i];
        const x = 504 + (a - .5) * 154;
        const f = 1 - Math.abs(x - 498) / 79;
        const y = 897 - (dose - .3) * f * (22 + 47 * b);
        if (y < 890 - 4 * (1 - f)) {
          ctx.fillStyle = grounds[i % 6];
          ctx.fillRect(x, y, 2 + c * 4, 2 + b * 6);
        }
      }
    }
    // 每一批粉有不同的初速度，离开出粉嘴后沿重力抛物线落下。
    for (let i = 0; i < particles.length; i++) {
      const [a,b,c,d] = particles[i];
      const cycle = .33 / speed;
      const start = (Math.floor(time / cycle - a) + a) * cycle;
      const age = time - start;
      if (start < .16 + .08 * d || start > length - .65 - c * .28 || age < 0) continue;
      const density=.8+.11*sin(26*start)+.08*sin(53*start)-.26*range(start,length-1.5,length-.7);
      if(d>density) continue;
      const offset = (b + d - 1) * (21 + c * 10);
      const x = 498 + offset + sin(start * 50) * 3 + (c - .5) * 136 * age;
      const y = 669 + offset * .17 + (196 + 192 * speed * d) * age + 2450 * age * age;
      if (y > 892 - 30 * dose ** 3) continue;
      ctx.fillStyle = grounds[i % 6];
      ctx.fillRect(x, y, 1.15 + 2.6 * c, 2.2 + b * 2.7 + age * 9);
    }
    ctx.restore();
  }

  function bubble(ctx, x, y, r, aspect = 1) {
    ellipse(ctx, x, y, r * 1.16, r * aspect * 1.18, '#ffc776ad');
    ellipse(ctx, x, y, r, r * aspect, '#351204cd');
    ellipse(ctx, x - r * .34, y - r * aspect * .43, r * .33, r * aspect * .27, '#fff6e3ea');
  }

  function steam(ctx, x, y, scale, time, strength) {
    if (strength <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.globalCompositeOperation = 'screen';
    // 上升、横向漂移和扩散分别随气团年龄增加。
    for (let i = 0; i < 64; i++) {
      const [a,b,c] = particles[i];
      const u = (a + time * (.37 + c * .15)) % 1;
      const drift = 30 * sin(7 * u - time + b * 2) + 55 * u * u;
      const px = (i % 3 - 1) * 84 + drift + 53 * (b - .5);
      const py = -u * 295;
      const radius = 15 + u * (20 + 32 * c);
      const cloud = colors(ctx.createRadialGradient(px, py, 0, px, py, radius), ['#fff7ea','#fff6e08a','#fff6e000']);
      ctx.globalAlpha = .091 * strength * (1 - u) * sin(u * Math.PI);
      ctx.fillStyle = cloud;
      ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);
    }
    for (const offset of [-.65,.33,1.27]) {
      for (let j = 0; j < 14; j++) {
        ctx.beginPath();
        ctx.strokeStyle = '#fff6e4';
        ctx.globalAlpha = .008 * strength * (1 - j / 18);
        ctx.lineWidth = 1.8 + j * 1.5;
        for (let i = 0; i < 36; i++) {
          const u = i / 36;
          const curl = 18 * sin(9 * u - time * 2 + offset * 4) + j * u * 2;
          ctx.lineTo(offset * 98 + curl + u * u * 64,-u * 236 - j - 10);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 收缩的自由液柱。每条高光沿着流向传播，尾端在断流后继续下落。
  const liquids = {
    dark: ['#3d1104','#8d3408','#c7600c','#672000','#471305'],
    gold: ['#86400a','#da8122','#ffb23c','#d86c10','#743005'],
    water: ['#6d452691','#fff4d892','#e7f4f329','#aeafaa29','#fffaf263','#5434168c'],
    milk: ['#d5b998','#f0d6b2','#fff4df','#fff9ef','#fff6e5'],
    shot: ['#310c00','#7a2708','#ad420e','#c86b19','#6a2204','#451404']
  };
  function pour(ctx, { x, y, toX, toY, radius, type, age, duration, transit = .22 }) {
    if (age <= 0 || age >= duration + transit) return;
    const start = clamp((age - duration) / transit) ** 1.65;
    const end = clamp(age / transit) ** 1.65;
    const moving = type === 'water';
    const spread = moving ? 3.85 : type === 'shot' ? 2 : .68;
    const path = [];
    for (let i = 0; i <= 42; i++) {
      const f = start + (end - start) * i / 42;
      const oscillation = f * 16 - age * 42;
      const cx = x + (toX - x) * (1 - (1 - f) ** 2) + sin(oscillation * .57) * spread * f;
      const cy = y + f * (toY - y);
      const width = radius * (.62 + .38 * exp(-f * 5)) * (1 + .052 * sin(oscillation) + .09 * sin(oscillation * 3) * f * spread / 3);
      path.push({ cx, cy, width, oscillation });
    }
    // 分条描绘折射，保留弯曲水线的透明中心。
    const shades = liquids[type];
    function edge(pos, reverse) {
      for (let i = 0; i < path.length; i++) {
        const p = path[reverse ? path.length - 1 - i : i];
        const wobble = moving ? .095 * sin(p.oscillation * 1.4 + 4 * pos) : 0;
        ctx.lineTo(p.cx + p.width * (pos + wobble), p.cy);
      }
    }
    if (moving) {
      for (let i = 0; i < shades.length; i++) {
        ctx.beginPath();
        edge(-1 + i * 2 / shades.length, false);
        edge(-1 + (i + 1) * 2 / shades.length + .028, true);
        ctx.closePath();
        ctx.fillStyle = shades[i];
        ctx.fill();
      }
      for (let i = 0; i < 20; i++) {
        ctx.strokeStyle = i % 2 ? '#40250e50' : '#fffff5a0';
        ctx.lineWidth = .82 + (i % 4) * .29;
        ctx.beginPath();
        const begin = (i * 3 + Math.floor(64 * age)) % 48 - 7;
        for (let j = Math.max(0, begin); j < Math.min(begin + 10, path.length); j++) {
          const p = path[j];
          ctx.lineTo(p.cx + p.width * (.73 * cos(i * 2) + .23 * sin(p.oscillation + i * 5)),p.cy);
        }
        ctx.stroke();
      }
    } else {
      ctx.save();
      ctx.beginPath();
      edge(-1,false);
      edge(1,true);
      ctx.clip();
      for (let i = 1; i < path.length; i++) {
        const p = path[i];
        const prev = path[i - 1];
        const slope = (p.cx - prev.cx) / Math.max(.01, p.cy - prev.cy);
        const dx = p.width / (1 + slope * slope);
        const center = p.cx + p.width * .095 * sin(p.oscillation * .75);
        const gradient = ctx.createLinearGradient(center - dx,p.cy + slope * dx,center + dx,p.cy - slope * dx);
        ctx.fillStyle = colors(gradient,shades);
        ctx.fillRect(p.cx - radius * 3,prev.cy - 1,radius * 6,p.cy - prev.cy + 2);
      }
      ctx.restore();
    }
    for (let i = 0; i < (moving ? 61 : 7); i++) {
      const p = path[Math.floor(((i * .19 + age * 3.2) % 1) * path.length)];
      ctx.fillStyle = moving ? '#fffdeeab' : '#fff9cf70';
      ctx.fillRect(p.cx + (.65 * sin(i * 9 + age * 8)) * p.width, p.cy, .8 + i % 2, 1 + i % 9);
    }
    if (end < 1) {
      const p = path.at(-1);
      ellipse(ctx, p.cx, p.cy, p.width * 1.24, p.width * 1.46, shades[2]);
    }
  }

  function ripple(ctx, x, y, radius, aspect, time, opacity) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(1,aspect);
    for (let i = 0; i < 5; i++) {
      const u = (time * 1.64 + i / 5) % 1;
      ctx.globalAlpha = .64 * opacity * (1 - u);
      ctx.lineWidth = 2.5 + 4 * (1 - u);
      ctx.strokeStyle = i % 2 ? '#e7ad70' : '#441b0a';
      ctx.beginPath();
      for (let j = 0; j < 36; j++) {
        const a = i + time + j / 9;
        const r = 3 + radius * u + (sin(a * 7 + time * 4) + sin(a * 3)) * (radius * .017);
        ctx.lineTo(r * cos(a),r * sin(a));
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function extraction(ctx, time, length) {
    const fill = range(time, .45, length - .27);
    const level = 823 - 64 * fill;
    const streamEnd = length - .63;
    const strength = range(time, .25, .73) * (1 - range(time, streamEnd, length));
    steam(ctx, 590, 765, .92, time, range(time, .85, 2.25));
    ctx.save();
    ellipse(ctx, 600, 739, 199, 42.5);
    ctx.clip();
    ellipse(ctx, 600, level, 193, 35, colors(ctx.createLinearGradient(412,0,781,0),
      ['#a14808','#ffc365','#dc832a','#b5661b','#6e2e08']));
    ctx.clip();
    for (let i = 0; i < 380; i++) {
      const [a,b,c,d] = particles[i];
      const angle = a * tau + .16*time*c + .083*sin(time*1.36+c*8);
      const r = 1 - b ** 2 * .92;
      bubble(ctx, 600 + cos(angle) * 189 * r, level + sin(angle) * 33 * r, 5 * d ** 3 + .56, .49);
    }
    for (const x of [490,697]) {
      ellipse(ctx, x, level, 16 * strength, 4, '#712b097d');
      ripple(ctx, x, level, 81, .26, time, strength);
    }
    ctx.restore();
    for (const [x,y,delay] of [[490,526,0],[697,524,.073]]) {
      const age = time - delay;
      const end = Math.min(795, level);
      const type = time > length*.66 ? 'gold' : 'dark';
      ctx.save();
      ctx.clip(new Path2D('M402 493H800V740C793 796 408 796 402 740Z'));
      if (age > .1 && age < .36) {
        ellipse(ctx, x, y, 10 * (age - .09) * 4, 65 * (age - .1), '#702605');
      }
      pour(ctx, { x, y, toX: x + 4*sin(time*6.4+delay*48)+1.45*sin(time*17), toY: end, radius:(8.65+.69*sin(time*6)+.55*sin(time*4.3)) * (1-.57*range(age,streamEnd-.57,streamEnd)),
        type, age: age - .31, duration: streamEnd - .31, transit: .208 });
      const drop = (age - streamEnd - .19) / .28;
      if (drop > 0 && drop < 1) {
        ellipse(ctx, x, y + drop * drop * (end - y), 4.8, 8.8, '#b55707');
        ellipse(ctx, x - 1, y + drop * drop * (end - y) - 4, 1.6, 2.7, '#ffca64');
      }
      ctx.restore();
    }
  }

  function crema(ctx, time, length, sway) {
    const settle = 1 - range(time, 1.38, length+.25);
    steam(ctx, 625+sway*65, 538, 1.5, time, .42+settle*.54);
    ctx.save();
    ctx.globalAlpha = .86 * settle;
    for (let i = 0; i < 250; i++) {
      const [a,b,c,d] = particles[i];
      const radius = 22 + 174 * sqrt(b);
      const angle = a*tau + (1-exp(-.85*time))*(3.71-3.1*b)+sway*.74*(1-b);
      bubble(ctx, 634 + cos(angle) * radius, 551 + sin(angle) * radius, .6 + d ** 3 * (2.2 + 3 * c));
    }
    ctx.restore();
    ripple(ctx,642+sway*42,553,158,.96,time*.21,.46*settle);
  }


  // 用持续的冲击位置推动浮沫。不同粒子沿非等速弧线散开，碰到杯沿后留在边缘。
  function bloom(ctx, x, y, level, width, time, strength) {
    if(strength<.002) return;
    ctx.save();
    ellipse(ctx,590,level,width,167);
    ctx.clip();
    ctx.globalAlpha=.55*strength;
    for(let i=0;i<95;i++) {
      const [a,b,c,d]=particles[i];
      const u=(a + time*(.24+.18*c))%1;
      const angle=b*tau + .85*sin(4*c+time*.84) + u*(1.18 + .93*d);
      const size=u*(93+c*232);
      ctx.beginPath();
      for(let j=0;j<24;j++) {
        const t=j/23;
        const theta=angle+t*(.25+.56*d);
        const r=size+(c-.5)*57*t+3.25*sin(theta*7+time*2);
        ctx.lineTo(x*(1-u)+590*u+cos(theta)*r,y*(1-u)+level*u+sin(theta)*r*.57);
      }
      ctx.strokeStyle=i%4===1?'#f6cd8e2d':i%3===0?'#f6933928':'#cf630f20';
      ctx.lineWidth=.84+sin(Math.PI*u)*d*12;
      ctx.lineCap='round';
      ctx.stroke();
    }
    for(let i=0;i<420;i++) {
      const [a,b,c,d]=particles[i];
      const age=(b+time*(.36+.45*c))%1;
      const r=20+(1-(1-age)**1.6)*(235+80*c);
      const theta=a*tau+time*(.31+.17*c)+age*.83;
      const px=(x-590)*(1-age)+cos(theta)*r;
      const py=(y-level)*(1-age)+sin(theta)*r*.58;
      const mag=Math.max(1,Math.hypot(px/width,py/164));
      ctx.globalAlpha=(.65+.3*b)*strength*(1-age*.68);
      bubble(ctx,590+px/mag,level+py/mag,(1.7+6*d**3)*(1-.54*age),.73);
    }
    ctx.restore();
  }

  // 一次轻碰产生有相位差的反射波，随离开冲击点的距离衰减。
  function touchWaves(ctx,drink,time,x,y) {
    if(time<0 || time>2.1) return;
    const espresso=drink==='espresso';
    const iced=drink==='latte';
    const [cx,cy,rx,ry]=espresso?[634,551,208,197]:iced?[626,280,187,35]:[589,394,283,153];
    const length=Math.max(1,Math.hypot((x-cx)/(rx*.78),(y-cy)/(ry*.72)));
    x=cx+(x-cx)/length;
    y=cy+(y-cy)/length;
    ctx.save();
    ellipse(ctx,cx,cy,rx,ry);
    ctx.clip();
    for(let i=0;i<5;i++) {
      const age=time-i*.095;
      if(age<0) continue;
      const r=Math.sqrt(age)*rx*1.52;
      ctx.globalAlpha=.74*exp(-1.72*age)*(1-i*.117);
      ctx.lineWidth=3.1/(age+1.2);
      const light=ctx.createLinearGradient(x-r,0,x+r,0);
      const tones=espresso?['#9a3809','#fff4cb','#9c3d07','#ffa235']:['#090501','#fff6d3','#ffd499','#160806'];
      ctx.strokeStyle=colors(light,tones);
      ctx.beginPath();
      for(let j=0;j<=90;j++) {
        const theta=j*tau/90;
        const radius=r+sin(theta*5+age*4)*3+sin(theta*9-age)*2;
        ctx.lineTo(x+cos(theta)*radius,y+sin(theta)*radius*(ry/rx));
      }
      ctx.stroke();
    }
    ctx.restore();
    if(iced) {
      for(let i=0;i<34;i++) {
        const [a,b,c,d]=particles[i];
        const u=clamp((time-.14*c)/(.26+.27*b));
        if(!u||u===1) continue;
        const px=626+(a-.5)*235+(b-.5)*156*u;
        const py=254-4*u*(1-u)*(40+87*c)+31*u;
        ellipse(ctx,px,py,1.3+d*2,2+d*3,'#fff1ceba');
      }
    }
  }

  function water(ctx, time, length, images, sway) {
    const stop = length - .88;
    const mix = range(time, .25, stop + .26);
    const energy = range(time, .29, .52) * (1 - range(time, stop + .19, length + .65));
    const level = 603 - mix * 211;
    // 水流绕杯口缓缓画圈，手指可随时接管落点，松开后自然回到原轨迹。
    const arc = time*1.95+.47*sin(2.2*time);
    const x = 583 + 78*sin(arc)*(.61+.27*cos(time)) + 130*sway;
    const depth = 32*cos(arc)*energy;
    ctx.save();
    // 第一层是杯子内壁，第二层的液面随注水上移，前沿始终挡住杯内物。
    const inside = new Path2D('M291 357C291 242 427 164 590 164S894 250 894 357C894 464 761 554 592 554C423 554 291 459 291 357');
    ctx.clip(inside);
    ctx.save();
    ctx.globalAlpha = 1 - range(mix, .90, 1);
    if (images.mug?.naturalWidth) ctx.drawImage(images.mug,0,0,side,side);
    ellipse(ctx, 590, level, 271 + 15 * mix, 171, colors(ctx.createRadialGradient(x,level,5,589,level,308),
      ['#783207','#2b0f03','#130904','#250f04','#b45411']));
    ctx.clip();
    ctx.drawImage(images.americano, 310, 220, 565, 330, 307, level - 172, 565, 330);
    // 被水推向四周的油脂。
    for (let i = 0; i < 460; i++) {
      const [a,b,c,d] = particles[i];
      const radius = Math.min(1, .46 + .57 * b + .38 * mix);
      const angle = tau * a + .33 * time * c;
      bubble(ctx, 590 + cos(angle) * radius * (260 + 15 * mix), level + sin(angle) * radius * 166, 1.45 + d ** 3 * 5.4, .72);
    }
    ctx.restore();
    const hit = Math.min(level+depth, 514);
    bloom(ctx,x,hit,level,265+mix*12,time,energy);
    ellipse(ctx, x, hit, 92 * energy, 41 * energy, colors(ctx.createRadialGradient(x,hit,0,x,hit,89),
      ['#0c0501','#79330095','#bf650039','#e2822400']));
    ripple(ctx,x,hit,217,.51,time*.65,energy*.81);
    ctx.globalAlpha = energy;
    for (let i = 0; i < 130; i++) {
      const [a,b,c,d] = particles[i];
      const u = (a + time * (1.13 + b)) % 1;
      const r = 16 + u * (40 + c * 123);
      const angle = b * tau + time * .73;
      bubble(ctx, x + cos(angle) * r, hit + sin(angle) * r * .56, (1 - u) * (1.2 + 8.8 * d), .84);
    }
    ctx.restore();
    steam(ctx,601+sway*62,level+15,1.53,time,(.65+mix*1.37)*(1-.64*range(time,length-.2,length+seconds.steam)));
    const stream = (.65+.38*range(time,0,.72))*(1-.52*range(time,stop-.63,stop));
    pour(ctx, { x: 369+43*sin(arc-.31)+sway*142,y:-24,toX:x,toY:hit,radius:(25+1.3*sin(6.8*time))*stream,type:'water',
      age: time - .065, duration: stop - .065, transit: .27 });
    ctx.save();
    ctx.globalAlpha = energy;
    for (let i = 0; i < 28; i++) {
      const [a,b,c] = particles[i];
      const age = (time * 3.18 + a) % 1;
      const lift = 4 * age * (1 - age);
      ellipse(ctx, x + (b - .5) * (15 + age * 115), hit - lift * (c * 38 + 6), 1 + c, 1 + c * 3, '#f7d9a5ca');
    }
    ctx.restore();
  }

  const glass = new Path2D('M431 221Q628 187 821 221L810 977C805 1041 442 1040 439 977Z');
  const cubes = [
    // 入杯时刻，碰撞时刻，落点，边长，旋转
    [.18, .69, 531, 894, 191, .13],
    [.76, 1.23, 710, 881, 207, -.29],
    [1.19, 1.70, 642, 754, 184, .41],
    [1.84, 2.32, 525, 689, 181, -.32]
  ];


  function ice(ctx, image, time, level, front, blend) {
    if (!image?.naturalWidth) return;
    cubes.forEach(([start,hit,x,y,size,rotation], i) => {
      if (time < start) return;
      const u = clamp((time - start) / (hit - start));
      const bounce = Math.max(0, time - hit);
      const floating = 1 - range(level, y - 20, y + 156);
      const offset = i < 2 ? 15 + i * 15 : -32;
      y = Math.min(y, level + 64 + offset - 55 * blend) + floating * sin(time * 6 + i) * 9;
      const jolt = cubes.slice(i+1).reduce((v,next)=>{
        const t=time-next[1];
        return t<0 ? v : v+16*exp(-t*9)*sin(t*32);
      },0);
      const cy=(y+size)*u*u-size-(87-i*9)*Math.abs(sin(bounce*(15+i*1.4)))*exp(-bounce*6)-jolt;
      const cx=x-(1-u)*(x-615)*.57+9*sin(4*time+i)*floating+jolt*(i%2?-.37:.42);
      ctx.save();
      if (front) {
        ctx.beginPath();
        ctx.rect(400, -200, 470, level + 217);
        ctx.clip();
      }
      ctx.translate(cx, cy);
      ctx.rotate(rotation + (1 - u) * (i % 2 ? -1.1 : 1.1) + sin(bounce*17)*exp(-bounce*6)*.49 + .12 * floating * sin(time * 4));
      if (i % 2) ctx.scale(-1,1);
      ctx.globalAlpha = (front ? .86 : .73) * (1 - range(blend, .16, .72));
      ctx.drawImage(image, -size / 2, -size / 2, size, size);
      ctx.restore();
    });
  }

  function milk(ctx, level, amount, time, churn) {
    const width = 183 + 13 * amount;
    const x = 627;
    ctx.save();
    ctx.clip(glass);
    ctx.globalAlpha = range(amount, 0, .044);
    const body = colors(ctx.createLinearGradient(425,0,823,0),
      ['#ab8663','#d4b18c','#e0c19e','#ecd2b3','#f8e3c8','#fff7e6','#e6c9a9']);
    ctx.fillStyle = body;
    ctx.fillRect(423,level,415,1038-level);
    ellipse(ctx, x, level, width, 28, colors(ctx.createLinearGradient(x,level - 29,x,level + 28),
      ['#dfc6ae','#fff8e7','#fff6e5','#efdbc4']));
    ctx.save();
    ctx.clip();
    ripple(ctx, 600, level, 145, .2, time * .65, .53 * churn);
    ctx.restore();
    for (let i = 0; i < 95; i++) {
      const [a,b,c] = particles[i];
      const px = x + (a - .5) * 345;
      const py = level + 26 * sqrt(1 - ((px - x) / width) ** 2) - b * 8;
      const size = 1.1 + c * 2.8;
      ellipse(ctx, px, py, size, size * .75, '#c997715a');
      ellipse(ctx, px, py - .86, size * .8, size * .59, '#fff6e9');
    }
    const glint = colors(ctx.createLinearGradient(430,0,817,0),
      ['#fff6e597','#fff6e600','#fff6e600','#fff6e600','#fff6e600','#fff6e630','#fffcf94d']);
    ctx.fillStyle = glint;
    ctx.fillRect(426,level,405,1030-level);
    ctx.restore();
  }

  // 用按深度推进的透明度遮罩展示真实的咖啡纹理。乳白层之上的涡流先展开，
  // 随后多股咖啡向下扩散。杯子、桌面和照片本身始终静止。
  function infusion(ctx, layer, image, level, amount, time) {
    if (!image?.naturalWidth || amount <= 0) return;
    const g = layer.getContext('2d');
    g.save();
    g.clearRect(0,0,layer.width,layer.height);
    g.translate(-402,-186);
    g.drawImage(image,0,0,side,side);
    g.globalCompositeOperation = 'destination-in';
    const mask = new Path2D();
    const top = Math.max(190, level - 23 - 76 * range(amount,.09,.54));
    mask.moveTo(402,top);
    for (let i = 0; i <= 420; i += 5) {
      const x = i + 402;
      const z = (x - 620) / 217;
      const depth = amount * 932;
      const fingers = (62 * sin(16 * z + time * 2) + 38 * sin(28 * z + time * 4) + 78 * cos(7 * z)) * sin(amount * Math.PI);
      mask.lineTo(x, top + 40 + depth * (1 - z * z * .37) + fingers);
    }
    mask.lineTo(833,top);
    mask.closePath();
    g.filter = 'blur(17px)';
    g.fillStyle = '#000';
    g.fill(mask);
    g.restore();
    ctx.save();
    ctx.clip(glass);
    ctx.globalAlpha = range(amount, .01, .24);
    ctx.drawImage(layer,402,186);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = range(amount,.54,.94);
    ctx.drawImage(image,0,0,side,side);
    ctx.restore();
  }

  function icedLatte(ctx, images, layer, scene, time, length, sway) {
    const icing = scene === 'ice';
    const pouring = scene === 'milk';
    const shot = scene === 'blend';
    const milkAmount = icing ? 0 : pouring ? range(time, .12, length - .36) : 1;
    const amount = shot ? range(time, .13, length - .32) : 0;
    const clock=time+(icing ? 0 : seconds.ice+(pouring ? 0 : seconds.milk));
    const pulse = sin(clock * 12);
    const level = 978 - 518 * milkAmount - 158 * range(amount,0,.68) + pulse * 4 * sin(milkAmount * Math.PI);
    ice(ctx, images.cube, clock, level, false, amount);
    if (milkAmount > 0) {
      milk(ctx, level, milkAmount, clock, pouring ? 1 : 0);
      if (images.milk?.naturalWidth) {
        ctx.save();
        ctx.clip(glass);
        ctx.beginPath();
        ctx.rect(415,level + 22,430,860);
        ctx.clip();
        ctx.globalAlpha = range(milkAmount,.02,.35) * (1 - range(amount,.35,.91));
        ctx.drawImage(images.milk,0,0,side,side);
        ctx.restore();
      }
      ice(ctx, images.cube, clock, level, true, amount);
      if (images.milk?.naturalWidth) {
        ctx.save();
        ctx.globalAlpha = range(milkAmount,.81,1) * (1 - range(amount,.015,.25));
        ctx.drawImage(images.milk,0,0,side,side);
        ctx.restore();
      }
      infusion(ctx, layer, images.latte, level, amount, time);
    }
    if (pouring || shot) {
      const flow = range(time,.06,.27) * (1 - range(time,length - .75,length - .52));
      const x=(pouring ? 605 : 630)+18*sin(time*2.46)+9*sin(time*3.8)+sway*92;
      const y = level - 10 * flow;
      pour(ctx, { x: (pouring ? 433 : 746)+98*sway+19*sin(2.91*time), y: -13, toX: x, toY: y,
        radius: (pouring ? 29 : 20) * (.46 + flow * .54), type: pouring ? 'milk' : 'shot',
        age: time, duration: length - (pouring ? .55 : .82), transit: .22 });
      ctx.save();
      ctx.globalAlpha = flow;
      for (let i = 0; i < 37; i++) {
        const [a,b,c] = particles[i];
        const u = (a + time * 3) % 1;
        const height = 4 * u * (1 - u) * (6 + 26 * c);
        ellipse(ctx, x + (b - .5) * (31 + u * 128), y - height, 1.3 + c, 1 + 2 * c, pouring ? '#fff4df' : '#bd611e');
      }
      ctx.restore();
    }
    // 正面玻璃边缘在冰块和液柱前方。
    ctx.save();
    ctx.clip(new Path2D('M423 220C425 252 821 251 831 220L831 226C823 257 425 258 423 226Z'));
    ctx.globalAlpha = .78;
    ctx.drawImage(images.glass,0,0);
    ctx.restore();
  }


  const shots = {
    grind: 'hero', extract: 'group', settle: 'espresso', water: 'americano', steam: 'americano',
    ice: 'glass', milk: 'glass', blend: 'glass'
  };
  const labels = {
    hero: '银色 P80 与绿色 KD-310GB', group: '两道浓缩从惠家 KD-310GB 流入白瓷杯',
    espresso: '小白瓷杯里带着金色油脂的意式浓缩', americano: '白色马克杯里的热美式',
    glass: '木台上的透明玻璃杯', latte: '玻璃杯里咖啡和牛奶交融的冰拿铁'
  };

  bar.createScene = function () {
    const canvas = document.querySelector('#scene');
    const frame = canvas.parentElement;
    const ctx = canvas.getContext('2d');
    const images = { hero: document.querySelector('#grinder') };
    const layer = document.createElement('canvas');
    layer.width = 445;
    layer.height = 862;
    const previous = document.createElement('canvas');
    let current = 'hero';
    let wanted = 'hero';
    let fading=false;
    let sway=0,aim=0,lastTime=0;
    let touch;
    let idleFrame;
    // 让液体跟手但不瞬移。用经过的秒数更新，低帧率下阻尼不变。
    function steer(time) {
      const dt=Math.min(.08,Math.max(0,time-lastTime));
      sway+=(aim-sway)*(1-exp(-dt*(aim ? 10 : 3.6)));
      lastTime=time;
      return sway;
    }

    function unavailable(name) {
      if (wanted !== name) return;
      const message = labels[name] + '\n画面暂时无法载入';
      frame.dataset.unavailable = message;
      frame.setAttribute('aria-label', message);
    }

    images.hero.addEventListener('error',() => unavailable('hero'));
    if (images.hero.complete && !images.hero.naturalWidth) unavailable('hero');

    function load(name) {
      if (images[name]) return;
      const image = new Image();
      images[name] = image;
      image.decoding = 'async';
      image.onload = () => {
        if (wanted === name && current !== name) draw(name);
      };
      image.onerror = () => unavailable(name);
      image.src = 'assets/coffee-bar/' + name + '.webp';
    }

    function draw(name, fade = 1) {
      wanted = name;
      const image = images[name];
      if (!image?.naturalWidth) {
        if (image?.complete) unavailable(name);
        return false;
      }
      if (frame.hasAttribute('data-unavailable')) delete frame.dataset.unavailable;
      if (current !== name) {
        fading = fade < 1 && images[current].naturalWidth > 0;
        if (fading) {
          previous.width = previous.height = side;
          previous.getContext('2d').drawImage(current === 'hero' ? images.hero : canvas,0,0,side,side);
        }
        current = name;
        frame.setAttribute('aria-label', labels[name]);
      }
      ctx.drawImage(image,0,0,side,side);
      return true;
    }

    function composite(fade) {
      if (fading && fade < 1) {
        ctx.globalAlpha = 1 - fade;
        ctx.drawImage(previous, 0, 0);
        ctx.globalAlpha = 1;
      } else {
        fading = false;
      }
    }

    function alive(drink,now,origin) {
      const time=(now-origin)/1000;
      if (!draw(drink)) return;
      if (drink!=='latte') {
        const strength=1-range(time,2,11);
        if(drink==='espresso') steam(ctx,628,534,1.3,time+seconds.settle,strength*.54);
        else steam(ctx,598,408,1.58,time+seconds.water+seconds.steam,strength*.78);
      }
      if(touch) touchWaves(ctx,drink,(now-touch.at)/1000,touch.x,touch.y);
      if(time<(drink==='latte'?2.2:11)) {
        idleFrame=requestAnimationFrame(t=>alive(drink,t,origin));
      }
    }
    return {
      aim(x) { aim=Math.max(-1,Math.min(1,x)); },
      tap(x,y) { touch={x,y,at:performance.now()}; },
      animate(drink) {
        cancelAnimationFrame(idleFrame);
        const time=performance.now();
        alive(drink,time,time);
      },
      load(drink) {
        ['group', drink].forEach(load);
        if (drink === 'latte') ['glass','cube','milk'].forEach(load);
        if (drink === 'americano') load('mug');
      },
      render(key, time, length, rpm, reduced) {
        const shot = shots[key];
        const t=reduced ? length*.81 : time;
        const fade=reduced ? 1 : range(time,0,key==='ice' ? .66 : 1.14);
        const movement=steer(t);
        if (!draw(shot,fade)) return;
        // 先画当前杯子的完整一帧，再叠上一场的尾帧，避免液柱出现在上一只杯子上。
        switch (key) {
          case 'grind': powder(ctx,t,length,rpm); break;
          case 'extract': extraction(ctx,Math.max(0,t-.71),length-.71); break;
          case 'settle': crema(ctx,t,length,movement); break;
          case 'water': water(ctx,Math.max(0,t-.78),length-.78,images,movement); break;
          case 'steam': water(ctx,t+seconds.water-.78,seconds.water-.78,images,movement); break;
          case 'ice': case 'milk': case 'blend':
            icedLatte(ctx,images,layer,key,t,length,movement);
            break;
        }
        if (touch && ['settle','steam'].includes(key)) {
          touchWaves(ctx,shot,(performance.now()-touch.at)/1000,touch.x,touch.y);
        }
        composite(fade);
      },
      finish(drink) { draw(drink); },
      reset() {
        cancelAnimationFrame(idleFrame);
        touch=null;
        aim=sway=lastTime=0;
        fading=false;
        current = wanted = 'hero';
        frame.setAttribute('aria-label', labels.hero);
        delete frame.dataset.unavailable;
        if (images.hero.complete && !images.hero.naturalWidth) unavailable('hero');
        ctx.clearRect(0,0,side,side);
        previous.width = 0;
      }
    };
  };
})();
