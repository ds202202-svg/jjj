// 사운드 (음원 파일 없이 Web Audio로 합성). 클래식 스크립트: window.GameAudio
// 처음 시작할 때 OfflineAudioContext로 소리를 미리 "녹음"해 두고(여러 층을 겹친 고품질 합성), 전투 중에는 그 버퍼를 재생한다.
// 거리 효과: 멀수록 작게(거리 감쇠), 둔탁하게(저역 통과), 늦게(음속 343m/s), 울림 많게(잔향), 방향은 좌우 패닝.
(function (root) {
'use strict';
const SPEED_OF_SOUND = 343;
let ctx = null, master, comp, revIn, muffle, analyser, noiseBuf, vol = 0.8, muted = false, building = null;
const BUF = {};   // 미리 만든 소리 (이름 → AudioBuffer 여러 개)
let lis = { x: 0, y: 0, z: 0 };

// ── 오프라인 합성 도우미 ──
function makeNoise(c, sec) { const b = c.createBuffer(1, Math.ceil(c.sampleRate * sec), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function shaper(c, drive) {   // 소리를 찌그러뜨려 타격감을 줌
  const ws = c.createWaveShaper(), n = 2048, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; curve[i] = Math.tanh(x * drive) / Math.tanh(drive); }
  ws.curve = curve; ws.oversample = '4x'; return ws;
}
// 잡음 층: 필터(+주파수 이동) + 포락선(공격→지수 감쇠)
function nz(c, out, { t = 0, a = 0.002, d = 0.5, g = 1, type = 'lowpass', f = 1000, f2, q = 0.7, hold = 0 }) {
  const s = c.createBufferSource(); s.buffer = makeNoise(c, d + hold + a + 0.1);
  const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + hold + d);
  const e = c.createGain(); e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + a);
  e.gain.setValueAtTime(g, t + a + hold); e.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + d);
  s.connect(fl); fl.connect(e); e.connect(out); s.start(t); s.stop(t + a + hold + d + 0.05);
}
// 음 층: 주파수 하강 가능
function osc(c, out, { t = 0, a = 0.002, d = 0.4, g = 0.5, f = 100, f2, type = 'sine' }) {
  const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
  const e = c.createGain(); e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  o.connect(e); e.connect(out); o.start(t); o.stop(t + a + d + 0.05);
}
// 쇳소리: 비조화 배음
function metal(c, out, { t = 0, base = 400, d = 0.8, g = 0.6 }) {
  for (const [r, w] of [[1, 1], [1.47, 0.8], [2.09, 0.65], [2.56, 0.5], [3.37, 0.4], [4.1, 0.3], [5.2, 0.2]]) osc(c, out, { t, f: base * r * (0.98 + Math.random() * 0.04), d: d * (1.15 - r * 0.1), g: g * w / 3, type: 'sine' });
}
// 메아리: 지형에 부딪혀 돌아오는 소리 (점점 낮고 작게)
function echo(c, input, out, taps) {
  for (const [dt, g, lp] of taps) {
    const dl = c.createDelay(3); dl.delayTime.value = dt;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp;
    const gg = c.createGain(); gg.gain.value = g;
    input.connect(dl); dl.connect(f); f.connect(gg); gg.connect(out);
  }
}
async function render(sec, build) {
  const c = new OfflineAudioContext(1, Math.ceil(44100 * sec), 44100);
  const out = c.createGain(); out.connect(c.destination);
  build(c, out);
  const buf = await c.startRendering();
  // 정규화 (최대 0.95)
  const d = buf.getChannelData(0); let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i]));
  if (m > 0) { const k = 0.95 / m; for (let i = 0; i < d.length; i++) d[i] *= k; }
  return buf;
}

// ── 소리 설계 ──
const RECIPES = {
  // 대구경 포: 찢어지는 폭음 + 가슴을 치는 저음 + 몸통 + 긴 울림 + 메아리
  cannonBig: [3.2, (c, out) => {
    const dry = c.createGain(), sh = shaper(c, 6); dry.connect(sh); sh.connect(out);
    nz(c, dry, { d: 0.05, g: 1.0, type: 'highpass', f: 700 });
    nz(c, dry, { d: 0.25, g: 0.9, type: 'bandpass', f: 1400, f2: 300, q: 0.6 });
    osc(c, dry, { d: 0.55, g: 1.2, f: 95, f2: 28 });
    nz(c, out, { a: 0.01, d: 1.4, g: 0.6, type: 'lowpass', f: 900, f2: 120 });
    nz(c, out, { t: 0.05, a: 0.08, d: 2.6, g: 0.25, type: 'lowpass', f: 260 });
    echo(c, dry, out, [[0.42, 0.28, 700], [0.95, 0.16, 450], [1.6, 0.09, 300]]);
  }],
  cannonSmall: [2.6, (c, out) => {
    const dry = c.createGain(), sh = shaper(c, 5); dry.connect(sh); sh.connect(out);
    nz(c, dry, { d: 0.04, g: 1.0, type: 'highpass', f: 1000 });
    nz(c, dry, { d: 0.2, g: 0.85, type: 'bandpass', f: 1900, f2: 450, q: 0.6 });
    osc(c, dry, { d: 0.4, g: 1.0, f: 130, f2: 40 });
    nz(c, out, { a: 0.01, d: 1.0, g: 0.55, type: 'lowpass', f: 1200, f2: 160 });
    nz(c, out, { t: 0.05, a: 0.06, d: 2.0, g: 0.2, type: 'lowpass', f: 300 });
    echo(c, dry, out, [[0.38, 0.25, 800], [0.85, 0.14, 500], [1.4, 0.07, 350]]);
  }],
  // 폭발: 강한 폭음 + 저음 우르릉 + 불길 + 파편이 튀고 떨어지는 소리
  explosion: [4.2, (c, out) => {
    const dry = c.createGain(), sh = shaper(c, 7); dry.connect(sh); sh.connect(out);
    nz(c, dry, { d: 0.08, g: 1.0, type: 'highpass', f: 400 });
    osc(c, dry, { d: 1.2, g: 1.3, f: 70, f2: 20 });
    nz(c, dry, { a: 0.005, d: 0.5, g: 0.9, type: 'lowpass', f: 2500, f2: 300 });
    nz(c, out, { a: 0.02, d: 3.2, g: 0.7, type: 'lowpass', f: 600, f2: 70 });
    nz(c, out, { t: 0.1, a: 0.2, d: 1.8, g: 0.18, type: 'bandpass', f: 1500, q: 0.4 });          // 불길 쉭
    for (let i = 0; i < 60; i++) {                                                                // 탁탁 튀는 소리
      const t = 0.05 + Math.pow(Math.random(), 1.6) * 2.2;
      nz(c, out, { t, d: 0.01 + Math.random() * 0.03, g: 0.15 + Math.random() * 0.35 * (1 - t / 2.4), type: 'bandpass', f: 1500 + Math.random() * 4000, q: 1.5 });
    }
    for (let i = 0; i < 10; i++) metal(c, out, { t: 0.6 + Math.random() * 2.2, base: 600 + Math.random() * 1600, d: 0.25, g: 0.12 }); // 쇳조각 떨어짐
    echo(c, dry, out, [[0.5, 0.3, 500], [1.1, 0.18, 350], [1.9, 0.1, 250]]);
  }],
  // 고폭탄·포탄 지면 착탄
  groundHE: [2.4, (c, out) => {
    const dry = c.createGain(), sh = shaper(c, 6); dry.connect(sh); sh.connect(out);
    nz(c, dry, { d: 0.06, g: 1.0, type: 'highpass', f: 500 });
    osc(c, dry, { d: 0.7, g: 1.1, f: 75, f2: 25 });
    nz(c, out, { a: 0.01, d: 1.6, g: 0.6, type: 'lowpass', f: 800, f2: 90 });
    for (let i = 0; i < 30; i++) { const t = 0.15 + Math.random() * 1.2; nz(c, out, { t, d: 0.02, g: 0.12 + Math.random() * 0.2, type: 'bandpass', f: 600 + Math.random() * 1500, q: 1.2 }); } // 흙덩이 떨어짐
    echo(c, dry, out, [[0.45, 0.22, 500], [1.0, 0.12, 350]]);
  }],
  ground: [1.4, (c, out) => {
    const dry = c.createGain(), sh = shaper(c, 4); dry.connect(sh); sh.connect(out);
    nz(c, dry, { d: 0.05, g: 0.8, type: 'bandpass', f: 900, q: 0.8 });
    osc(c, dry, { d: 0.35, g: 0.9, f: 70, f2: 30 });
    nz(c, out, { a: 0.005, d: 0.7, g: 0.45, type: 'lowpass', f: 500, f2: 100 });
    for (let i = 0; i < 18; i++) { const t = 0.08 + Math.random() * 0.8; nz(c, out, { t, d: 0.015, g: 0.1 + Math.random() * 0.15, type: 'bandpass', f: 700 + Math.random() * 1200, q: 1.2 }); }
  }],
  // 관통: 쾅 + 장갑 찢기는 쇳소리 + 안쪽 폭발
  hitPen: [2.0, (c, out) => {
    const dry = c.createGain(), sh = shaper(c, 8); dry.connect(sh); sh.connect(out);
    nz(c, dry, { d: 0.04, g: 1.0, type: 'highpass', f: 1200 });
    osc(c, dry, { d: 0.4, g: 1.0, f: 110, f2: 40 });
    metal(c, out, { base: 230 + Math.random() * 60, d: 1.2, g: 0.9 });
    nz(c, out, { t: 0.02, a: 0.01, d: 0.5, g: 0.6, type: 'bandpass', f: 2600, f2: 700, q: 1.4 });   // 찢기는 소리
    nz(c, out, { t: 0.06, a: 0.01, d: 0.8, g: 0.5, type: 'lowpass', f: 700, f2: 120 });              // 안쪽 폭발
    for (let i = 0; i < 12; i++) metal(c, out, { t: 0.1 + Math.random() * 0.9, base: 900 + Math.random() * 2500, d: 0.12, g: 0.15 }); // 파편 튀는 소리
  }],
  // 막힘: 거대한 종을 친 듯한 둔중한 쇳소리
  hitBlock: [1.8, (c, out) => {
    const dry = c.createGain(), sh = shaper(c, 5); dry.connect(sh); sh.connect(out);
    nz(c, dry, { d: 0.03, g: 1.0, type: 'bandpass', f: 2000, q: 0.7 });
    osc(c, dry, { d: 0.3, g: 0.8, f: 120, f2: 60 });
    metal(c, out, { base: 340 + Math.random() * 80, d: 1.5, g: 1.0 });
    metal(c, out, { base: 760 + Math.random() * 120, d: 0.6, g: 0.4 });
  }],
  // 도탄: 짧은 쨍 + 공기를 가르며 날아가는 휘잉
  ricochet: [1.6, (c, out) => {
    metal(c, out, { base: 900 + Math.random() * 400, d: 0.5, g: 0.7 });
    nz(c, out, { d: 0.03, g: 0.9, type: 'highpass', f: 2500 });
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(3600, 0.02); o.frequency.exponentialRampToValueAtTime(520, 1.1);
    const vib = c.createOscillator(); vib.frequency.value = 38; const vg = c.createGain(); vg.gain.value = 70; vib.connect(vg); vg.connect(o.frequency);
    const e = c.createGain(); e.gain.setValueAtTime(0.0001, 0.02); e.gain.exponentialRampToValueAtTime(0.5, 0.06); e.gain.exponentialRampToValueAtTime(0.0001, 1.1);
    o.connect(e); e.connect(out); o.start(0.02); vib.start(0.02); o.stop(1.2); vib.stop(1.2);
    nz(c, out, { t: 0.02, a: 0.02, d: 0.9, g: 0.25, type: 'bandpass', f: 3000, f2: 700, q: 3 });
  }],
  // 경기관총 한 발: 초음속 탄의 날카로운 딱 + 총구 폭음 + 노리쇠
  mgLight: [0.45, (c, out) => {
    const dry = c.createGain(), sh = shaper(c, 9); dry.connect(sh); sh.connect(out);
    nz(c, dry, { d: 0.012, g: 1.0, type: 'highpass', f: 3000 });
    nz(c, dry, { d: 0.08, g: 0.9, type: 'bandpass', f: 1500, f2: 500, q: 0.8 });
    osc(c, dry, { d: 0.07, g: 0.7, f: 190, f2: 70 });
    nz(c, out, { t: 0.01, a: 0.005, d: 0.3, g: 0.25, type: 'lowpass', f: 700, f2: 150 });
    nz(c, out, { t: 0.035, d: 0.012, g: 0.25, type: 'bandpass', f: 4200, q: 4 });                 // 노리쇠 철컥
  }],
  // 중기관총(M2) 한 발: 더 굵고 묵직함
  mgHeavy: [0.6, (c, out) => {
    const dry = c.createGain(), sh = shaper(c, 9); dry.connect(sh); sh.connect(out);
    nz(c, dry, { d: 0.015, g: 1.0, type: 'highpass', f: 2200 });
    nz(c, dry, { d: 0.12, g: 0.95, type: 'bandpass', f: 1000, f2: 300, q: 0.7 });
    osc(c, dry, { d: 0.12, g: 1.0, f: 120, f2: 45 });
    nz(c, out, { t: 0.01, a: 0.005, d: 0.45, g: 0.3, type: 'lowpass', f: 500, f2: 100 });
    nz(c, out, { t: 0.05, d: 0.015, g: 0.3, type: 'bandpass', f: 3200, q: 4 });
  }],
  bulletMetal: [0.3, (c, out) => { nz(c, out, { d: 0.01, g: 1, type: 'highpass', f: 3000 }); metal(c, out, { base: 1800 + Math.random() * 1500, d: 0.2, g: 0.6 }); }],
  bulletDirt: [0.25, (c, out) => { nz(c, out, { d: 0.06, g: 1, type: 'bandpass', f: 900, q: 1.2 }); osc(c, out, { d: 0.05, g: 0.4, f: 120, f2: 60 }); }],
  // 나무·울타리 부서짐
  crash: [1.6, (c, out) => {
    for (let i = 0; i < 14; i++) nz(c, out, { t: Math.random() * 0.35, d: 0.04 + Math.random() * 0.06, g: 0.4 + Math.random() * 0.5, type: 'bandpass', f: 400 + Math.random() * 1500, q: 2.5 });
    nz(c, out, { t: 0.5, a: 0.05, d: 0.6, g: 0.6, type: 'lowpass', f: 400, f2: 80 });
    osc(c, out, { t: 0.55, d: 0.3, g: 0.5, f: 60, f2: 30 });
  }],
  // 장전: 포탄이 밀려 들어가고 폐쇄기가 닫히는 철컥
  reload: [0.9, (c, out) => {
    nz(c, out, { d: 0.22, a: 0.03, g: 0.35, type: 'bandpass', f: 1600, q: 1.5 });
    metal(c, out, { t: 0.22, base: 520, d: 0.35, g: 0.7 });
    nz(c, out, { t: 0.22, d: 0.03, g: 0.8, type: 'highpass', f: 2000 });
    osc(c, out, { t: 0.22, d: 0.15, g: 0.6, f: 120, f2: 70 });
    metal(c, out, { t: 0.45, base: 900, d: 0.2, g: 0.35 });
  }],
  click: [0.15, (c, out) => { nz(c, out, { d: 0.02, g: 1, type: 'bandpass', f: 3200, q: 5 }); osc(c, out, { d: 0.05, g: 0.4, f: 900, f2: 500 }); }],
};
// 같은 소리도 여러 벌 만들어 번갈아 재생 (덜 기계적)
const VARIANTS = { cannonBig: 3, cannonSmall: 3, explosion: 3, groundHE: 2, ground: 3, hitPen: 3, hitBlock: 3, ricochet: 3, mgLight: 4, mgHeavy: 3, bulletMetal: 3, bulletDirt: 2, crash: 2, reload: 1, click: 1 };
async function buildAll() {
  for (const [name, [sec, fn]] of Object.entries(RECIPES)) {
    BUF[name] = [];
    for (let i = 0; i < (VARIANTS[name] || 1); i++) BUF[name].push(await render(sec, fn));
  }
}

// ── 실시간 재생 ──
function init() {
  if (ctx) return true;
  const C = root.AudioContext || root.webkitAudioContext;
  if (!C) return false;
  ctx = new C();
  comp = ctx.createDynamicsCompressor(); comp.threshold.value = -8; comp.knee.value = 6; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.25;
  master = ctx.createGain(); master.gain.value = muted ? 0 : vol;
  muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 20000;
  analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
  master.connect(muffle); muffle.connect(comp); comp.connect(ctx.destination); comp.connect(analyser);
  // 잔향 (야외: 짧은 초기 반사 + 긴 꼬리)
  const len = ctx.sampleRate * 2.8, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.5) * (i < 2000 ? 0.5 : 1); }
  const rev = ctx.createConvolver(); rev.buffer = ir;
  revIn = ctx.createGain(); revIn.gain.value = 0.45; revIn.connect(rev); rev.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  building = buildAll().catch(e => console.warn('소리 만들기 실패', e));
  startWind();
  return true;
}
const now = () => ctx.currentTime;

// 버퍼 하나를 3D 위치에서 재생
function play(name, pos, { gain = 1, rate = 1, ref = 15, roll = 1.0, max = 1800, wet = 1, bright = 450, noDelay = false } = {}) {
  const list = BUF[name]; if (!list || !list.length) return;
  const d = pos ? Math.hypot(pos.x - lis.x, pos.y - lis.y, pos.z - lis.z) : 0;
  if (d > max) return;
  const src = ctx.createBufferSource(); src.buffer = list[Math.floor(Math.random() * list.length)];
  src.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
  const g = ctx.createGain(); g.gain.value = gain;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(450, 20000 * Math.exp(-d / bright));   // 멀수록 둔탁
  src.connect(g); g.connect(lp);
  let out = lp;
  if (pos) {
    const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.maxDistance = 10000;
    p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
    lp.connect(p); out = p;
  }
  out.connect(master);
  const send = ctx.createGain(); send.gain.value = Math.min(1, 0.12 + d / 500) * wet; out.connect(send); send.connect(revIn);
  src.start(now() + 0.005 + (noDelay ? 0 : Math.min(2.5, d / SPEED_OF_SOUND)));
}

// 게임 이벤트 → 소리
const S = {
  cannon(pos, cal = 76, mine = false) {
    play(cal >= 85 ? 'cannonBig' : 'cannonSmall', pos, { gain: mine ? 1.0 : 1.3, ref: 30, roll: 0.85, rate: 76 / cal * (cal >= 85 ? 1.05 : 1), bright: 600 });
    if (mine) setTimeout(() => play('reload', null, { gain: 0.25, rate: 1.4, wet: 0.1, noDelay: true }), 400);   // 탄피 배출음 느낌
  },
  explosion(pos, scale = 1) { play('explosion', pos, { gain: 1.4 * scale, ref: 35, roll: 0.8, rate: scale > 1.2 ? 0.85 : scale < 0.7 ? 1.2 : 1, bright: 700 }); },
  hit(pos, kind) { play(kind === 'ricochet' ? 'ricochet' : kind === 'blocked' ? 'hitBlock' : 'hitPen', pos, { gain: 1.2, ref: 22, bright: 450 }); },
  ground(pos, he) { play(he ? 'groundHE' : 'ground', pos, { gain: he ? 1.3 : 0.9, ref: he ? 28 : 15, bright: 450 }); },
  mg(pos, type) { play(type === 'm2' ? 'mgHeavy' : 'mgLight', pos, { gain: type === 'm2' ? 0.75 : 0.6, ref: 14, roll: 1.2, max: 900, rate: type === 'mg42' ? 1.1 : type === 'dt' ? 0.95 : 1, wet: 0.7, bright: 350 }); },
  bulletHit(pos, metal) { play(metal ? 'bulletMetal' : 'bulletDirt', pos, { gain: 0.35, ref: 6, roll: 1.4, max: 300, wet: 0.3 }); },
  crash(pos) { play('crash', pos, { gain: 0.7, ref: 12, max: 500 }); },
  reload() { play('reload', null, { gain: 0.45, wet: 0.15, noDelay: true }); },
  click() { play('click', null, { gain: 0.3, wet: 0, noDelay: true }); },
};

// ── 엔진·궤도 연속음 (전차마다 하나, 가까운 전차만) ──
const engines = new Map();
function makeEngine(heavy) {
  const out = ctx.createGain(); out.gain.value = 0;
  const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 10; p.rolloffFactor = 1.1;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000;
  const sh = ctx.createWaveShaper(); { const n = 1024, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; cv[i] = Math.tanh(x * 3); } sh.curve = cv; }
  out.connect(sh); sh.connect(lp); lp.connect(p); p.connect(master);
  const send = ctx.createGain(); send.gain.value = 0.12; p.connect(send); send.connect(revIn);
  // 엔진: 낮은 톱니파 2개 + 맥동(실린더 폭발 느낌) + 거친 잡음
  const o1 = ctx.createOscillator(); o1.type = 'sawtooth';
  const o2 = ctx.createOscillator(); o2.type = 'sawtooth';
  const og = ctx.createGain(); og.gain.value = 0.22; const o2g = ctx.createGain(); o2g.gain.value = 0.14;
  const ef = ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 380; ef.Q.value = 3;
  const puls = ctx.createGain(); puls.gain.value = 0.7;
  const plfo = ctx.createOscillator(); plfo.type = 'sine'; plfo.frequency.value = 12; const plg = ctx.createGain(); plg.gain.value = 0.3; plfo.connect(plg); plg.connect(puls.gain);
  o1.connect(og); o2.connect(o2g); og.connect(ef); o2g.connect(ef); ef.connect(puls); puls.connect(out);
  const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
  const nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 220; const ng = ctx.createGain(); ng.gain.value = 0.35;
  n.connect(nf); nf.connect(ng); ng.connect(out);
  // 궤도: 금속 판이 부딪히는 덜컹 (잡음을 빠르게 여닫음, 속도에 비례)
  const tn = ctx.createBufferSource(); tn.buffer = noiseBuf; tn.loop = true;
  const tf = ctx.createBiquadFilter(); tf.type = 'bandpass'; tf.frequency.value = 1400; tf.Q.value = 2;
  const am = ctx.createGain(); am.gain.value = 0;
  const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 5; const lfoG = ctx.createGain(); lfoG.gain.value = 0.5;
  lfo.connect(lfoG); lfoG.connect(am.gain);
  const tg = ctx.createGain(); tg.gain.value = 0;
  tn.connect(tf); tf.connect(am); am.connect(tg); tg.connect(out);
  // 궤도 삐걱임 (높은 금속 마찰음)
  const sq = ctx.createOscillator(); sq.type = 'triangle'; sq.frequency.value = 1800; const sqg = ctx.createGain(); sqg.gain.value = 0;
  const sqlfo = ctx.createOscillator(); sqlfo.frequency.value = 0.7; const sqlg = ctx.createGain(); sqlg.gain.value = 300; sqlfo.connect(sqlg); sqlg.connect(sq.frequency);
  sq.connect(sqg); sqg.connect(out);
  const base = heavy ? 24 : 32;
  for (const s of [o1, o2, n, tn, lfo, plfo, sq, sqlfo]) s.start(now(), s === n || s === tn ? Math.random() : 0);
  return { out, p, lp, o1, o2, ef, tg, lfo, plfo, sqg, base, nodes: [o1, o2, n, tn, lfo, plfo, sq, sqlfo] };
}
function updateEngines(tanks, myId) {
  if (!ctx || ctx.state !== 'running') return;
  const seen = new Set();
  for (const t of tanks) {
    const d = Math.hypot(t.x - lis.x, t.z - lis.z);
    if (!t.alive || d > 280) continue;
    seen.add(t.id);
    let e = engines.get(t.id);
    if (!e) { e = makeEngine(t.d.mass > 40); engines.set(t.id, e); }
    const sp = Math.min(1, Math.abs(t.v) / (t.d.speed / 3.6)), thr = Math.abs(t.input.throttle || 0), T = now() + 0.03;
    const rpm = e.base * (1 + sp * 0.9 + thr * 0.3) * (t.mod && t.mod.engine ? 0.8 : 1);
    e.o1.frequency.setTargetAtTime(rpm, T, 0.15); e.o2.frequency.setTargetAtTime(rpm * 1.51, T, 0.15); e.plfo.frequency.setTargetAtTime(rpm / 2.5, T, 0.15);
    e.ef.frequency.setTargetAtTime(260 + sp * 600 + thr * 300, T, 0.2);
    e.tg.gain.setTargetAtTime(sp * 0.45, T, 0.15); e.lfo.frequency.setTargetAtTime(2 + Math.abs(t.v) * 1.8, T, 0.15);
    e.sqg.gain.setTargetAtTime(sp * 0.02, T, 0.3);
    e.out.gain.setTargetAtTime((t.id === myId ? 0.5 : 0.75) * (0.5 + sp * 0.5 + thr * 0.15), T, 0.2);
    e.lp.frequency.setTargetAtTime(Math.max(400, 12000 * Math.exp(-d / 180)), T, 0.2);
    e.p.positionX.setTargetAtTime(t.x, T, 0.05); e.p.positionY.setTargetAtTime(t.y + 1.5, T, 0.05); e.p.positionZ.setTargetAtTime(t.z, T, 0.05);
  }
  for (const [id, e] of engines) if (!seen.has(id)) stopEngine(id, e);
}
function stopEngine(id, e) {
  const T = now(); e.out.gain.setTargetAtTime(0, T, 0.1);
  for (const n of e.nodes) n.stop(T + 0.6);
  engines.delete(id);
}

// 바람 (배경음)
let wind = null;
function startWind() {
  const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = 0.6;
  const g = ctx.createGain(); g.gain.value = 0;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 0.04;
  lfo.connect(lg); lg.connect(g.gain);
  n.connect(f); f.connect(g); g.connect(master); n.start(); lfo.start();
  wind = g;
}

root.GameAudio = {
  // 첫 클릭 때 호출 (브라우저는 사용자 동작 뒤에만 소리를 허용)
  resume() { if (init() && ctx.state !== 'running') ctx.resume().catch(() => {}); },
  get ready() { return !!ctx && ctx.state === 'running' && !!BUF.cannonBig; },
  get state() { return !ctx ? 'none' : ctx.state; },
  whenReady() { return building || Promise.resolve(); },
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
  battle(on) { if (wind) wind.gain.setTargetAtTime(on ? 0.06 : 0, now(), 0.5); if (!on && ctx) for (const [id, e] of engines) stopEngine(id, e); },
  muffle(on) { if (muffle) muffle.frequency.setTargetAtTime(on ? 700 : 20000, now(), 0.08); },
  setVolume(v) { vol = v; if (master) master.gain.setTargetAtTime(muted ? 0 : vol, now(), 0.05); },
  toggleMute() { muted = !muted; if (master) master.gain.setTargetAtTime(muted ? 0 : vol, now(), 0.05); return muted; },
  get muted() { return muted; },
  // 격납고 '소리 테스트': 가까운 포 → 폭발 → 기관총 → 도탄
  test() {
    if (!ctx) return;
    lis = { x: 0, y: 0, z: 0 };
    const at = (ms, f) => setTimeout(f, ms);
    at(0, () => S.cannon({ x: 25, y: 0, z: 10 }, 88));
    at(1500, () => S.explosion({ x: -60, y: 0, z: 40 }, 1.2));
    at(3200, () => { for (let i = 0; i < 14; i++) setTimeout(() => S.mg({ x: 15, y: 0, z: -10 }, 'mg42'), i * 55); });
    at(4600, () => S.hit({ x: 20, y: 0, z: 5 }, 'ricochet'));
    at(5600, () => S.hit({ x: 20, y: 0, z: 5 }, 'pen'));
  },
  // 시험용: 현재 출력 크기(RMS)
  level() { if (!analyser) return 0; const a = new Float32Array(analyser.fftSize); analyser.getFloatTimeDomainData(a); return Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length); },
  // 시험용: 미리 만든 소리 버퍼 (WAV 저장 확인)
  buffers: BUF,
};
})(window);
