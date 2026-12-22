/* 实录的研磨、萃取、注水与冰块声按动作载入。开关、纸张和其余声响由 Web Audio 合成。 */
(() => {
  const bar = window.CoffeeBar ||= {};
  const Audio = window.AudioContext || window.webkitAudioContext;
  const rate = 24000;
  const tau = Math.PI * 2;
  const { sin, cos, exp, min, max, random } = Math;
  const between = (lo, hi) => lo + (hi - lo) * random();

  function synth(key, length, rpm) {
    const out = new Float32Array(Math.ceil(rate * length));
    function voice(at, seconds, sample) {
      const first = Math.floor(rate * at);
      const end = min(out.length, first + Math.ceil(seconds * rate));
      for (let i = max(0,first); i < end; i++) {
        const t = (i - first) / rate;
        out[i] += sample(t, t / seconds);
      }
    }

    // 衰减共振，频率沿指数曲线滑向末值。
    function ring(at, hz, decay, level, end = hz) {
      const span = decay * 5;
      const slide = (hz - end) * decay;
      voice(at,span,t => {
        const k = exp(-t / decay);
        return level * min(1,t * 840) * k * sin(tau * (t * end + slide * (1 - k)));
      });
    }

    // 一个二阶带通，刻画水声、泵声和摩擦声的不同质感。
    function noise(at, span, hz, q, level, shape) {
      const w = tau * hz / rate;
      const a = sin(w) / (2 * q);
      const b = a / (1 + a);
      const p = 2 * cos(w) / (1 + a);
      const r = (1 - a) / (1 + a);
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      voice(at,span,(t,u) => {
        const x = 2 * random() - 1;
        const y = b * (x - x2) + p * y1 - r * y2;
        x2 = x1;
        x1 = x;
        y2 = y1;
        y1 = y;
        return y * level * min(1,t * 490,(span - t) * 360) * (shape ? shape(t,u) : 1);
      });
    }

    function switchClick(at, f, amp) {
      ring(at, f, .022, .23 * amp, f * .76);
      ring(at, f * 3.3, .011, .082 * amp);
      noise(at,.048,1450,1.35,.56 * amp,(_,u) => (1 - u) ** 6);
      noise(at + .013,.024,4160,1.8,.18 * amp,(_,u) => (1 - u) ** 3);
    }

    function clink(at, base, volume) {
      noise(at,.03,3100,1.1,volume * .38,(_,u) => (1 - u) ** 4);
      [1,1.61,2.46,3.53,4.22].forEach((ratio,i) => {
        ring(at,base * ratio,.123 / (1 + .54 * i),.104 * volume / (1 + .31 * i));
      });
    }

    function motor() {
      const hz = rpm / 60;
      const drive = t => min(1,t * 8,max(0,(length - t - .09) * 3.2));
      let phase = 0;
      voice(0,length,t => {
        const gain = drive(t);
        const rough = .97 + .02 * sin(43 * t) + .01 * sin(81 * t);
        phase += tau * hz * (.38 + gain * .62) * rough / rate;
        return gain * (.062 * sin(phase * 8) + .035 * sin(phase * 16) +
          .018 * sin(phase * 38) + .008 * sin(phase * 83)) * (1 + .26 * sin(phase));
      });
      const rasp = t => drive(t) * (.74 + .1 * sin(37 * t) + .07 * sin(91 * t) + .14 * sin(hz * tau * t));
      noise(0,length,300 + rpm * .32,1.2,.54,rasp);
      noise(.14,length - .35,2100 + rpm * .7,1.05,.25,rasp);
      for (let t = .13; t < length - .33; t += between(.006,.043)) {
        const hit = between(.14,.7) * min(1, (length - t) * .89);
        noise(t,.033,between(860,4600),2.25,hit,(_,u) => (1 - u) ** 3);
        ring(t,between(180,550),.008,.14 * hit);
      }
    }

    function pump() {
      switchClick(.016,268,.62);
      const span = length - .59;
      voice(.04,span,(t,u) => {
        const phase = tau * 50 * t + .13 * sin(32 * t);
        return (.071 * sin(phase * 2) + .035 * sin(phase * 3) + .023 * sin(phase * 6)) * min(1,u * 12,(1 - u) * 21);
      });
      noise(.04,span,406,1.58,.32,t => .52 + .42 * sin(tau * 50 * t));
      noise(.29,span - .26,2863,1.1,.082);
      switchClick(span,213,.52);
      for (const t of [.52,.625,length - .25,length - .103]) {
        ring(t,540,.031,.129,1360);
        noise(t,.05,1570,1.4,.18);
      }
    }

    function pouring(start, stop, intensity, frequency) {
      const span = stop - start;
      const envelope = (t,u) => min(1,u * 9,(1 - u) * 6) * (.86 + .09 * sin(34 * t) + .03 * sin(91 * t));
      noise(start,span,1350,1.55,.28 * intensity,envelope);
      noise(start,span,5370,1.02,.12 * intensity,envelope);
      noise(start,span,374,.88,.32 * intensity,envelope);
      for (let t = start; t < stop; t += between(.003,.021)) {
        const f = frequency * (.77 + (t - start) * .74 / span) * between(.62,1.9);
        const amp = between(.016,.093) * intensity * envelope(t - start,(t - start) / span);
        ring(t,f,between(.009,.035),amp,f * between(1.08,1.88));
        if (random() < .18) ring(t,f * 2.8,.008,amp * .41);
      }
    }

    switch (key) {
      case 'key': switchClick(.002,376,.87); switchClick(.065,242,.55); break;
      case 'power': switchClick(.002,157,1.2); switchClick(.081,253,.83); break;
      case 'tap': clink(.008,940 + random()*130,.6); break;
      case 'tick': switchClick(0,1020,.32); break;
      case 'grind': motor(); break;
      case 'extract': pump(); pouring(.51,length - .48,.55,697); break;
      case 'settle':
        clink(.56,1236,.54);
        clink(.607,1040,.36);
        noise(.49,.17,315,1.05,.24);
        break;
      case 'water':
        pouring(.28,length - .28,1.03,549);
        ring(length - .3,821,.043,.094,1365);
        break;
      case 'steam':
        noise(0,length,3860,.77,.031,(_,u) => 1 - u);
        clink(.46,823,.46);
        break;
      case 'milk':
        pouring(.2,length - .35,.82,315);
        break;
      case 'blend':
        pouring(.21,length - .64,.63,690);
        ring(length - .59,990,.04,.076,1450);
        break;
      case 'print':
        noise(0,length * .85,1690,1.33,.24);
        for (let t = 0; t < length * .84; t += .032) {
          noise(t,.017,2600,1.3,.23);
          ring(t,457,.016,.072);
          ring(t,149,.013,.081);
        }
        break;
      case 'stamp':
        switchClick(0,116,1.3);
        noise(0,.18,547,.64,.49,(_,u) => (1 - u) ** 4);
        ring(.03,84,.055,.162);
        break;
    }
    // 短的室内早期反射。留出按键和制作声音叠放的余量。
    for (let i = 0; i < out.length; i++) {
      out[i] += (out[i - 306] || 0) * .12 + (out[i - 683] || 0) * .089 + (out[i - 1629] || 0) * .063;
      out[i] = Math.tanh(out[i] * 1.54) * .81 * min(1,(out.length - i) / 138);
    }
    return out;
  }

  bar.createSound = function () {
    let context;
    let channel;
    let active;
    let cached;
    const recordings = new Map();
    const recorded = new Set(['grind','extract','ice','water']);
    function sample(name) {
      if (!recordings.has(name)) {
        const task = fetch('assets/coffee-bar/' + name + '.mp3')
          .then(response => {
            if (!response.ok) throw Error();
            return response.arrayBuffer();
          })
          .then(bytes => context.decodeAudioData(bytes))
          .catch(() => { recordings.delete(name); return null; });
        recordings.set(name,task);
      }
      return recordings.get(name);
    }
    function prepare(drink) {
      if (!context || muted) return;
      sample('grind');
      sample('extract');
      if (drink === 'latte') sample('ice');
      if (drink === 'americano') sample('water');
    }
    let muted = false;
    try { muted = localStorage.getItem('kevin.coffee.muted') === '1'; } catch { /* 本页有效 */ }

    // 只在访客主动操作后创建/唤醒 AudioContext。
    function unlock() {
      if (!Audio || muted) return;
      try {
        if (!context) {
          context = new Audio({ latencyHint: 'interactive' });
          channel = context.createGain();
          channel.connect(context.destination);
        }
        if (context.state === 'suspended' || context.state === 'interrupted') context.resume().catch(() => {});
      } catch { muted = true; }
    }

    function stop() {
      if (!active) return;
      const now = context.currentTime;
      if (active.node) {
        active.gain.gain.setTargetAtTime(0,now,.006);
        active.node.stop(now+.04);
      }
      active = null;
    }

    async function play(key,seconds = .32,rpm = 900,offset = 0) {
      if (muted || !context || offset>=seconds) return;
      const effect = ['key','tick','power','stamp','tap','iceTap'].includes(key);
      const id = [key,seconds,rpm].join('/');
      const current = {};
      if (!effect) {
        stop();
        active = current;
      }
      let buffer, speed=1, gainValue=1;
      if (recorded.has(key) || key==='iceTap') {
        const start = context.currentTime;
        const tap = key==='iceTap';
        buffer = await sample(tap?'ice':key);
        // 加载完成时可能早已暂停、跳步或静音。迟到的采样只播放还未过去的部分。
        if (muted || (!effect && current!==active)) return;
        offset += context.currentTime-start;
        if (offset>=seconds || (!buffer && (tap||key==='ice'))) return;
        if (tap) {
          offset += 1.18;
          gainValue = .52;
        } else {
          speed = key==='grind' ? 4.15/seconds : 1;
          gainValue = {grind:.75,extract:.98,water:1.16,ice:.95}[key];
        }
      }
      if (!buffer) {
        if (!effect && cached?.id===id) {
          buffer=cached.buffer;
        } else {
          const data=synth(key,seconds,rpm);
          buffer=context.createBuffer(1,data.length,rate);
          buffer.copyToChannel(data,0);
          if (!effect) cached={id,buffer};
        }
      }
      const node=context.createBufferSource();
      node.buffer=buffer;
      node.playbackRate.value=speed;
      const gain=context.createGain();
      gain.gain.value=gainValue;
      node.connect(gain).connect(channel);
      Object.assign(current,{node,gain});
      node.onended=()=>{
        if (active===current) active=null;
        gain.disconnect();
        node.disconnect();
      };
      if (key==='iceTap') {
        gain.gain.setTargetAtTime(0,context.currentTime+.24,.051);
        node.start(0,offset,.44);
      } else {
        node.start(0,Math.max(0,offset*speed));
      }
    }
    return {
      supported: Boolean(Audio),
      get muted() { return muted; },
      unlock, prepare, play, stop,
      toggle() {
        muted = !muted;
        if (muted) stop();
        else unlock();
        if (channel) channel.gain.setTargetAtTime(muted ? 0 : 1,context.currentTime,.006);
        try { localStorage.setItem('kevin.coffee.muted',muted ? '1' : '0'); } catch { /* 私密窗口 */ }
      }
    };
  };
})();
