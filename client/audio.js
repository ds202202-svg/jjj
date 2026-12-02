// 사운드 (음원 파일 없이 Web Audio로 합성). 클래식 스크립트: window.GameAudio
// 거리 효과: 멀수록 작게(패너 거리 감쇠), 둔탁하게(저역 통과), 늦게(음속 343m/s), 울림 많게(잔향). 방향은 좌우 패닝.
(function (root) {
'use strict';
const SPEED_OF_SOUND = 343;
let ctx = null, master, comp, reverb, revIn, muffle, noiseBuf, analyser, vol = 0.8, muted = false;

function init() {
  if (ctx) return true;
  const C = root.AudioContext || root.webkitAudioContext;
  if (!C) return false;
  ctx = new C();
  comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
  master = ctx.createGain(); master.gain.value = muted ? 0 : vol;
  muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 20000;   // 킬캠 때 먹먹하게
  analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
  master.connect(muffle); muffle.connect(comp); comp.connect(ctx.destination); comp.connect(analyser);
  // 잔향: 지수 감쇠 잡음으로 만든 2.5초 임펄스 응답
  const len = ctx.sampleRate * 2.5, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  reverb = ctx.createConvolver(); reverb.buffer = ir;
  revIn = ctx.createGain(); revIn.gain.value = 0.5; revIn.connect(reverb); reverb.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  startWind();
  return true;
}
const now = () => ctx.currentTime;
let lis = { x: 0, y: 0, z: 0 };

// 3D 위치의 소리 출력: 패너(방향·거리) + 거리 저역 통과 + 잔향 보내기. 반환: { input, t0(도착 시각), d(거리) }
function voice(pos, opts = {}) {
  const d = pos ? Math.hypot(pos.x - lis.x, pos.y - lis.y, pos.z - lis.z) : 0;
  if (d > (opts.max || 1500)) return null;
  const input = ctx.createGain();
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(500, 18000 * Math.exp(-d / (opts.bright || 350)));
  input.connect(lp);
  let out = lp;
  if (pos) {
    const p = ctx.createPanner();
    p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = opts.ref || 12; p.rolloffFactor = opts.roll || 1.1; p.maxDistance = 5000;
    p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
    lp.connect(p); out = p;
  }
  out.connect(master);
  const send = ctx.createGain(); send.gain.value = Math.min(0.9, 0.15 + d / 600) * (opts.wet ?? 1); out.connect(send); send.connect(revIn);
  const delay = opts.noDelay ? 0 : Math.min(2, d / SPEED_OF_SOUND);
  return { input, t0: now() + 0.01 + delay, d };
}
// 잡음 한 덩어리 (필터·포락선)
function noise(v, { t = 0, dur = 0.5, gain = 1, type = 'lowpass', freq = 1000, q = 0.7, attack = 0.003, sweep } = {}) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(), t0 = v.t0 + t;
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(v.input);
  s.start(t0, Math.random() * 1.5); s.stop(t0 + dur + 0.05);
}
// 음 하나 (주파수 하강 가능)
function tone(v, { t = 0, dur = 0.4, gain = 0.5, freq = 100, to, type = 'sine', attack = 0.002 } = {}) {
  const o = ctx.createOscillator(); o.type = type; const g = ctx.createGain(), t0 = v.t0 + t;
  o.frequency.setValueAtTime(freq, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(v.input); o.start(t0); o.stop(t0 + dur + 0.05);
}
// 금속 울림: 비조화 배음 여러 개
function clang(v, base, dur, gain) {
  for (const [r, a] of [[1, 1], [1.59, 0.7], [2.14, 0.55], [2.83, 0.4], [3.9, 0.25]]) tone(v, { freq: base * r * (0.97 + Math.random() * 0.06), dur: dur * (1.1 - r * 0.12), gain: gain * a / 2.9, type: 'sine' });
}

const S = {
  // 포 발사: 날카로운 폭음 + 저음 충격 + 긴 꼬리 (구경이 클수록 낮고 큼)
  cannon(pos, cal = 76, mine = false) {
    const v = voice(pos, { ref: 25, roll: 0.9, bright: 500 }); if (!v) return;
    const k = cal / 76;
    noise(v, { dur: 0.09, gain: 1.4, type: 'highpass', freq: 1800 });
    noise(v, { dur: 0.9 * k, gain: 1.3 * k, type: 'lowpass', freq: 1400, sweep: 220 });
    tone(v, { dur: 0.6, gain: 1.1 * k, freq: 70 / k, to: 28 });
    noise(v, { t: 0.05, dur: 1.8, gain: 0.25, type: 'lowpass', freq: 400, attack: 0.05 });
    if (mine) { tone(v, { t: 0.35, dur: 0.12, gain: 0.25, freq: 220, to: 120, type: 'square' }); noise(v, { t: 0.36, dur: 0.15, gain: 0.3, type: 'bandpass', freq: 900, q: 3 }); } // 탄피 떨어지는 소리
  },
  explosion(pos, scale = 1) {
    const v = voice(pos, { ref: 30, roll: 0.85, bright: 600 }); if (!v) return;
    noise(v, { dur: 0.15, gain: 1.4 * scale, type: 'highpass', freq: 900 });
    noise(v, { dur: 2.2 * scale, gain: 1.4 * scale, type: 'lowpass', freq: 900, sweep: 120, attack: 0.01 });
    tone(v, { dur: 1.2, gain: 1.2 * scale, freq: 55, to: 22 });
    for (let i = 0; i < 4; i++) noise(v, { t: 0.2 + Math.random() * 1.2, dur: 0.25, gain: 0.25 * scale, type: 'bandpass', freq: 600 + Math.random() * 1500, q: 2 }); // 파편 떨어지는 소리
  },
  // 전차가 맞는 소리: 관통 = 쾅+금속 찢김, 막힘 = 둔한 금속음, 도탄 = 쨍+휘잉
  hit(pos, kind, cal = 76) {
    const v = voice(pos, { ref: 18, bright: 400 }); if (!v) return;
    const k = cal / 76;
    if (kind === 'ricochet') {
      clang(v, 900 + Math.random() * 300, 0.5, 0.7);
      tone(v, { t: 0.02, dur: 0.6, gain: 0.35, freq: 2600 + Math.random() * 800, to: 600, type: 'sine' });
    } else if (kind === 'blocked') {
      clang(v, 420 / k + Math.random() * 60, 0.45, 0.9);
      noise(v, { dur: 0.2, gain: 0.7, type: 'bandpass', freq: 1200, q: 1.5 });
      tone(v, { dur: 0.3, gain: 0.6, freq: 90, to: 45 });
    } else {
      noise(v, { dur: 0.12, gain: 1.2, type: 'highpass', freq: 1500 });
      clang(v, 260 + Math.random() * 80, 0.9, 1.0);
      noise(v, { dur: 0.6, gain: 0.8, type: 'bandpass', freq: 700, q: 0.8, sweep: 200 });
      tone(v, { dur: 0.5, gain: 0.9, freq: 80, to: 35 });
    }
  },
  ground(pos, he) {
    const v = voice(pos, { ref: 15, bright: 300 }); if (!v) return;
    noise(v, { dur: he ? 1.2 : 0.4, gain: he ? 1.2 : 0.6, type: 'lowpass', freq: he ? 700 : 500, sweep: 120 });
    tone(v, { dur: 0.4, gain: he ? 0.9 : 0.4, freq: 60, to: 30 });
    if (he) noise(v, { dur: 0.08, gain: 1.0, type: 'highpass', freq: 1200 });
  },
  // 기관총 한 발: 짧은 탕 (종류에 따라 음색이 조금 다름)
  mg(pos, type) {
    const v = voice(pos, { ref: 10, roll: 1.3, bright: 300, wet: 0.5, max: 600 }); if (!v) return;
    const heavy = type === 'm2';
    noise(v, { dur: heavy ? 0.09 : 0.05, gain: heavy ? 1.2 : 0.85, type: 'bandpass', freq: heavy ? 900 : 1600, q: 0.9 });
    tone(v, { dur: 0.05, gain: heavy ? 0.6 : 0.3, freq: heavy ? 120 : 180, to: 60 });
  },
  bulletHit(pos, metal) {
    const v = voice(pos, { ref: 6, roll: 1.4, max: 250, wet: 0.3 }); if (!v) return;
    if (metal) tone(v, { dur: 0.08, gain: 0.25, freq: 1800 + Math.random() * 900, type: 'triangle' });
    else noise(v, { dur: 0.05, gain: 0.2, type: 'bandpass', freq: 800, q: 2 });
  },
  crash(pos) {   // 나무·울타리 쓰러짐
    const v = voice(pos, { ref: 10, max: 400 }); if (!v) return;
    for (let i = 0; i < 5; i++) noise(v, { t: i * 0.05 + Math.random() * 0.04, dur: 0.15, gain: 0.35, type: 'bandpass', freq: 500 + Math.random() * 900, q: 2 });
    noise(v, { t: 0.3, dur: 0.6, gain: 0.5, type: 'lowpass', freq: 300 });
  },
  reload() {     // 내 전차 장전 완료: 포미 닫히는 철컥
    const v = voice(null, { wet: 0.2, noDelay: true });
    noise(v, { dur: 0.06, gain: 0.35, type: 'bandpass', freq: 2200, q: 4 });
    clang(v, 520, 0.18, 0.35);
    tone(v, { t: 0.05, dur: 0.12, gain: 0.3, freq: 110, to: 70 });
  },
  click() {
    const v = voice(null, { wet: 0, noDelay: true });
    noise(v, { dur: 0.03, gain: 0.25, type: 'bandpass', freq: 3000, q: 5 }); tone(v, { dur: 0.05, gain: 0.12, freq: 900, to: 500 });
  },
};

// ── 엔진·궤도 연속음 (전차마다 하나, 가까운 전차만) ──
const engines = new Map();
function makeEngine(heavy) {
  const out = ctx.createGain(); out.gain.value = 0;
  const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 8; p.rolloffFactor = 1.2;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2000;
  out.connect(lp); lp.connect(p); p.connect(master);
  const send = ctx.createGain(); send.gain.value = 0.15; p.connect(send); send.connect(revIn);
  // 엔진: 낮은 톱니파 2개 + 거친 잡음
  const o1 = ctx.createOscillator(); o1.type = 'sawtooth';
  const o2 = ctx.createOscillator(); o2.type = 'square';
  const og = ctx.createGain(); og.gain.value = 0.18; const o2g = ctx.createGain(); o2g.gain.value = 0.08;
  const ef = ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 380; ef.Q.value = 2;
  o1.connect(og); o2.connect(o2g); og.connect(ef); o2g.connect(ef); ef.connect(out);
  const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
  const nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 250; const ng = ctx.createGain(); ng.gain.value = 0.25;
  n.connect(nf); nf.connect(ng); ng.connect(out);
  // 궤도 덜컹거림: 잡음을 사각파로 빠르게 여닫음 (속도에 비례)
  const tn = ctx.createBufferSource(); tn.buffer = noiseBuf; tn.loop = true;
  const tf = ctx.createBiquadFilter(); tf.type = 'bandpass'; tf.frequency.value = 1700; tf.Q.value = 1.2;
  const tg = ctx.createGain(); tg.gain.value = 0;
  const am = ctx.createGain(); am.gain.value = 0;
  const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 5; const lfoG = ctx.createGain(); lfoG.gain.value = 0.5;
  lfo.connect(lfoG); lfoG.connect(am.gain);
  tn.connect(tf); tf.connect(am); am.connect(tg); tg.connect(out);
  const base = heavy ? 26 : 34;
  for (const s of [o1, o2, n, tn, lfo]) s.start(now(), s === n || s === tn ? Math.random() : 0);
  return { out, p, lp, o1, o2, ef, tg, lfo, base, nodes: [o1, o2, n, tn, lfo] };
}
function updateEngines(tanks, myId, dt) {
  if (!ctx) return;
  const seen = new Set();
  for (const t of tanks) {
    const d = Math.hypot(t.x - lis.x, t.z - lis.z);
    if (!t.alive || d > 260) continue;
    seen.add(t.id);
    let e = engines.get(t.id);
    if (!e) { e = makeEngine(t.d.mass > 40); engines.set(t.id, e); }
    const sp = Math.min(1, Math.abs(t.v) / (t.d.speed / 3.6)), thr = Math.abs(t.input.throttle || 0), T = now() + 0.05;
    const rpm = e.base * (1 + sp * 0.9 + thr * 0.25) * (t.mod && t.mod.engine ? 0.8 : 1);
    e.o1.frequency.setTargetAtTime(rpm, T, 0.15); e.o2.frequency.setTargetAtTime(rpm * 1.5, T, 0.15);
    e.ef.frequency.setTargetAtTime(260 + sp * 500 + thr * 200, T, 0.2);
    e.tg.gain.setTargetAtTime(sp * 0.35, T, 0.15); e.lfo.frequency.setTargetAtTime(2 + Math.abs(t.v) * 1.6, T, 0.15);
    e.out.gain.setTargetAtTime((t.id === myId ? 0.55 : 0.8) * (0.55 + sp * 0.45), T, 0.2);
    e.lp.frequency.setTargetAtTime(Math.max(400, 9000 * Math.exp(-d / 200)), T, 0.2);
    e.p.positionX.setTargetAtTime(t.x, T, 0.05); e.p.positionY.setTargetAtTime(t.y + 1.5, T, 0.05); e.p.positionZ.setTargetAtTime(t.z, T, 0.05);
  }
  for (const [id, e] of engines) if (!seen.has(id)) stopEngine(id, e);
}
function stopEngine(id, e) {
  const T = now(); e.out.gain.setTargetAtTime(0, T, 0.1);
  for (const n of e.nodes) n.stop(T + 0.5);
  engines.delete(id);
}

// 바람 (배경음)
let wind = null;
function startWind() {
  const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 400; f.Q.value = 0.5;
  const g = ctx.createGain(); g.gain.value = 0;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 0.03;
  lfo.connect(lg); lg.connect(g.gain);
  n.connect(f); f.connect(g); g.connect(master); n.start(); lfo.start();
  wind = g;
}

root.GameAudio = {
  // 첫 클릭 때 호출 (브라우저는 사용자 동작 뒤에만 소리를 허용)
  resume() { if (init() && ctx.state !== 'running') ctx.resume().catch(() => {}); },
  get ready() { return !!ctx && ctx.state === 'running'; },
  play(name, ...args) { if (!ctx || ctx.state !== 'running') return; try { S[name](...args); } catch (e) { console.warn('소리 재생 실패', name, e); } },   // 소리 실패는 게임을 멈추지 않음
  listener(cam) {
    if (!ctx) return;
    const L = ctx.listener, T = now(), f = cam.getWorldDirection(new cam.position.constructor()), p = cam.position;
    lis = { x: p.x, y: p.y, z: p.z };
    if (L.positionX) { L.positionX.setTargetAtTime(p.x, T, 0.02); L.positionY.setTargetAtTime(p.y, T, 0.02); L.positionZ.setTargetAtTime(p.z, T, 0.02);
      L.forwardX.setTargetAtTime(f.x, T, 0.02); L.forwardY.setTargetAtTime(f.y, T, 0.02); L.forwardZ.setTargetAtTime(f.z, T, 0.02); L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
  },
  engines: updateEngines,
  battle(on) { if (wind) wind.gain.setTargetAtTime(on ? 0.05 : 0, now(), 0.5); if (!on) for (const [id, e] of engines) stopEngine(id, e); },
  muffle(on) { if (muffle) muffle.frequency.setTargetAtTime(on ? 700 : 20000, now(), 0.08); },
  setVolume(v) { vol = v; if (master) master.gain.setTargetAtTime(muted ? 0 : vol, now(), 0.05); },
  toggleMute() { muted = !muted; if (master) master.gain.setTargetAtTime(muted ? 0 : vol, now(), 0.05); return muted; },
  get muted() { return muted; },
  // 시험용: 현재 출력 크기(RMS)
  level() { if (!analyser) return 0; const a = new Float32Array(analyser.fftSize); analyser.getFloatTimeDomainData(a); return Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length); },
};
})(window);
