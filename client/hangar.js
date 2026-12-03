// 격납고 3D 장면 (준비 화면 배경). 클래식 스크립트: window.HangarBuilder.build(THREE, utils)
(function (root) {
'use strict';
let T = null;
const PI = Math.PI;
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function tex(w, h, draw, rx = 1, ry = 1) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h, rng(w * 7 + h));
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8;
  return t;
}

function build(THREE, utils, opts = {}) {
  T = THREE;
  const R = rng(1944);
  const g = new T.Group();
  const std = o => new T.MeshStandardMaterial({ roughness: 0.85, ...o });
  const add = (geo, mat, x = 0, y = 0, z = 0, ry = 0, cast = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };

  // ── 재질 ──
  const concrete = std({ roughness: 0.6, metalness: 0.05, map: tex(512, 512, (c, w, h, R) => {
    c.fillStyle = '#7a7871'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 20000; i++) { const v = 90 + R() * 40; c.fillStyle = `rgba(${v},${v},${v - 6},.25)`; c.fillRect(R() * w, R() * h, 2, 2); }
    c.strokeStyle = 'rgba(40,38,34,.6)'; c.lineWidth = 2; for (let x = 0; x <= w; x += 128) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); c.beginPath(); c.moveTo(0, x); c.lineTo(w, x); c.stroke(); } // 콘크리트 줄눈
    for (let i = 0; i < 18; i++) { const x = R() * w, y = R() * h, r = 10 + R() * 50; const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(15,12,8,.55)'); gr.addColorStop(1, 'rgba(15,12,8,0)'); c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2); } // 기름 얼룩
    for (let i = 0; i < 25; i++) { c.strokeStyle = 'rgba(35,33,30,.35)'; c.lineWidth = 1; c.beginPath(); let x = R() * w, y = R() * h; c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (R() - 0.5) * 30; y += (R() - 0.5) * 30; c.lineTo(x, y); } c.stroke(); } // 잔금
  }, 6, 6) });
  const corrugated = std({ metalness: 0.5, roughness: 0.55, map: tex(256, 256, (c, w, h, R) => {
    for (let x = 0; x < w; x += 16) { const gr = c.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#5a5e5a'); gr.addColorStop(0.5, '#7f837c'); gr.addColorStop(1, '#4a4e4a'); c.fillStyle = gr; c.fillRect(x, 0, 16, h); }
    for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(110,60,30,${0.1 + R() * 0.25})`; c.fillRect(R() * w, R() * h, 4 + R() * 20, 10 + R() * 60); } // 녹
  }, 8, 2) });
  const steel = std({ color: 0x3c3f42, metalness: 0.7, roughness: 0.45 });
  const yellow = std({ color: 0xc9a227, roughness: 0.6 });
  const wood = std({ map: tex(128, 128, (c, w, h, R) => { for (let y = 0; y < h; y += 32) { const v = 120 + R() * 30; c.fillStyle = `rgb(${v},${v * 0.75},${v * 0.45})`; c.fillRect(0, y, w, 32); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(0, y, w, 2); } c.strokeStyle = 'rgba(60,40,20,.8)'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8); }) });
  const olive = std({ color: 0x4d5330, metalness: 0.3, roughness: 0.6 });
  const red = std({ color: 0x7a2a22, metalness: 0.3, roughness: 0.6 });

  // ── 바닥·벽·지붕 (폭 40 × 깊이 56, 높이 14) ──
  const W = opts.W || 40, D = opts.D || 56, Hh = opts.H || 14, big = W > 40;   // big: 멀티 대기실용 큰 격납고
  add(new T.PlaneGeometry(W, D).rotateX(-PI / 2), concrete, 0, 0, 0, 0, false);
  // 바닥 노란 주차선
  const bays = big ? [-24, -12, 0, 12, 24].flatMap(z => [[-10, z], [10, z]]) : [[0, 0]];   // 주차칸 (큰 격납고: 양쪽 5칸씩)
  for (const [bx, bz] of bays) for (const [x, z, w, d] of (big ? [[-5.5, 0, 0.25, 10], [5.5, 0, 0.25, 10], [0, -5, 11.25, 0.25], [0, 5, 11.25, 0.25]] : [[-5.5, 0, 0.25, 12], [5.5, 0, 0.25, 12], [0, -6, 11.25, 0.25], [0, 6, 11.25, 0.25]])) add(new T.PlaneGeometry(w, d).rotateX(-PI / 2), yellow, bx + x, 0.01, bz + z, 0, false);
  for (let i = 0; i < 8; i++) add(new T.PlaneGeometry(1.2, 0.25).rotateX(-PI / 2).rotateY(PI / 4), yellow, -18 + i * 1.6, 0.01, -26, 0, false);
  for (const sx of [-1, 1]) add(new T.BoxGeometry(0.2, Hh, D), corrugated, sx * W / 2, Hh / 2, 0, 0, false);   // 옆벽
  // 뒷벽: 가운데에 크게 열린 문 (밖은 햇빛)
  for (const sx of [-1, 1]) add(new T.BoxGeometry(W / 2 - 9, Hh, 0.2), corrugated, sx * (9 + (W / 2 - 9) / 2), Hh / 2, -D / 2, 0, false);
  add(new T.BoxGeometry(18, Hh - 9, 0.2), corrugated, 0, 9 + (Hh - 9) / 2, -D / 2, 0, false);
  add(new T.BoxGeometry(18.6, 0.5, 0.6), steel, 0, 9, -D / 2);                                                // 문 위 보
  for (const sx of [-1, 1]) add(new T.BoxGeometry(5, 9, 0.25), corrugated, sx * 12.5, 4.5, -D / 2 + 0.6);   // 열어 둔 문짝
  // 문 밖: 밝은 하늘과 풀밭 (빛나는 면)
  add(new T.PlaneGeometry(80, 40), new T.MeshBasicMaterial({ color: 0xdfe8ef, fog: false }), 0, 20, -D / 2 - 30, 0, false);
  add(new T.PlaneGeometry(80, 40).rotateX(-PI / 2), std({ color: 0x5d6b3a, roughness: 1 }), 0, -0.02, -D / 2 - 20, 0, false);
  add(new T.BoxGeometry(W, 0.2, D), corrugated, 0, Hh, 0, 0, false);                                            // 지붕
  // 철골 트러스
  for (let i = 0; i < Math.round(D / 9.5); i++) {
    const z = -D / 2 + 5 + i * 9.5;
    add(new T.BoxGeometry(W, 0.35, 0.3), steel, 0, Hh - 2.2, z);
    for (let k = 0; k < Math.round(W / 5); k++) { const x = -W / 2 + 2.5 + k * 5; const b = add(new T.BoxGeometry(0.12, 2.6, 0.12), steel, x, Hh - 1.1, z); b.rotation.z = k % 2 ? 0.6 : -0.6; }
    for (const sx of [-1, 1]) add(new T.BoxGeometry(0.4, Hh, 0.4), steel, sx * (W / 2 - 0.3), Hh / 2, z);       // 기둥
  }
  // 체인 호이스트 (트러스에 매달린 사슬과 고리)
  for (let i = 0; i < 10; i++) add(new T.TorusGeometry(0.07, 0.02, 4, 8), steel, 6, Hh - 2.6 - i * 0.18, -4.5, i % 2 ? PI / 2 : 0);
  add(new T.TorusGeometry(0.18, 0.05, 6, 12, PI * 1.5), steel, 6, Hh - 4.6, -4.5);

  // ── 조명: 매달린 갓 전등 + 스포트라이트 ──
  const bulb = new T.MeshBasicMaterial({ color: 0xffe6b0 });
  const lights = [];
  for (const [x, z, cast] of big ? [[-10, -12, true], [10, 12, true], [-10, 12, false], [10, -12, false], [-10, 0, false], [10, 0, false], [0, -24, false], [0, 24, false]] : [[0, 1, true], [-9, -10, false], [9, 12, false], [9, -10, false]]) {
    add(new T.CylinderGeometry(0.02, 0.02, 3), steel, x, Hh - 1.5, z);
    add(new T.ConeGeometry(0.7, 0.5, 18, 1, true), std({ color: 0x2f3a2f, side: T.DoubleSide, metalness: 0.5 }), x, Hh - 3.2, z);
    add(new T.SphereGeometry(0.16, 10, 8), bulb, x, Hh - 3.4, z, 0, false);
    const sl = new T.SpotLight(0xffd9a0, cast ? 900 : 380, 30, 0.75, 0.6, 1.6);
    sl.position.set(x, Hh - 3.4, z); sl.target.position.set(x, 0, z);
    if (cast) { sl.castShadow = true; sl.shadow.mapSize.set(2048, 2048); sl.shadow.bias = -0.0004; }
    g.add(sl, sl.target); lights.push(sl);
    // 빛 원뿔 (먼지에 비친 빛줄기)
    const beam = new T.Mesh(new T.ConeGeometry(4.2, Hh - 3.4, 24, 1, true), new T.MeshBasicMaterial({ color: 0xffdca0, transparent: true, opacity: cast ? 0.05 : 0.03, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }));
    beam.position.set(x, (Hh - 3.4) / 2, z); g.add(beam);
  }
  // 열린 문으로 들어오는 햇빛
  const sun = new T.DirectionalLight(0xfff1d6, 1.6); sun.position.set(0, 12, -D / 2 - 10); sun.target.position.set(0, 0, 0); g.add(sun, sun.target);
  const door = new T.Mesh(new T.PlaneGeometry(18, 9), new T.MeshBasicMaterial({ color: 0xffefcc, transparent: true, opacity: 0.08, depthWrite: false, blending: T.AdditiveBlending }));
  door.position.set(0, 4.5, -D / 2 + 3); g.add(door);
  g.add(new T.HemisphereLight(0x9aa6b4, 0x2a2620, 0.55));

  // ── 소품 ── (큰 격납고에서는 벽 쪽으로 펼침)
  const propStart = g.children.length;
  const crate = new T.BoxGeometry(1.2, 1.2, 1.2);
  for (const [x, y, z, r] of [[-15, 0.6, -14, 0.2], [-13.7, 0.6, -14.3, -0.1], [-14.4, 1.8, -14.1, 0.4], [-15.2, 0.6, -12.6, 0.05], [15, 0.6, 16, 0.3], [13.8, 0.6, 16.2, 0], [14.5, 1.8, 16.1, -0.2]]) add(crate, wood, x, y, z, r);
  const drum = new T.CylinderGeometry(0.3, 0.3, 0.9, 16);
  for (let i = 0; i < 9; i++) add(drum, i % 3 ? olive : red, 15.5 - (i % 3) * 0.65, 0.45, -16 + Math.floor(i / 3) * 0.65);
  for (let i = 0; i < 3; i++) { const d = add(drum, olive, -16 + i * 0.7, 0.3, 10); d.rotation.z = PI / 2; }
  // 작업대 + 공구
  add(new T.BoxGeometry(3.6, 0.1, 1.1), wood, -17.6, 1.0, 2, PI / 2);
  for (const dz of [-1.5, 1.5]) for (const dx of [-0.45, 0.45]) add(new T.BoxGeometry(0.08, 1.0, 0.08), steel, -17.6 + dx, 0.5, 2 + dz);
  add(new T.BoxGeometry(0.5, 0.25, 0.3), red, -17.5, 1.18, 1.2); add(new T.BoxGeometry(0.6, 0.06, 0.2), steel, -17.7, 1.08, 2.6);
  add(new T.BoxGeometry(0.04, 1.6, 2.4), wood, -19.8, 2.3, 2);                                       // 공구판
  for (let i = 0; i < 7; i++) add(new T.BoxGeometry(0.05, 0.4 + R() * 0.3, 0.06), steel, -19.7, 2.3 + (R() - 0.5) * 0.8, 1.1 + i * 0.3);
  // 포탄 거치대
  const shell = new T.LatheGeometry([[0.0, 0], [0.07, 0], [0.07, 0.55], [0.06, 0.62], [0.035, 0.78], [0, 0.82]].map(([r, y]) => new T.Vector2(Math.max(r, 0.001), y)), 12);
  const brass = std({ color: 0xb08d47, metalness: 0.85, roughness: 0.35 });
  add(new T.BoxGeometry(3, 0.1, 0.6), wood, 17.5, 0.9, -2, PI / 2); add(new T.BoxGeometry(3, 0.1, 0.6), wood, 17.5, 0.15, -2, PI / 2);
  for (let i = 0; i < 12; i++) add(shell, brass, 17.5 + (i % 2 ? 0.12 : -0.12), 0.2, -3.3 + Math.floor(i / 2) * 0.5);
  // 예비 엔진·바퀴
  add(new T.BoxGeometry(1.4, 1.0, 2.0), steel, 12.5, 0.85, -4); add(new T.BoxGeometry(1.6, 0.35, 2.2), olive, 12.5, 0.18, -4);
  for (let i = 0; i < 3; i++) { const wgeo = new T.CylinderGeometry(0.42, 0.42, 0.2, 18); const w = add(wgeo, olive, -12 + i * 0.25, 0.42, -18 + i * 0.05); w.rotation.z = PI / 2 - 0.15; }
  // 사다리
  for (const dx of [-0.25, 0.25]) { const l = add(new T.BoxGeometry(0.06, 5, 0.06), wood, 19.6 + dx * 0.1, 2.5, 10 + dx); l.rotation.x = -0.12; }
  // 벽 표어·국적 현수막
  const banner = (text, sub, color) => tex(512, 256, (c, w, h) => { c.fillStyle = color; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 8; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#efe8d6'; c.font = 'bold 74px sans-serif'; c.textAlign = 'center'; c.fillText(text, w / 2, 120); c.font = 'bold 34px sans-serif'; c.fillText(sub, w / 2, 190); });
  add(new T.PlaneGeometry(6, 3), std({ map: banner('3RD ARMORED', 'MAINTENANCE BAY 7', '#4b4a2c') }), -W / 2 + 0.15, 7, -8, PI / 2, false);
  add(new T.PlaneGeometry(6, 3), std({ map: banner('NO SMOKING', 'FUEL STORAGE', '#6a2a20') }), W / 2 - 0.15, 6, -14, -PI / 2, false);

  if (big) for (let i = propStart; i < g.children.length; i++) { const o = g.children[i]; o.position.x *= W / 40; o.position.z *= D / 56; }
  // ── 떠다니는 먼지 ──
  const dustGeo = new T.BufferGeometry(), N = 500, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (R() - 0.5) * W * 0.75; pos[i * 3 + 1] = R() * 10; pos[i * 3 + 2] = (R() - 0.5) * 40; }
  dustGeo.setAttribute('position', new T.BufferAttribute(pos, 3));
  const dust = new T.Points(dustGeo, new T.PointsMaterial({ color: 0xffe2b0, size: 0.05, transparent: true, opacity: 0.6, depthWrite: false }));
  g.add(dust);

  return {
    group: g,
    update(dt, time) {
      const p = dustGeo.attributes.position;
      for (let i = 0; i < N; i++) { let y = p.getY(i) + dt * 0.05 * (1 + (i % 3)); if (y > 10) y = 0; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(time * 0.3 + i) * dt * 0.03); }
      p.needsUpdate = true;
      lights[3].intensity = 380 * (0.92 + 0.08 * Math.sin(time * 13) * Math.sin(time * 3.1)); // 오래된 전등 깜빡임
    },
  };
}

root.HangarBuilder = { build };
})(window);
