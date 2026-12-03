// 탱크 3D 모델 (코드로 생성, 외부 모델 파일 없음). 클래식 스크립트: window.TankModels.build(THREE, utils, type, data)
// 좌표: +z 앞, +y 위, +x 왼쪽. 원점 = 궤도 바닥 중앙. 포탑·포 피벗 위치는 shared/sim.js의 gun()/boxes()와 같아야 한다.
(function (root) {
'use strict';
let T = null;
const cache = {};
const PI = Math.PI;

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ── 텍스처 (캔버스로 생성) ──
function canvasTex(key, w, h, draw) {
  if (cache[key]) return cache[key];
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
  return (cache[key] = t);
}
const SCHEMES = {
  us:      { base: '#5a6232', blobs: [] },
  uk:      { base: '#625e3c', blobs: [] },
  su:      { base: '#4b5731', blobs: [] },
  tiger:   { base: '#b39f6b', blobs: [['#5c6440', 9, 26], ['#6e4b33', 6, 22]] },
  panther: { base: '#b8a46c', blobs: [['#53603b', 20, 26], ['#6b4630', 16, 22]], dots: true },
};
function paintTex(key, sk) {
  const t = canvasTex('paint_' + key, 512, 512, (g, w, h) => {
    const s = sk || SCHEMES[key], R = rng(key.length * 7919 + key.charCodeAt(key.length - 1));
    const wrapDraw = (fn) => { for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { g.save(); g.translate(ox, oy); fn(); g.restore(); } };
    g.fillStyle = s.base; g.fillRect(0, 0, w, h);
    for (const [col, n, size] of s.blobs || []) {   // 부드러운 얼룩
      g.fillStyle = col;
      for (let i = 0; i < n; i++) {
        const x = R() * w, y = R() * h, pts = Array.from({ length: 7 }, () => [(R() - 0.5) * size * 2.5, (R() - 0.5) * size * 2.5, size * (0.5 + R()), size * (0.3 + R() * 0.6), R() * 3]);
        wrapDraw(() => { for (const [dx, dy, rx, ry, rot] of pts) { g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, rot, 0, 7); g.fill(); } });
      }
    }
    for (const [col, n, width] of s.stripes || []) {   // 비스듬한 붓질 줄무늬
      g.strokeStyle = col; g.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const x = R() * w, y = R() * h, len = 120 + R() * 200, a = -0.9 + (R() - 0.5) * 0.5, lw = width * (0.6 + R() * 0.6);
        wrapDraw(() => { g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (R() - 0.5) * 30, y + Math.sin(a) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); });
      }
    }
    for (const [col, n, size] of s.poly || []) {   // 각진 분할 위장
      g.fillStyle = col;
      for (let i = 0; i < n; i++) {
        const x = R() * w, y = R() * h, k = 4 + Math.floor(R() * 3), pts = Array.from({ length: k }, (_, j) => { const a = j / k * 6.28 + R() * 0.6, r = size * (0.6 + R() * 0.8); return [Math.cos(a) * r, Math.sin(a) * r * 0.7]; });
        wrapDraw(() => { g.beginPath(); pts.forEach(([px, py], j) => j ? g.lineTo(x + px, y + py) : g.moveTo(x + px, y + py)); g.fill(); });
      }
    }
    if (s.dots) { const dc = typeof s.dots === 'string' ? s.dots : '#56623c'; for (let i = 0; i < 500; i++) { g.fillStyle = R() < 0.5 ? s.base : dc; g.beginPath(); g.arc(R() * w, R() * h, 2 + R() * 3, 0, 7); g.fill(); } }
    if (s.wash) {   // 겨울 백색 칠: 손으로 대충 칠해 바탕색이 군데군데 비침
      g.fillStyle = s.wash; g.globalAlpha = 0.92; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
      g.fillStyle = s.base;
      for (let i = 0; i < 70; i++) { const x = R() * w, y = R() * h; g.globalAlpha = 0.3 + R() * 0.5; g.beginPath(); g.ellipse(x, y, 4 + R() * 22, 2 + R() * 8, R() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 300; i++) { g.globalAlpha = 0.25; g.fillRect(R() * w, R() * h, 1 + R() * 2, 6 + R() * 30); }   // 붓 자국
      g.globalAlpha = 1;
    }
    for (let i = 0; i < 9000; i++) { g.fillStyle = R() > 0.5 ? 'rgba(255,250,230,0.05)' : 'rgba(30,25,15,0.08)'; g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3); }
    for (let i = 0; i < 160; i++) { g.fillStyle = 'rgba(45,38,25,0.07)'; g.fillRect(R() * w, R() * h, 1 + R() * 2, 20 + R() * 90); } // 빗물 자국
    for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(120,110,95,0.12)'; g.fillRect(R() * w, R() * h, 3 + R() * 10, 1 + R() * 2); } // 긁힘
  });
  t.repeat.set(0.3, 0.3);
  return t;
}
// 치메리트: 독일 전차 표면의 줄무늬 요철 코팅 (요철 맵으로 표현)
function zimmeritTex() {
  const t = canvasTex('zimmerit', 256, 256, (g, w, h) => {
    const R = rng(77);
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 6) for (let y = 0; y < h; y += 16) {
      const v = 60 + R() * 40; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 3, 14);          // 세로 홈
      g.fillStyle = 'rgb(200,200,200)'; g.fillRect(x + 3, y, 2, 14);
    }
    for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(40,40,40,.8)'; g.fillRect(0, y + 14, w, 2); } // 가로 단
  });
  t.colorSpace = T.NoColorSpace; t.repeat.set(0.6, 0.6);
  return t;
}
function trackTex() {
  return canvasTex('track', 64, 64, (g, w, h) => {
    const R = rng(5);
    g.fillStyle = '#1c1b19'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a3833'; g.fillRect(3, 3, w - 6, h - 9);
    g.fillStyle = '#5a5750'; g.fillRect(0, h * 0.32, w, h * 0.16);       // 그라우저
    g.fillStyle = '#6c6860'; g.fillRect(0, h * 0.32, w, 2);
    g.fillStyle = '#151513'; g.fillRect(w * 0.46, 0, w * 0.08, h);         // 가이드 홈
    for (let i = 0; i < 400; i++) { g.fillStyle = R() < 0.5 ? 'rgba(140,110,70,0.15)' : 'rgba(0,0,0,0.2)'; g.fillRect(R() * w, R() * h, 2, 2); }
  });
}
function decalTex(kind, text) {
  return canvasTex('decal_' + kind + (text || ''), 256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    if (kind === 'star') {
      g.strokeStyle = '#eeeee4'; g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke();
      g.fillStyle = '#eeeee4'; g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = i % 2 ? 40 : 100; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); }
      g.fill();
    } else if (kind === 'cross') {
      g.fillStyle = '#f2f0e8'; g.fillRect(96, 20, 64, 216); g.fillRect(20, 96, 216, 64);
      g.fillStyle = '#111'; g.fillRect(108, 20, 40, 216); g.fillRect(20, 108, 216, 40);
    } else {
      g.font = 'bold 120px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const tw = g.measureText(text).width;
      if (tw > 236) g.font = `bold ${Math.floor(120 * 236 / tw)}px sans-serif`; // 긴 번호는 글자 축소
      g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.5)'; g.strokeText(text, 128, 132);
      g.fillStyle = '#e8e6dc'; g.fillText(text, 128, 132);
    }
  });
}

// ── 지오메트리 도우미 ──
// 8개 꼭짓점 다면체 (경사 장갑용). b, t: [앞왼, 앞오, 뒤오, 뒤왼] 각 [x, y, z]
function hexa(b, t) {
  const P = [...b, ...t].map(p => new T.Vector3(p[0], p[1], p[2]));
  const center = P.reduce((a, p) => a.add(p), new T.Vector3()).multiplyScalar(1 / 8);
  const pos = [], nor = [], uv = [];
  for (const q of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) {
    let [a, b2, c, d] = q.map(i => P[i]);
    const fc = a.clone().add(b2).add(c).add(d).multiplyScalar(0.25);
    let n = new T.Vector3().subVectors(b2, a).cross(new T.Vector3().subVectors(c, a));
    if (n.lengthSq() < 1e-10) n = new T.Vector3().subVectors(c, a).cross(new T.Vector3().subVectors(d, a));
    if (n.dot(fc.clone().sub(center)) < 0) { [b2, d] = [d, b2]; n.negate(); }
    n.normalize();
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    const uvOf = p => ax >= ay && ax >= az ? [p.z, p.y] : ay >= az ? [p.x, p.z] : [p.x, p.y];
    for (const p of [a, b2, c, a, c, d]) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(...uvOf(p)); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return g;
}
// 아래·위 단면(폭 w, 앞 zf, 뒤 zr)으로 만든 경사 상자
function H(yb, yt, bot, top) {
  const c = (y, s) => [[s.w / 2, y, s.zf], [-s.w / 2, y, s.zf], [-s.w / 2, y, s.zr], [s.w / 2, y, s.zr]];
  return hexa(c(yb, bot), c(yt, top));
}
const box = (w, h, d) => H(-h / 2, h / 2, { w, zf: d / 2, zr: -d / 2 }, { w, zf: d / 2, zr: -d / 2 });
function ext(pts, depth, bevel = 0, curve = 12) {
  const shape = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1])));
  return new T.ExtrudeGeometry(shape, { depth: Math.max(depth, 0.001), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: curve });
}
// 위에서 본 모양(x, z)을 높이만큼 세움 (주조 포탑 등)
const topExt = (pts, y0, height, bevel = 0) => ext(pts.map(([x, z]) => [x, -z]), height - 2 * bevel, bevel).rotateX(-PI / 2).translate(0, y0 + bevel, 0);
// 앞에서 본 사각형(w×h)을 두께 d로 (모서리 둥글게)
function rbox(w, h, d, bevel = 0.03) {
  const x = w / 2 - bevel, y = h / 2 - bevel;
  return ext([[-x, -y], [x, -y], [x, y], [-x, y]], d - 2 * bevel, bevel).translate(0, 0, -(d - 2 * bevel) / 2);
}
function superellipse(rx, rf, rb, n = 3, N = 48, clipF = Infinity) {
  const pts = [];
  for (let i = 0; i < N; i++) {
    const a = i / N * 2 * PI, c = Math.cos(a), s = Math.sin(a);
    pts.push([rx * Math.sign(c) * Math.abs(c) ** (2 / n), Math.min(clipF, (s > 0 ? rf : rb) * Math.sign(s) * Math.abs(s) ** (2 / n))]);
  }
  return pts;
}
const lathe = (pts, seg = 18) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(Math.max(r, 0.0005), y)), seg);
const cylX = (r, len, seg = 16, r2 = r) => new T.CylinderGeometry(r2, r, len, seg).rotateZ(PI / 2);
const cylZ = (r, len, seg = 16, r2 = r) => new T.CylinderGeometry(r2, r, len, seg).rotateX(PI / 2);
const cylY = (r, len, seg = 16, r2 = r) => new T.CylinderGeometry(r2, r, len, seg);
const dome = (r, h) => lathe([[0, h], [r * 0.55, h * 0.93], [r * 0.85, h * 0.7], [r, h * 0.3], [r, 0]], 20);

// ── 궤도 ──
function loopPath(g) {
  const pts = [], yb = 0.03, arc = (c, a0, a1) => { for (let i = 0; i <= 14; i++) { const a = (a0 + (a1 - a0) * i / 14) * PI / 180; pts.push([c.z + c.r * Math.cos(a), c.y + c.r * Math.sin(a)]); } };
  pts.push([g.bottom[0], yb], [g.bottom[1], yb]);
  arc(g.front, -90, 90);
  for (const p of g.top || []) pts.push(p);
  arc(g.rear, 90, 270);
  return pts;
}
function ribbon(path, width, x, linkLen) {
  const n = path.length, s = [0];
  let total = 0, area = 0;
  for (let i = 0; i < n; i++) {
    const a = path[i], b = path[(i + 1) % n];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]); s.push(total);
    area += a[0] * b[1] - b[0] * a[1];
  }
  const links = Math.max(1, Math.round(total / linkLen)), ccw = area > 0;
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const p = path[i % n], prev = path[(i - 1 + n) % n], next = path[(i + 1) % n];
    let tz = next[0] - prev[0], ty = next[1] - prev[1];
    const l = Math.hypot(tz, ty) || 1; tz /= l; ty /= l;
    const nz = ccw ? ty : -ty, ny = ccw ? -tz : tz, v = s[i] / total * links;
    pos.push(x - width / 2, p[1], p[0], x + width / 2, p[1], p[0]);
    nor.push(0, ny, nz, 0, ny, nz);
    uv.push(0, v, 1, v);
  }
  for (let i = 0; i < n; i++) { const a = 2 * i; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  // 앞면이 바깥을 향하도록 감기 방향 확인
  const P = k => new T.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
  const fn = new T.Vector3().subVectors(P(idx[1]), P(idx[0])).cross(new T.Vector3().subVectors(P(idx[2]), P(idx[0])));
  if (fn.dot(new T.Vector3(nor[0], nor[1], nor[2])) < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return { geo, linkLen: total / links };
}
function wheelGeos() {
  if (cache.wheel) return cache.wheel;
  const disc = lathe([[0, 0.5], [0.18, 0.5], [0.22, 0.38], [0.3, 0.33], [0.68, 0.3], [0.78, 0.44], [0.84, 0.44], [0.84, -0.44], [0.78, -0.44], [0.68, -0.3], [0.3, -0.33], [0.22, -0.38], [0.18, -0.5], [0, -0.5]], 14).rotateZ(PI / 2);
  const tire = lathe([[0.84, 0.43], [0.97, 0.41], [1.0, 0.3], [1.0, -0.3], [0.97, -0.41], [0.84, -0.43]], 14).rotateZ(PI / 2);
  const teeth = [];
  for (let i = 0; i < 26; i++) { const a = i / 26 * 2 * PI, r = i % 2 ? 0.84 : 1; teeth.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const sprocket = ext(teeth, 0.5, 0, 4).translate(0, 0, -0.25).rotateY(PI / 2);
  return (cache.wheel = { disc, tire, sprocket });
}

// ── 탱크별 형상 ──
// gear: tw 궤도 폭, xc 궤도 중심 x, wheels [z, y, r, dx], front/rear 궤도 끝 원(z, y, r), top 위쪽 궤도 경유점, bottom [뒤 z, 앞 z]
const SPECS = {
  sherman: {
    scheme: 'us', decal: 'star',
    gear: { tw: 0.42, xc: 1.09, wheelW: 0.2, sprocket: 'front',
      wheels: [[1.8, 0.3, 0.26], [1.22, 0.3, 0.26], [0.29, 0.3, 0.26], [-0.29, 0.3, 0.26], [-1.22, 0.3, 0.26], [-1.8, 0.3, 0.26]],
      rollers: [[1.62, 1.0, 0.09], [0.12, 1.0, 0.09], [-1.4, 1.0, 0.09]],
      front: { z: 2.55, y: 0.85, r: 0.34 }, rear: { z: -2.7, y: 0.52, r: 0.3 }, top: [[1.62, 1.12], [0.12, 1.12], [-1.4, 1.12]], bottom: [-1.8, 1.8] },
    hull(c) {
      const { add, m } = c;
      for (const s of [1, -1]) for (const z of [1.51, 0, -1.51]) {       // VVSS 보기
        add(H(0.3, 0.95, { w: 0.22, zf: z + 0.42, zr: z - 0.42 }, { w: 0.22, zf: z + 0.2, zr: z - 0.2 }).translate(s * 0.86, 0, 0), m.paint);
        add(box(0.14, 0.42, 0.3).translate(s * 1.0, 0.62, z + 0.15), m.metal);
      }
      add(H(0.35, 1.15, { w: 1.66, zf: 2.45, zr: -2.75 }, { w: 1.66, zf: 2.55, zr: -2.8 }), m.paint);
      add(cylX(0.45, 1.66, 20), m.paint, c.root, 0, 0.8, 2.5);                                     // 주조 변속기 덮개
      add(H(1.15, 1.72, { w: 2.6, zf: 2.95, zr: -2.95 }, { w: 2.56, zf: 2.25, zr: -2.75 }), m.paint);
      for (const s of [1, -1]) {
        const hood = add(rbox(0.62, 0.34, 0.5, 0.08), m.paint, c.root, s * 0.5, 1.62, 2.28); hood.rotation.x = -0.4; // 조종수 후드
        c.hatch(c.root, s * 0.5, 1.73, 1.75, 0.28); c.periscope(c.root, s * 0.5, 1.75, 2.08);
        c.light(s * 1.05, 1.5, 2.72);
        add(new T.TorusGeometry(0.08, 0.025, 6, 12), m.metal, c.root, s * 0.6, 0.72, 2.95).rotation.y = PI / 2;
        c.decal(s, 0.75, [s * 1.302, 1.45, 0.25]);
      }
      add(new T.SphereGeometry(0.13, 12, 10), m.paint, c.root, -0.55, 1.45, 2.6);
      c.mg(c.root, -0.55, 1.45, 2.7, 0.5);
      const links = add(box(1.6, 0.06, 0.55), m.link, c.root, 0, 1.32, 2.72); links.rotation.x = -0.88; // 예비 궤도
      c.grille(0, 1.73, -1.9, 1.7, 1.0, 8);
      add(H(0.95, 1.45, { w: 2.3, zf: -2.95, zr: -3.05 }, { w: 2.3, zf: -2.95, zr: -3.15 }), m.paint);  // 배기 디플렉터
      c.tool(c.root, 0.95, 1.76, -0.6, 1.2); c.tool(c.root, -0.95, 1.76, -0.4, 1.0, true);
    },
    turret(c) {
      const { add, m, t } = c;
      add(cylY(1.0, 0.12, 24), m.metal, t, 0, 0.0, 0);
      add(topExt(superellipse(0.9, 0.8, 1.15, 2.6), 0, 0.92, 0.2), m.paint, t);
      add(dome(0.36, 0.34), m.paint2, t, -0.45, 0.88, -0.35);                                     // 전차장 큐폴라
      c.hatch(t, 0.45, 0.9, -0.2, 0.3); c.periscope(t, 0.45, 0.92, 0.35); c.periscope(t, -0.1, 0.92, 0.5);
      add(dome(0.14, 0.1), m.paint2, t, 0.15, 0.9, -0.95);
      for (const s of [1, -1]) { add(new T.TorusGeometry(0.06, 0.02, 6, 10), m.metal, t, s * 0.75, 0.95, 0.45); c.decal(s, 0.5, [s * 1.1, 0.45, -0.15], 0.45); }
    },
    gun(c) {
      const { add, m } = c;
      add(rbox(1.3, 0.72, 0.16, 0.03), m.paint, c.gun, 0, 0, -0.08);
      add(rbox(0.95, 0.6, 0.3, 0.07), m.paint, c.gun, 0, 0, 0.12);
      c.mg(c.gun, 0.3, 0, 0.27, 0.35); add(box(0.08, 0.08, 0.04), m.dark, c.gun, -0.28, 0.12, 0.28);
    },
    barrel: [[0.13, 0], [0.13, 0.55], [0.085, 0.6], [0.07, 4.1], [0.075, 4.12], [0.075, 4.2], [0.05, 4.2]],
  },

  t34: {
    scheme: 'su', decal: 'number', number: '112',
    gear: { tw: 0.5, xc: 1.25, wheelW: 0.28, sprocket: 'rear',
      wheels: [[2.05, 0.45, 0.41], [1.05, 0.45, 0.41], [0.05, 0.45, 0.41], [-0.95, 0.45, 0.41], [-1.95, 0.45, 0.41]],
      front: { z: 2.85, y: 0.56, r: 0.34 }, rear: { z: -2.8, y: 0.6, r: 0.37 }, top: [[2.05, 0.89], [1.05, 0.89], [0.05, 0.89], [-0.95, 0.89], [-1.95, 0.89]], bottom: [-1.95, 2.05] },
    hull(c) {
      const { add, m } = c;
      add(H(0.35, 1.0, { w: 1.9, zf: 2.7, zr: -2.8 }, { w: 1.9, zf: 3.05, zr: -3.0 }), m.paint);
      add(H(1.0, 1.6, { w: 3.0, zf: 3.05, zr: -3.0 }, { w: 2.35, zf: 2.0, zr: -2.55 }), m.paint);
      const hatch = add(rbox(0.62, 0.5, 0.1, 0.04), m.paint, c.root, 0.45, 1.33, 2.48); hatch.rotation.x = -PI / 3;
      add(box(0.18, 0.05, 0.08), m.dark, c.root, 0.35, 1.45, 2.3).rotation.x = -PI / 3;
      add(new T.SphereGeometry(0.13, 12, 10), m.paint, c.root, -0.5, 1.25, 2.62); c.mg(c.root, -0.5, 1.26, 2.72, 0.45);
      c.light(0.95, 1.2, 2.82);
      for (const s of [1, -1]) {
        c.withTag('stowage', () => { for (const z of [-0.6, -1.6]) { add(cylZ(0.2, 0.8, 14), m.paint, c.root, s * 1.52, 1.2, z); add(cylZ(0.205, 0.05, 14), m.metal, c.root, s * 1.52, 1.2, z + 0.25); } }); // 외부 연료통
        add(cylZ(0.015, 1.2, 4), m.metal, c.root, s * 1.42, 1.5, 0.8);
        c.withTag('stowage', () => { const lk = add(box(0.05, 0.4, 0.9), m.link, c.root, s * 1.44, 1.3, 1.6); lk.rotation.z = s * 0.5; });
        add(cylZ(0.09, 0.4, 10), m.metal, c.root, s * 0.6, 1.1, -3.0).rotation.x = 0.6;     // 배기관
      }
      add(cylZ(0.32, 0.06, 20), m.paint, c.root, 0, 1.25, -2.84).rotation.x = -0.35;        // 후면 정비구
      c.grille(0, 1.61, -1.7, 1.6, 1.1, 7);
      c.tool(c.root, 0.8, 1.62, 0.3, 1.1);
    },
    turret(c) {
      const { add, m, t } = c;
      add(cylY(1.05, 0.12, 24), m.metal, t, 0, 0, 0);
      add(topExt(superellipse(0.95, 0.95, 1.15, 2.4), 0, 0.82, 0.2), m.paint, t);
      add(cylY(0.32, 0.2, 18), m.paint, t, 0.4, 0.88, -0.45); add(cylY(0.325, 0.05, 18), m.dark, t, 0.4, 0.9, -0.45); add(dome(0.3, 0.12), m.paint2, t, 0.4, 0.98, -0.45);
      for (const x of [0, -0.35]) { add(cylY(0.05, 0.08, 8), m.paint, t, x, 0.85, -0.85); add(dome(0.16, 0.08), m.paint2, t, x, 0.89, -0.85); } // 환풍기
      c.periscope(t, -0.4, 0.83, 0.3); c.hatch(t, -0.4, 0.82, -0.3, 0.26);
      for (const s of [1, -1]) { add(cylZ(0.015, 1.2, 4), m.metal, t, s * 1.17, 0.55, -0.4); c.decal(s, 0.55, [s * 1.165, 0.42, 0.25], 0.5); }
    },
    gun(c) {
      const { add, m } = c;
      add(rbox(0.95, 0.6, 0.45, 0.16), m.paint, c.gun, 0, -0.02, 0.05);
      c.mg(c.gun, 0.3, 0.02, 0.25, 0.3); add(box(0.08, 0.08, 0.04), m.dark, c.gun, -0.25, 0.1, 0.28);
    },
    barrel: [[0.13, 0], [0.13, 0.75], [0.09, 0.8], [0.075, 4.55], [0.06, 4.6]],
  },

  tiger: {
    scheme: 'tiger', decal: 'cross', number: '231',
    gear: { tw: 0.72, xc: 1.34, wheelW: 0.16, sprocket: 'front', interleave: 0.17,
      wheels: Array.from({ length: 8 }, (_, i) => [2.15 - i * 0.64, 0.44, 0.4, i % 2 ? -0.17 : 0.17]),
      front: { z: 2.8, y: 0.75, r: 0.37 }, rear: { z: -2.95, y: 0.66, r: 0.34 }, bottom: [-2.33, 2.15] },
    hull(c) {
      const { add, m } = c;
      add(H(0.35, 1.05, { w: 1.9, zf: 2.85, zr: -2.9 }, { w: 1.9, zf: 3.1, zr: -2.95 }), m.paint);
      add(H(1.05, 1.32, { w: 1.9, zf: 3.1, zr: 2.5 }, { w: 1.9, zf: 2.66, zr: 2.5 }), m.paint);   // 상부 경사판
      add(H(1.05, 1.8, { w: 3.4, zf: 2.66, zr: -3.1 }, { w: 3.4, zf: 2.62, zr: -3.1 }), m.paint);
      for (const s of [1, -1]) {
        add(H(1.0, 1.06, { w: 0.74, zf: 3.25, zr: 2.66 }, { w: 0.74, zf: 3.2, zr: 2.66 }).translate(s * 1.33, 0, 0), m.paint); // 흙받이
        c.hatch(c.root, s * 0.6, 1.81, 2.0, 0.27); c.periscope(c.root, s * 0.6, 1.83, 2.35);
        add(cylY(0.2, 0.62, 16), m.paint, c.root, s * 1.0, 1.25, -3.3); add(cylY(0.21, 0.06, 16), m.metal, c.root, s * 1.0, 1.58, -3.3); // 필터
        add(cylY(0.08, 0.75, 10), m.metal, c.root, s * 0.45, 1.55, -3.2); add(box(0.3, 0.1, 0.3), m.paint, c.root, s * 0.45, 1.92, -3.2);   // 배기관
        for (const y of [1.4, 1.62]) add(cylZ(0.025, 4.2, 5), m.metal, c.root, s * 1.72, y, -0.3);                                        // 견인 케이블
        add(cylZ(0.035, 3.2, 6), m.wood, c.root, s * 1.73, 1.25, 0.2);                                                                     // 청소봉
        c.decal(s, 0.55, [s * 1.702, 1.42, 1.3]);
        c.grille(s * 0.85, 1.81, -1.9, 0.9, 1.2, 6);
      }
      add(box(0.36, 0.12, 0.05), m.dark, c.root, 0.6, 1.6, 2.65); add(box(0.4, 0.2, 0.08), m.paint, c.root, 0.6, 1.6, 2.68);   // 조종수 시야창
      add(new T.SphereGeometry(0.13, 12, 10), m.paint, c.root, -0.6, 1.55, 2.66); c.mg(c.root, -0.6, 1.55, 2.76, 0.45);
      c.light(0.95, 1.88, 2.45);
      c.tool(c.root, 0.1, 1.82, 1.2, 1.1); c.tool(c.root, -1.2, 1.82, 0.9, 1.0, true);
    },
    turret(c) {
      const { add, m, t } = c;
      add(cylY(1.2, 0.12, 24), m.metal, t, 0, 0, 0);
      add(topExt(superellipse(1.3, 1.6, 1.42, 3.6, 56, 1.3), 0, 1.0, 0.04), m.paint, t);
      add(cylY(0.36, 0.3, 20), m.paint, t, 0.55, 1.15, -0.6); add(cylY(0.365, 0.07, 20), m.dark, t, 0.55, 1.2, -0.6); add(dome(0.34, 0.1), m.paint2, t, 0.55, 1.3, -0.6);
      c.hatch(t, -0.55, 1.0, 0.0, 0.3); c.periscope(t, -0.3, 1.02, 0.6);
      add(rbox(1.9, 0.55, 0.55, 0.04), m.paint, t, 0, 0.5, -1.65);                                // 뒤 수납함
      for (const s of [1, -1]) {
        for (let k = 0; k < 3; k++) add(cylZ(0.05, 0.28, 8), m.metal, t, s * (1.18 + k * 0.03), 0.92, 1.0 - k * 0.12).rotation.y = s * 0.5; // 연막 발사기
        add(box(0.05, 0.35, 1.0), m.link, t, s * 1.33, 0.55, 0.5);
        c.decal(s, 0.5, [s * 1.34, 0.55, -0.55], 0.5, 'number');
      }
    },
    gun(c) {
      const { add, m } = c;
      add(rbox(1.85, 0.75, 0.24, 0.03), m.paint, c.gun, 0, 0, 0.12);
      add(cylZ(0.21, 0.5, 18), m.paint, c.gun, 0, 0, 0.45);
      add(box(0.1, 0.1, 0.04), m.dark, c.gun, 0.4, 0.1, 0.25); add(box(0.08, 0.08, 0.04), m.dark, c.gun, -0.35, 0.2, 0.25); add(box(0.08, 0.08, 0.04), m.dark, c.gun, -0.5, 0.2, 0.25);
    },
    barrel: [[0.17, 0], [0.17, 0.7], [0.1, 0.72], [0.085, 4.5], [0.16, 4.52], [0.16, 4.67], [0.1, 4.69], [0.1, 4.79], [0.16, 4.81], [0.16, 4.98], [0.06, 5.0]],
  },

  panther: {
    scheme: 'panther', decal: 'cross', number: '421',
    gear: { tw: 0.66, xc: 1.32, wheelW: 0.15, sprocket: 'front', interleave: 0.15,
      wheels: Array.from({ length: 8 }, (_, i) => [2.35 - i * 0.7, 0.47, 0.43, i % 2 ? -0.15 : 0.15]),
      front: { z: 3.15, y: 0.78, r: 0.38 }, rear: { z: -3.2, y: 0.62, r: 0.35 }, bottom: [-2.55, 2.35] },
    hull(c) {
      const { add, m } = c;
      add(H(0.35, 1.0, { w: 1.9, zf: 2.95, zr: -3.3 }, { w: 1.9, zf: 3.45, zr: -3.35 }), m.paint);
      add(H(1.0, 1.7, { w: 3.3, zf: 3.45, zr: -3.35 }, { w: 2.6, zf: 2.45, zr: -3.05 }), m.paint);
      add(new T.SphereGeometry(0.13, 12, 10), m.paint, c.root, -0.55, 1.35, 2.97); c.mg(c.root, -0.55, 1.35, 3.05, 0.45);
      c.periscope(c.root, 0.5, 1.72, 2.5);
      for (const s of [1, -1]) {
        c.hatch(c.root, s * 0.6, 1.71, 2.0, 0.27);
        c.withTag('skirt', () => { for (let k = 0; k < 6; k++) if (!(s < 0 && k === 3)) add(box(0.04, 0.5, 0.95), m.paint, c.root, s * 1.69, 0.95, 2.45 - k * 1.0); }); // 측면 장갑 스커트
        add(cylY(0.09, 0.62, 10), m.metal, c.root, s * 0.4, 1.6, -3.18);
        add(rbox(0.6, 0.4, 0.3, 0.03), m.paint, c.root, s * 1.0, 1.35, -3.28);
        add(cylZ(0.03, 3.0, 6), m.wood, c.root, s * 1.35, 1.72, 0.2);
        c.decal(s, 0.5, [s * 1.715, 1.0, 0.5]);
      }
      c.grille(0, 1.71, -1.9, 1.8, 1.4, 9);
      c.tool(c.root, 0.9, 1.72, -0.6, 1.2, true);
    },
    turret(c) {
      const { add, m, t } = c;
      add(cylY(1.05, 0.12, 24), m.metal, t, 0, 0, 0);
      add(H(0, 0.9, { w: 2.4, zf: 1.15, zr: -1.5 }, { w: 1.85, zf: 0.95, zr: -1.4 }), m.paint, t);
      add(lathe([[0, 0.24], [0.3, 0.24], [0.36, 0.12], [0.4, 0]], 20), m.paint2, t, 0.5, 0.9, -0.6);
      c.periscope(t, -0.35, 0.92, 0.3); c.hatch(t, -0.4, 0.9, -0.6, 0.25);
      add(rbox(1.3, 0.5, 0.45, 0.04), m.paint, t, 0, 0.45, -1.68);
      for (const s of [1, -1]) {
        add(box(0.05, 0.3, 0.9), m.link, t, s * 1.1, 0.42, -0.3).rotation.z = s * 0.3;
        c.decal(s, 0.45, [s * 1.07, 0.5, 0.45], 0.48, 'number', s * 0.3);
      }
    },
    gun(c) {
      const { add, m } = c;
      add(cylX(0.38, 1.3, 24), m.paint, c.gun, 0, -0.02, -0.02);                               // 주조 방패
      add(cylZ(0.16, 0.5, 16), m.paint, c.gun, 0, 0, 0.4);
      add(box(0.08, 0.08, 0.04), m.dark, c.gun, 0.38, 0.0, 0.32); add(box(0.08, 0.08, 0.04), m.dark, c.gun, -0.3, 0.12, 0.33);
    },
    barrel: [[0.13, 0], [0.13, 0.65], [0.08, 0.7], [0.06, 5.2], [0.12, 5.22], [0.12, 5.35], [0.08, 5.37], [0.08, 5.45], [0.12, 5.47], [0.12, 5.58], [0.04, 5.6]],
  },

  churchill: {
    scheme: 'uk', decal: 'number', number: 'T31529',
    gear: { tw: 0.56, xc: 1.345, wheelW: 0.3, sprocket: 'rear',
      wheels: Array.from({ length: 11 }, (_, i) => [2.75 - i * 0.55, 0.24, 0.2]),
      front: { z: 3.55, y: 1.25, r: 0.37 }, rear: { z: -3.55, y: 1.15, r: 0.39 }, top: [[2.95, 1.9], [-2.95, 1.9]], bottom: [-2.75, 2.75] },
    hull(c) {
      const { add, m } = c;
      add(H(0.4, 1.9, { w: 2.08, zf: 3.45, zr: -3.6 }, { w: 2.08, zf: 3.5, zr: -3.6 }), m.paint);
      for (const s of [1, -1]) {
        add(H(0.5, 1.78, { w: 0.5, zf: 3.25, zr: -3.3 }, { w: 0.5, zf: 3.25, zr: -3.3 }).translate(s * 1.345, 0, 0), m.paint); // 측면 상자
        const door = add(rbox(0.75, 0.75, 0.08, 0.03), m.paint, c.root, s * 1.65, 1.2, 0.2); door.rotation.y = PI / 2;
        add(box(0.06, 0.1, 0.3), m.metal, c.root, s * 1.7, 1.2, 0.2);
        for (let k = 0; k < 5; k++) add(box(0.5, 0.05, 0.12), m.dark, c.root, s * 1.345, 1.8, -1.5 - k * 0.22);           // 흡기 루버
        c.light(s * 0.7, 1.78, 3.52);
        c.decal(s, 0.5, [s * 1.62, 1.5, -1.7], false, 'number');
      }
      add(box(0.4, 0.1, 0.05), m.dark, c.root, 0.5, 1.6, 3.53);
      add(new T.SphereGeometry(0.13, 12, 10), m.paint, c.root, -0.5, 1.5, 3.52); c.mg(c.root, -0.5, 1.5, 3.62, 0.45);
      c.hatch(c.root, 0.5, 1.91, 2.7, 0.27); c.hatch(c.root, -0.5, 1.91, 2.7, 0.27);
      c.grille(0, 1.91, -2.3, 1.8, 1.4, 9);
      add(rbox(1.4, 0.4, 0.3, 0.04), m.paint, c.root, 0, 1.5, -3.75);
      c.tool(c.root, 0.6, 1.92, -0.9, 1.2);
    },
    turret(c) {
      const { add, m, t } = c;
      add(cylY(0.95, 0.12, 24), m.metal, t, 0, 0, 0);
      add(topExt([[-1.0, -1.0], [1.0, -1.0], [1.0, 0.92], [-1.0, 0.92]], 0, 1.0, 0.08), m.paint, t);
      add(cylY(0.34, 0.22, 18), m.paint, t, 0.45, 1.1, -0.4); add(cylY(0.345, 0.05, 18), m.dark, t, 0.45, 1.12, -0.4); add(dome(0.32, 0.1), m.paint2, t, 0.45, 1.2, -0.4);
      c.hatch(t, -0.45, 1.0, -0.3, 0.27); c.periscope(t, -0.4, 1.02, 0.4); c.periscope(t, 0.1, 1.02, 0.5);
      add(cylZ(0.05, 0.3, 8), m.metal, t, -0.85, 1.05, 0.2).rotation.x = -0.5;
    },
    gun(c) {
      const { add, m } = c;
      add(rbox(0.95, 0.62, 0.28, 0.06), m.paint, c.gun, 0, 0, 0.05);
      c.mg(c.gun, 0.3, 0, 0.2, 0.3); add(box(0.08, 0.08, 0.04), m.dark, c.gun, -0.3, 0.1, 0.2);
    },
    barrel: [[0.12, 0], [0.12, 0.5], [0.08, 0.55], [0.062, 3.75], [0.07, 3.76], [0.07, 3.8], [0.04, 3.8]],
  },

  cromwell: {
    scheme: 'uk', decal: 'number', number: '45',
    gear: { tw: 0.4, xc: 1.25, wheelW: 0.3, sprocket: 'rear',
      wheels: [[2.1, 0.45, 0.41], [1.05, 0.45, 0.41], [0, 0.45, 0.41], [-1.05, 0.45, 0.41], [-2.1, 0.45, 0.41]],
      front: { z: 2.95, y: 0.56, r: 0.32 }, rear: { z: -3.0, y: 0.62, r: 0.37 }, top: [[2.1, 0.89], [1.05, 0.89], [0, 0.89], [-1.05, 0.89], [-2.1, 0.89]], bottom: [-2.1, 2.1] },
    hull(c) {
      const { add, m } = c;
      add(H(0.35, 1.0, { w: 2.0, zf: 2.95, zr: -3.05 }, { w: 2.0, zf: 3.15, zr: -3.15 }), m.paint);
      add(H(1.0, 1.6, { w: 2.9, zf: 3.15, zr: -3.2 }, { w: 2.9, zf: 3.1, zr: -3.15 }), m.paint);
      add(box(0.4, 0.1, 0.05), m.dark, c.root, 0.6, 1.35, 3.14); add(rbox(0.5, 0.25, 0.08, 0.02), m.paint, c.root, 0.6, 1.35, 3.17);
      add(new T.SphereGeometry(0.12, 12, 10), m.paint, c.root, -0.5, 1.3, 3.14); c.mg(c.root, -0.5, 1.3, 3.24, 0.4);
      for (const s of [1, -1]) {
        c.light(s * 1.1, 1.5, 3.18); c.hatch(c.root, s * 0.6, 1.61, 2.3, 0.26);
        add(rbox(0.38, 0.35, 1.3, 0.03), m.paint, c.root, s * 1.25, 1.78, -1.4);                  // 흙받이 위 수납함
        c.decal(s, 0.45, [s * 1.452, 1.3, 0.6], false, 'number');
      }
      c.grille(0, 1.61, -2.0, 1.6, 1.3, 8);
      add(rbox(2.0, 0.35, 0.25, 0.04), m.paint, c.root, 0, 1.25, -3.3);
      c.tool(c.root, 0.0, 1.62, 1.2, 1.2, true);
    },
    turret(c) {
      const { add, m, t } = c;
      add(cylY(1.0, 0.12, 24), m.metal, t, 0, 0, 0);
      add(H(0, 0.9, { w: 2.3, zf: 0.98, zr: -0.95 }, { w: 2.3, zf: 0.98, zr: -0.95 }), m.paint, t);
      for (const s of [1, -1]) for (let k = 0; k < 5; k++) add(box(0.04, 0.04, 0.04), m.paint, t, s * 1.16, 0.75, 0.8 - k * 0.4); // 볼트
      add(rbox(2.1, 0.5, 0.5, 0.03), m.paint, t, 0, 0.45, -1.2);
      add(cylY(0.3, 0.18, 18), m.paint, t, 0.45, 0.99, -0.3); add(dome(0.28, 0.1), m.paint2, t, 0.45, 1.08, -0.3);
      c.hatch(t, -0.45, 0.9, -0.2, 0.26); c.periscope(t, -0.3, 0.92, 0.5);
    },
    gun(c) {
      const { add, m } = c;
      add(rbox(1.05, 0.55, 0.14, 0.02), m.paint, c.gun, 0, 0, -0.02);
      add(box(0.34, 0.26, 0.2), m.paint, c.gun, 0, 0, 0.12);
      c.mg(c.gun, 0.3, 0, 0.12, 0.3);
    },
    barrel: [[0.11, 0], [0.11, 0.45], [0.075, 0.5], [0.06, 3.75], [0.068, 3.76], [0.068, 3.8], [0.04, 3.8]],
  },
};


// 차체 아래쪽일수록 진흙 색을 섞음 (모델 좌표 y 기준)
function mud(mat) {
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLocalY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocalY = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLocalY;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.2, 0.15), smoothstep(1.15, 0.35, vLocalY) * 0.45);');
  };
  mat.customProgramCacheKey = () => 'mud';
}

// ── 추가 디테일: 전차장, 안테나, 적재물 ──
// ── 모든 전차 공통 디테일: 포탑 손잡이, 인양·견인 고리, 갑판 고정쇠, 배기 그을음, 궤도 장력 조절기 ──
function details(c, d) {
  const [w, h, l] = d.hull, base = 0.5 + h, [tw, th, tl] = d.tur, g = c.spec.gear, m = c.m;
  c.withTag(null, () => {
    for (const s of [-1, 1]) {
      for (const z of [0.15, -0.35]) c.add(new T.TorusGeometry(0.09, 0.014, 5, 10, PI), m.metal, c.t, s * (tw / 2 + 0.02), th * 0.62, z * tl).rotation.set(0, s * PI / 2, PI / 2); // 포탑 손잡이
      c.add(new T.TorusGeometry(0.06, 0.018, 5, 10), m.metal, c.t, s * tw * 0.36, th + 0.03, -tl * 0.3).rotation.x = PI / 2;                            // 포탑 인양 고리
      for (const z of [0.42, -0.42]) c.add(new T.TorusGeometry(0.07, 0.02, 5, 10), m.metal, c.root, s * w * 0.4, base + 0.05, z * l);                 // 차체 인양 고리
      c.add(new T.TorusGeometry(0.1, 0.03, 6, 10, PI), m.metal, c.root, s * 0.55, 0.75, l / 2 + 0.06).rotation.set(PI / 2, 0, 0);                       // 앞 견인 고리
      c.add(new T.TorusGeometry(0.1, 0.03, 6, 10, PI), m.metal, c.root, s * 0.55, 0.75, -l / 2 - 0.06).rotation.set(-PI / 2, 0, 0);                     // 뒤 견인 고리
      const idl = g.sprocket === 'rear' ? g.front : g.rear;
      c.add(cylX(0.06, 0.12, 8), m.metal, c.root, s * (g.xc - g.tw / 2 - 0.08), idl.y, idl.z);                                                         // 궤도 장력 조절기
      for (let k = 0; k < 3; k++) c.add(box(0.08, 0.04, 0.12), m.metal, c.root, s * w * 0.3, base + 0.02, -l * 0.15 - k * 0.5);                         // 갑판 고정쇠
    }
    // 개척 공구 (삽·도끼·쇠지렛대·대형 망치) — 왼쪽 갑판 가장자리에 고정
    const tx = -(w / 2 - 0.14), ty = base + 0.04, z0 = -l * 0.08;
    c.add(cylZ(0.022, 1.05, 6), m.wood, c.root, tx, ty, z0 - 0.5); c.add(box(0.2, 0.025, 0.28), m.metal, c.root, tx, ty, z0 - 1.15);                 // 삽
    c.add(cylZ(0.024, 0.8, 6), m.wood, c.root, tx + 0.13, ty, z0 - 0.45); c.add(box(0.05, 0.16, 0.12), m.metal, c.root, tx + 0.13, ty + 0.05, z0 - 0.08);  // 도끼
    c.add(cylZ(0.016, 1.4, 6), m.metal, c.root, tx + 0.24, ty, z0 - 0.75);                                                                           // 쇠지렛대
    c.add(cylZ(0.022, 0.9, 6), m.wood, c.root, tx + 0.34, ty, z0 - 0.5); c.add(cylX(0.05, 0.22, 8), m.metal, c.root, tx + 0.34, ty, z0 - 0.98);       // 대형 망치
    for (const k of [0.15, 1.0]) c.add(box(0.42, 0.05, 0.04), m.metal, c.root, tx + 0.17, ty + 0.03, z0 - k);                                       // 고정 띠
    // 미등 (빨간 렌즈) + 뒷판 공구함
    const red = new T.MeshStandardMaterial({ color: 0x701010, emissive: 0x300000, roughness: 0.3 });
    for (const s of [-1, 1]) { c.add(box(0.12, 0.09, 0.05), m.metal, c.root, s * w * 0.4, base - 0.12, -l / 2 - 0.05); c.add(box(0.08, 0.05, 0.03), red, c.root, s * w * 0.4, base - 0.12, -l / 2 - 0.08); }
    // 배기구 그을음 (뒷판의 검은 얼룩)
    const soot = new T.Mesh(new T.PlaneGeometry(w * 0.7, h * 0.8), new T.MeshStandardMaterial({ map: sootTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    soot.position.set(0, 0.5 + h * 0.55, -l / 2 - 0.12); soot.rotation.y = PI; soot.userData.keep = true; c.root.add(soot);
  });
}
function sootTex() {
  return canvasTex('soot', 128, 128, (g, w, h) => {
    const R = rng(3);
    for (let i = 0; i < 40; i++) { const x = w * (0.3 + R() * 0.4), y = h * (0.1 + R() * 0.5), r = 10 + R() * 30, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(15,12,10,.35)'); gr.addColorStop(1, 'rgba(15,12,10,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  });
}

// ── 기관총 모델 (총열 +z, 원점 = 거치 회전축) ──
function mgModel(type) {
  const g = new T.Group();
  const gm = new T.MeshStandardMaterial({ color: 0x2a2a28, roughness: 0.45, metalness: 0.8 }), wd = new T.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.8 });
  const put = (geo, mat, x, y, z, rx = 0) => { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; g.add(o); return o; };
  const barrel = (r, len, z0) => put(cylZ(r, len, 8).translate(0, 0, len / 2), gm, 0, 0, z0);
  let muzzle = 0.8;
  if (type === 'm2') {
    put(box(0.12, 0.13, 0.55), gm, 0, 0, -0.08); barrel(0.024, 1.05, 0.2); put(cylZ(0.04, 0.2, 10), gm, 0, 0, 0.28);
    for (const s of [-1, 1]) put(cylY(0.016, 0.12, 6), gm, s * 0.05, -0.02, -0.4);              // 스페이드 손잡이
    put(box(0.12, 0.16, 0.26), new T.MeshStandardMaterial({ color: 0x4a4c32, roughness: 0.7 }), 0.13, -0.03, -0.05); muzzle = 1.25;
  } else if (type === 'm1919') {
    put(box(0.09, 0.1, 0.42), gm, 0, 0, -0.06); put(cylZ(0.032, 0.5, 10).translate(0, 0, 0.25), gm, 0, 0, 0.15); barrel(0.012, 0.75, 0.15);
    put(box(0.03, 0.1, 0.05), gm, 0, -0.07, -0.22); put(box(0.1, 0.14, 0.22), new T.MeshStandardMaterial({ color: 0x4a4c32, roughness: 0.7 }), 0.1, -0.03, -0.02); muzzle = 0.9;
  } else if (type === 'mg34') {
    put(cylZ(0.04, 0.42, 10), gm, 0, 0, -0.05); put(cylZ(0.033, 0.48, 10).translate(0, 0, 0.24), gm, 0, 0, 0.16); barrel(0.012, 0.72, 0.16);
    put(box(0.05, 0.1, 0.28), gm, 0, -0.02, -0.38); put(cylX(0.07, 0.1, 14), gm, 0.09, 0, 0.0); muzzle = 0.88;   // 개머리판, 쌍탄통
  } else if (type === 'mg42') {
    put(box(0.07, 0.1, 0.45), gm, 0, 0, -0.05); put(box(0.07, 0.08, 0.5), gm, 0, 0, 0.42);
    for (let k = 0; k < 5; k++) put(box(0.075, 0.03, 0.05), new T.MeshStandardMaterial({ color: 0x111111 }), 0, 0.03, 0.24 + k * 0.08);  // 냉각 덮개 구멍
    barrel(0.012, 0.75, 0.2); put(box(0.05, 0.1, 0.3), gm, 0, -0.02, -0.4); muzzle = 0.95;
  } else if (type === 'dt') {
    put(box(0.08, 0.1, 0.4), gm, 0, 0, -0.04); barrel(0.016, 0.7, 0.16);
    for (let k = 0; k < 4; k++) put(cylZ(0.035, 0.02, 10), gm, 0, 0, 0.2 + k * 0.06);          // 방열 핀
    const pan = put(cylY(0.13, 0.05, 20), gm, 0, 0.08, -0.04);                                    // 원반 탄창
    put(cylZ(0.015, 0.3, 6), gm, 0, -0.02, -0.38); muzzle = 0.86;
  } else {                                                                                         // 브렌
    put(box(0.08, 0.1, 0.42), gm, 0, 0, -0.04); barrel(0.016, 0.62, 0.17); put(new T.ConeGeometry(0.03, 0.08, 10).rotateX(PI / 2), gm, 0, 0, 0.82);
    const mag = put(box(0.04, 0.18, 0.08), gm, 0, 0.12, -0.02); mag.rotation.x = 0.35;           // 위로 꽂힌 곡선 탄창
    put(box(0.04, 0.03, 0.18), wd, 0, 0.07, 0.25); put(box(0.05, 0.11, 0.25), wd, 0, -0.03, -0.36); muzzle = 0.86;
  }
  const mz = new T.Object3D(); mz.position.set(0, 0, muzzle); g.add(mz);
  g.userData.muzzle = mz;
  return g;
}

// ── 전차장 + 기관총 거치대: 둘이 함께 표적 쪽으로 돈다 ──
const UNIFORM = { us: [0x5c5a3c, 0x5a4a32], su: [0x55593c, 0x3b3025], de: [0x262626, 0x1a1a1a], uk: [0x6a6244, 0x1c1c1c] };
function commander(c, crew, x, y, z, nation) {
  const base = new T.Group(); base.position.set(x, y, z);
  const [suit, cap] = UNIFORM[nation];
  const M = (color, r = 0.9, mt = 0) => new T.MeshStandardMaterial({ color, roughness: r, metalness: mt });
  const cloth = M(suit, 0.95), dark = M(new T.Color(suit).multiplyScalar(0.6).getHex()), skin = M(0xd2a882, 0.75), hat = M(cap), leather = M(0x3b2a1e, 0.7), black = M(0x111111, 0.5), glass = M(0x9fb6c0, 0.1, 0.6);
  const put = (parent, geo, mat, px, py, pz, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(geo, mat); o.position.set(px, py, pz); o.rotation.set(rx, ry, rz); o.castShadow = true; parent.add(o); return o; };
  // 열린 해치 뚜껑 + 큐폴라 관측창 (고정)
  const lid = put(base, cylY(0.3, 0.05, 16), c.m.paint, 0, 0.3, -0.38); lid.rotation.x = PI / 2 - 0.25;
  for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; put(base, box(0.1, 0.06, 0.04), black, Math.sin(a) * 0.33, 0.07, Math.cos(a) * 0.33, 0, a); }

  const st = new T.Group(); base.add(st);                       // 회전하는 거치대 (전차장 + 기관총)
  const body = new T.Group(); st.add(body);
  // 몸통·옷깃·벨트·어깨
  put(body, lathe([[0, -0.1], [0.17, -0.1], [0.2, 0.05], [0.2, 0.25], [0.17, 0.35], [0.08, 0.4], [0, 0.4]], 14), cloth, 0, 0, 0);
  put(body, new T.TorusGeometry(0.075, 0.025, 6, 12), dark, 0, 0.4, 0, PI / 2);
  put(body, cylY(0.205, 0.04, 14), leather, 0, 0.05, 0);
  for (const s of [-1, 1]) put(body, new T.SphereGeometry(0.075, 10, 8), cloth, s * 0.19, 0.33, 0);
  // 팔: 위팔 + 아래팔, 손은 기관총 손잡이 위치(앞쪽)로
  for (const s of [-1, 1]) {
    put(body, cylY(0.05, 0.26, 8, 0.055), cloth, s * 0.21, 0.24, 0.07, 0.75, 0, -s * 0.15);
    put(body, cylY(0.042, 0.26, 8, 0.05), cloth, s * 0.12, 0.2, 0.27, 1.45, 0, s * 0.35);
    put(body, new T.SphereGeometry(0.045, 8, 6), leather, s * 0.06, 0.2, 0.4);               // 장갑 낀 손
  }
  // 목·머리·얼굴
  put(body, cylY(0.05, 0.08, 8), skin, 0, 0.44, 0.01);
  const head = new T.Group(); head.position.set(0, 0.55, 0.01); body.add(head);
  put(head, new T.SphereGeometry(0.1, 14, 12), skin, 0, 0, 0).scale.set(0.95, 1.08, 1);
  put(head, new T.SphereGeometry(0.02, 6, 4), skin, 0, -0.01, 0.1);                           // 코
  for (const s of [-1, 1]) { put(head, new T.SphereGeometry(0.03, 6, 6), skin, s * 0.097, 0, 0).scale.set(0.5, 1, 0.8); put(head, new T.SphereGeometry(0.012, 6, 4), black, s * 0.035, 0.02, 0.09); } // 귀·눈
  for (const s of [-1, 1]) put(head, box(0.045, 0.012, 0.015), dark, s * 0.037, 0.045, 0.092, 0, 0, s * -0.15);       // 눈썹
  put(head, box(0.045, 0.01, 0.012), M(0x8a5a48), 0, -0.05, 0.093);                                                       // 입
  put(head, new T.SphereGeometry(0.075, 10, 6), skin, 0, -0.045, 0.03).scale.set(1, 0.7, 1);                              // 턱
  // 머리에 쓴 것 (국적별)
  if (nation === 'de') {
    put(head, cylY(0.105, 0.06, 14), hat, 0, 0.08, 0); put(head, box(0.16, 0.015, 0.07), hat, 0, 0.055, 0.09);                 // 정모
    for (const s of [-1, 1]) put(head, cylX(0.04, 0.025, 10), black, s * 0.105, 0.01, 0);                                     // 헤드폰
    put(head, new T.TorusGeometry(0.105, 0.008, 4, 16, PI), black, 0, 0.01, 0, 0, PI / 2);
  } else if (nation === 'uk') {
    put(head, new T.SphereGeometry(0.12, 12, 6), hat, 0.02, 0.09, 0).scale.set(1.1, 0.35, 1.1);                                 // 베레모
    for (const s of [-1, 1]) put(head, cylX(0.04, 0.025, 10), black, s * 0.105, 0.01, 0);
  } else {
    put(head, dome(0.12, 0.11), hat, 0, 0.02, 0);                                                                              // 전차 헬멧
    if (nation === 'su') for (let k = 0; k < 3; k++) put(head, box(0.025, 0.02, 0.2), hat, (k - 1) * 0.045, 0.1, 0);           // 소련 헬멧 패드 줄
    for (const s of [-1, 1]) put(head, cylX(0.042, 0.03, 10), hat, s * 0.1, 0, 0);
    put(head, new T.TorusGeometry(0.1, 0.012, 4, 18), leather, 0, 0.07, 0, PI / 2 - 0.3);                                       // 고글 끈
    for (const s of [-1, 1]) put(head, cylZ(0.03, 0.03, 10), glass, s * 0.04, 0.09, 0.085);                                    // 이마에 올린 고글
  }
  // 목에 건 쌍안경
  for (const s of [-1, 1]) put(body, cylY(0.025, 0.1, 8), black, s * 0.03, 0.23, 0.2);
  // 기관총 거치 기둥 + 기관총 (위아래로 움직이는 부분)
  put(st, cylY(0.02, 0.4, 6), c.m.metal, 0, 0.2, 0.42);
  const pitch = new T.Group(); pitch.position.set(0, 0.42, 0.42); st.add(pitch);
  const gun = mgModel(c.mgType); gun.position.z = -0.05; pitch.add(gun);
  base.traverse(o => { o.userData.keep = true; });
  c.t.add(base); crew.push(body);
  c.station = st; c.mgPitch = pitch; c.mgMuzzle = gun.userData.muzzle;
}
function antenna(c, parent, x, y, z, len) { c.withTag('antenna', () => antenna0(c, parent, x, y, z, len)); }
function antenna0(c, parent, x, y, z, len) {
  c.add(cylY(0.035, 0.12, 8), c.m.metal, parent, x, y + 0.06, z);
  const a = c.add(cylY(0.007, len, 4, 0.012).translate(0, len / 2, 0), c.m.metal, parent, x, y + 0.1, z); a.rotation.x = -0.08;
}
function jerry(c, parent, x, y, z, ry = 0) { const j = c.add(box(0.17, 0.46, 0.34), c.m.metal, parent, x, y + 0.23, z); j.rotation.y = ry; c.add(box(0.05, 0.05, 0.12), c.m.metal, parent, x, y + 0.48, z); }
// 리벳·볼트 한 줄 (x 방향 면에 z를 따라)
function bolts(c, parent, x, y, z0, z1, n, r = 0.03) { c.withTag(null, () => { for (let i = 0; i < n; i++) { const b = c.add(cylX(r, 0.04, 6), c.m.paint, parent, x, y, z0 + (z1 - z0) * i / (n - 1)); } }); }
// 궤도 흙받이 (궤도 위 얇은 판)
function fender(c, z0, z1, y, droop = 0) { c.withTag('fender', () => fender0(c, z0, z1, y, droop)); }
function fender0(c, z0, z1, y, droop) {
  const g = c.spec.gear;
  for (const sx of [-1, 1]) {
    c.add(box(g.tw + 0.08, 0.03, z1 - z0), c.m.paint, c.root, sx * g.xc, y, (z0 + z1) / 2);
    if (droop) { const f = c.add(box(g.tw + 0.08, 0.03, 0.5), c.m.paint, c.root, sx * g.xc, y - 0.12, z1 + 0.22); f.rotation.x = 0.5; }
  }
}
// 용접선 (판 가장자리를 따라 가는 어두운 줄)
function weld(c, x0, y0, z0, x1, y1, z1) { c.withTag(null, () => weld0(c, x0, y0, z0, x1, y1, z1)); }
function weld0(c, x0, y0, z0, x1, y1, z1) {
  const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), m = c.add(cylZ(0.018, L, 4), c.m.metal, c.root, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.lookAt(m.position.clone().add(new T.Vector3(x1 - x0, y1 - y0, z1 - z0)));
}
const tarpMat = () => new T.MeshStandardMaterial({ color: 0x6b6346, roughness: 1 });
const EXTRAS = {
  sherman(c, crew) {
    fender(c, 2.2, 2.75, 1.13, true); fender(c, -2.95, -2.6, 1.13);
    for (const s of [1, -1]) { c.add(cylZ(0.025, 3.6, 5), c.m.metal, c.root, s * 1.31, 1.25, -0.4); c.add(new T.TorusGeometry(0.07, 0.02, 5, 10), c.m.metal, c.root, s * 1.31, 1.25, 1.42).rotation.y = PI / 2; } // 견인 케이블
    weld(c, -1.3, 1.15, 2.95, 1.3, 1.15, 2.95); weld(c, -1.28, 1.72, 2.25, 1.28, 1.72, 2.25);
    commander(c, crew, -0.45, 0.95, -0.35, 'us');
    antenna(c, c.t, 0.65, 0.9, -1.0, 2.6);
    jerry(c, c.root, 1.0, 1.72, -2.45); jerry(c, c.root, 0.78, 1.72, -2.45);
    c.add(cylX(0.2, 1.7, 12), tarpMat(), c.root, -0.5, 1.92, -2.35);                       // 말아 둔 방수포
    c.add(cylY(0.14, 0.12, 12), c.m.metal, c.t, -0.35, 0.93, -0.65);                          // 포탑 환기구
    for (let i = 0; i < 4; i++) c.add(box(0.5, 0.06, 0.16), c.m.link, c.t, -0.3, 0.92, 0.2 - i * 0.18).rotation.z = 0.05; // 포탑 위 예비 궤도판
    for (const s of [1, -1]) c.add(box(0.4, 0.3, 0.6), tarpMat(), c.root, s * 0.6, 1.85, -1.1); // 배낭
    for (let i = 0; i < 6; i++) c.add(box(0.55, 0.25, 0.35), tarpMat(), c.root, -0.75 + (i % 3) * 0.55, 1.55 + Math.floor(i / 3) * 0.2, 2.45 - Math.floor(i / 3) * 0.12); // 전면 모래주머니
  },
  t34(c, crew) {
    fender(c, -3.0, 3.0, 0.98, true);
    for (const s of [1, -1]) bolts(c, c.root, s * 1.5, 1.04, 2.7, -2.7, 12, 0.025);
    weld(c, -1.15, 1.6, 2.0, 1.15, 1.6, 2.0); weld(c, -1.5, 1.0, 3.05, 1.5, 1.0, 3.05);
    commander(c, crew, 0.4, 1.0, -0.45, 'su');
    antenna(c, c.t, -0.85, 0.82, -0.7, 2.3);
    for (const s of [1, -1]) c.add(cylZ(0.12, 2.6, 8), c.m.wood, c.root, s * 1.36, 1.5, -1.1);   // 통나무 (자력 탈출용)
    c.add(box(0.9, 0.35, 0.5), c.m.metal, c.root, 0.6, 1.75, -2.2);                               // 공구함
    for (const s of [1, -1]) {                                                                     // 탑승 보병용 손잡이 + 측면 예비 궤도
      c.add(cylZ(0.02, 1.3, 6), c.m.metal, c.t, s * 1.22, 0.55, -0.15);
      for (const z of [0.45, -0.75]) c.add(cylX(0.018, 0.12, 6), c.m.metal, c.t, s * 1.16, 0.55, z);
      for (let i = 0; i < 3; i++) c.add(box(0.05, 0.2, 0.5), c.m.link, c.root, s * 1.52, 1.12, 1.9 - i * 0.52);
    }
  },
  tiger(c, crew) {
    for (const s of [1, -1]) { weld(c, s * 1.7, 1.05, 2.66, s * 1.7, 1.8, 2.62); weld(c, s * 1.7, 1.8, 2.62, s * 1.7, 1.8, -3.1); }
    weld(c, -0.95, 1.32, 2.66, 0.95, 1.32, 2.66);
    commander(c, crew, 0.55, 1.33, -0.6, 'de');
    antenna(c, c.root, -1.1, 1.8, -2.7, 2.2);
    c.add(box(1.3, 0.55, 0.07), c.m.link, c.root, 0, 1.45, 2.7);                                  // 전면 예비 궤도
    for (const s of [1, -1]) jerry(c, c.root, s * 1.35, 1.8, -2.6, PI / 2);
    c.add(cylZ(0.05, 1.2, 6), c.m.wood, c.root, -0.9, 1.84, 1.6);                                 // 잭 받침
    c.add(box(1.5, 0.5, 0.45), c.m.paint, c.t, 0, 0.55, -1.72);                                   // 포탑 뒤 적재함(게펙카스텐)
    for (const s of [1, -1]) { c.add(cylZ(0.24, 0.9, 14), c.m.paint, c.root, s * 0.75, 1.55, -3.35); c.add(cylZ(0.25, 0.06, 14), c.m.metal, c.root, s * 0.75, 1.55, -2.9); } // 파이펠 공기 필터
    for (const s of [1, -1]) c.add(cylZ(0.025, 3.4, 5), c.m.metal, c.root, s * 1.72, 1.6, -0.3);  // 견인 케이블
  },
  panther(c, crew) {
    for (const s of [1, -1]) { weld(c, s * 1.65, 1.0, 3.45, s * 1.3, 1.7, 2.45); weld(c, s * 1.3, 1.7, 2.45, s * 1.3, 1.7, -3.05); }
    weld(c, -1.3, 1.7, 2.45, 1.3, 1.7, 2.45); weld(c, -1.65, 1.0, 3.45, 1.65, 1.0, 3.45);
    commander(c, crew, 0.5, 1.12, -0.6, 'de');
    antenna(c, c.root, 1.25, 1.7, -2.8, 2.2);
    for (const s of [1, -1]) { c.add(new T.TorusGeometry(0.3, 0.03, 6, 16, PI * 1.6), c.m.metal, c.root, s * 0.9, 1.72, -2.4).rotation.x = -PI / 2; } // 견인 케이블 감은 것
    c.add(box(0.5, 0.06, 1.0), c.m.metal, c.root, 0, 1.73, -1.0);
    for (const s of [1, -1]) { c.add(box(0.6, 0.45, 0.55), c.m.paint, c.root, s * 0.85, 1.35, -3.65); c.add(box(0.62, 0.04, 0.57), c.m.metal, c.root, s * 0.85, 1.58, -3.65); } // 뒤 적재함 2개
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) c.add(box(0.05, 0.42, 0.24), c.m.link, c.t, s * 1.24, 0.45, 0.4 - i * 0.27);   // 포탑 옆 예비 궤도
    c.add(cylZ(0.06, 2.6, 8), c.m.metal, c.root, 1.45, 1.6, -0.6);                                // 청소봉 통
  },
  churchill(c, crew) {
    for (const s of [1, -1]) for (const y of [0.65, 1.7]) bolts(c, c.root, s * 1.6, y, 3.1, -3.1, 16);         // 측면 상자 볼트
    for (const s of [1, -1]) bolts(c, c.t, s * 1.105, 0.85, 0.8, -0.9, 6);
    c.add(box(1.9, 0.05, 0.35), c.m.paint, c.root, 0, 1.92, 3.3);                                               // 전면 상판 립
    commander(c, crew, 0.45, 1.27, -0.4, 'uk');
    antenna(c, c.t, -0.8, 1.0, -0.8, 2.4);
    c.add(box(1.4, 0.4, 0.6), c.m.metal, c.root, 0, 2.1, -3.2);                                    // 뒤 적재함
    c.add(cylX(0.22, 1.6, 12), tarpMat(), c.root, 0, 2.15, -2.75);
    jerry(c, c.root, 0.9, 1.9, -3.25); jerry(c, c.root, -0.9, 1.9, -3.25);
    jerry(c, c.root, 0.9, 1.9, -3.25); jerry(c, c.root, -0.9, 1.9, -3.25);
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) c.add(box(0.05, 0.4, 0.3), c.m.link, c.t, s * 1.13, 0.5, 0.55 - i * 0.33);   // 포탑 옆 예비 궤도
    c.add(box(1.5, 0.35, 0.25), c.m.metal, c.root, 0, 1.75, 3.55);                                 // 전면 공구함
  },
  cromwell(c, crew) {
    fender(c, -3.1, 3.1, 1.02, true);
    for (const s of [1, -1]) { bolts(c, c.root, s * 1.455, 1.5, 3.0, -3.0, 14); bolts(c, c.t, s * 1.16, 0.2, 0.85, -0.85, 7); }
    for (let i = 0; i < 9; i++) c.add(cylZ(0.03, 0.04, 6), c.m.paint, c.root, -1.2 + i * 0.3, 1.45, 3.16);      // 전면 볼트
    commander(c, crew, 0.45, 1.13, -0.3, 'uk');
    antenna(c, c.t, -0.85, 0.9, -0.75, 2.4);
    jerry(c, c.root, 0.7, 1.6, -2.9); jerry(c, c.root, -0.7, 1.6, -2.9);
    c.add(cylX(0.2, 1.6, 12), tarpMat(), c.root, 0, 1.82, -2.5);
    c.add(box(1.7, 0.38, 0.4), c.m.paint, c.t, 0, 0.45, -1.32);                                    // 포탑 뒤 적재함
    for (const s of [1, -1]) for (let k = 0; k < 2; k++) c.add(cylZ(0.045, 0.3, 8), c.m.metal, c.t, s * (0.5 + k * 0.12), 0.95, 0.9).rotation.x = -0.6;   // 연막 발사기
  },
};

// ── 빌드 ──
function build(THREE, utils, type, d, opts = {}) {
  T = THREE;
  const spec = SPECS[type];
  const skin = window.Sim && window.Sim.skinOf ? window.Sim.skinOf(type, opts.skin) : null;
  const paint = new T.MeshStandardMaterial({ map: skin ? paintTex(type + '_' + skin.id, skin) : paintTex(spec.scheme), roughness: 0.78, metalness: 0.28 });
  if (spec.scheme === 'tiger' || spec.scheme === 'panther') { paint.bumpMap = zimmeritTex(); paint.bumpScale = 0.6; }
  const paint2 = paint.clone(); paint2.side = T.DoubleSide; paint2.bumpMap = null;
  const m = {
    paint, paint2,
    metal: new T.MeshStandardMaterial({ color: 0x4a4740, roughness: 0.55, metalness: 0.75, side: T.DoubleSide }),
    rubber: new T.MeshStandardMaterial({ color: 0x1d1c1a, roughness: 0.95, side: T.DoubleSide }),
    dark: new T.MeshStandardMaterial({ color: 0x0e0e0d, roughness: 0.9 }),
    lens: new T.MeshStandardMaterial({ color: 0xd8d6c4, emissive: 0x2a2a20, roughness: 0.15, metalness: 0.6 }),
    wood: new T.MeshStandardMaterial({ color: 0x6b5236, roughness: 0.9 }),
    link: new T.MeshStandardMaterial({ map: trackTex(), roughness: 0.75, metalness: 0.55 }),
  };
  const trackMats = [0, 1].map(() => { const tx = trackTex().clone(); tx.needsUpdate = true; return new T.MeshStandardMaterial({ map: tx, roughness: 0.75, metalness: 0.55, side: T.DoubleSide }); });
  const decalMats = [];

  const [, h, l] = d.hull, base = 0.5 + h, [, th, tl, tz] = d.tur;
  const root = new T.Group(), turret = new T.Group(), gun = new T.Group(), barrel = new T.Group();
  turret.position.set(0, base, tz); gun.position.set(0, th / 2, tl / 2);
  root.add(turret); turret.add(gun); gun.add(barrel);

  let tag = null;
  const add = (geo, mat, parent = root, x = 0, y = 0, z = 0) => {
    const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o);
    if (tag) { o.userData.part = tag; o.userData.keep = true; }
    return o;
  };
  const c = {
    withTag(t, fn) { const prev = tag; tag = t; fn(); tag = prev; },
    add, m, root, t: turret, gun, barrel,
    hatch(p, x, y, z, r) { add(cylY(r, 0.06, 18), m.paint, p, x, y + 0.03, z); add(cylY(r * 0.3, 0.04, 8), m.metal, p, x + r * 0.4, y + 0.08, z); },
    periscope(p, x, y, z) { add(box(0.16, 0.1, 0.12), m.metal, p, x, y + 0.05, z); add(box(0.13, 0.05, 0.02), m.dark, p, x, y + 0.06, z + 0.065); },
    light(x, y, z) { c.withTag('light', () => { add(cylZ(0.09, 0.14, 12), m.metal, root, x, y, z); add(cylZ(0.075, 0.02, 12), m.lens, root, x, y, z + 0.075); }); },
    mg(p, x, y, z, len, r = 0.018) { add(cylZ(r, len, 6).translate(0, 0, len / 2), m.metal, p, x, y, z); },
    tool(p, x, y, z, len, axe) { c.withTag('stowage', () => { add(cylZ(0.025, len, 6), m.wood, p, x, y, z); add(box(axe ? 0.16 : 0.2, 0.03, 0.22), m.metal, p, x, y, z + len / 2 + 0.08); }); },
    grille(x, y, z, w, dd, n) { for (let i = 0; i < n; i++) add(box(w, 0.04, 0.05), m.metal, root, x, y + 0.02, z - dd / 2 + i * dd / (n - 1)); add(box(w + 0.1, 0.02, dd + 0.1), m.dark, root, x, y, z); },
    // 국적 마크·번호: side ±1 (x 방향 면), size, 위치, 부모(기본 차체), 종류, 기울기
    decal(side, size, pos, onTurret, kind, tilt = 0) {
      const k = kind || spec.decal;
      const mat = new T.MeshStandardMaterial({ map: decalTex(k === 'number' ? 'text' : k, k === 'number' ? spec.number : ''), transparent: true, alphaTest: 0.3, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
      decalMats.push(mat);
      const o = new T.Mesh(new T.PlaneGeometry(size * (k === 'number' ? 1.6 : 1), size), mat);
      o.position.set(...pos); o.rotation.order = 'ZYX'; o.rotation.set(0, side * PI / 2, tilt);
      o.userData.keep = true; o.receiveShadow = true;
      (onTurret ? turret : root).add(o);
    },
  };

  // 주행장치: 궤도 리본 + 바퀴 (인스턴싱)
  const g = spec.gear, wg = wheelGeos(), wheels = [], trackMeshes = [], loose = [];
  for (const side of [1, -1]) {
    const path = loopPath(g);
    const rb = ribbon(path, g.tw, side * g.xc, 0.17);
    const tm = add(rb.geo, trackMats[side > 0 ? 0 : 1]); tm.userData.keep = true; tm.castShadow = true;
    trackMeshes[side > 0 ? 0 : 1] = tm;
    trackMats[side > 0 ? 0 : 1].userData.linkLen = rb.linkLen;
    for (const [z, y, r, dx] of g.wheels) wheels.push({ kind: 'road', side, x: side * (g.xc + (dx || 0)), y, z, r, w: g.wheelW });
    for (const [z, y, r] of g.rollers || []) wheels.push({ kind: 'road', roller: true, side, x: side * g.xc, y, z, r, w: g.tw * 0.5 });
    const spr = g.sprocket === 'rear' ? g.rear : g.front, idl = g.sprocket === 'rear' ? g.front : g.rear;
    wheels.push({ kind: 'sprocket', side, x: side * g.xc, y: spr.y, z: spr.z, r: spr.r - 0.05, w: g.tw * 0.6 });
    wheels.push({ kind: 'road', side, x: side * g.xc, y: idl.y, z: idl.z, r: idl.r - 0.05, w: g.tw * 0.6 });
  }
  const road = wheels.filter(w => w.kind === 'road'), spr = wheels.filter(w => w.kind === 'sprocket');
  const inst = (geo, mat, list) => { const im = new T.InstancedMesh(geo, mat, list.length); im.castShadow = im.receiveShadow = true; root.add(im); return { im, list }; };
  const wheelSets = [inst(wg.disc, paint2, road), inst(wg.tire, m.rubber, road), inst(wg.sprocket, m.metal, spr)];
  const dist = [0, 0], mtx = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), pv = new T.Vector3(), AX = new T.Vector3(1, 0, 0);
  const placeWheels = () => {
    for (const { im, list } of wheelSets) {
      list.forEach((w, i) => { mtx.compose(pv.set(w.x, w.y + (w.dy || 0), w.z), q.setFromAxisAngle(AX, dist[w.side > 0 ? 0 : 1] / w.r), w.gone ? sc.set(0, 0, 0) : sc.set(w.w, w.r, w.r)); im.setMatrixAt(i, mtx); });
      im.instanceMatrix.needsUpdate = true;
    }
  };
  placeWheels();

  spec.hull(c); spec.turret(c); spec.gun(c);
  add(lathe(spec.barrel, 20).rotateX(PI / 2), m.metal, barrel);
  const crew = [];
  c.spec = spec;
  c.mgType = opts.mg || (root.Sim && root.Sim.MG_DEFAULT[d.nation]) || 'm2';
  if (EXTRAS[type]) c.withTag('stowage', () => EXTRAS[type](c, crew));   // 적재물은 떨어져 나갈 수 있는 부품
  details(c, d);

  // 포탑·포는 진흙 없는 도색 사용 (진흙은 차체 하부에만)
  const paintT = paint.clone(); paintT.onBeforeCompile = () => {};
  for (const grp of [turret, gun]) grp.traverse(o => { if (o.isMesh && o.material === paint) o.material = paintT; });
  mud(paint);

  // 정적 부품 병합 (드로우콜 절감)
  for (const grp of [root, turret, gun, barrel]) bake(grp, utils);

  return {
    root, turret, gun, barrel,
    crew,
    station: c.station, mgPitch: c.mgPitch, mgMuzzle: c.mgMuzzle,
    // 떨어져 나갈 수 있는 부품 목록 (적재물·안테나·흙받이·측면 장갑판·라이트)
    parts: (() => { const a = []; root.traverse(o => { if (o.isMesh && o.userData.part) a.push(o); }); return a; })(),
    // 궤도 끊김: 원래 궤도를 숨기고 땅에 늘어진 궤도를 보여 줌
    setTrack(side, broken) {
      const i = side > 0 ? 0 : 1;
      if (broken && !loose[i]) {
        loose[i] = new T.Mesh(box(g.tw, 0.05, l * 0.85), m.link); loose[i].castShadow = loose[i].receiveShadow = true;
        loose[i].position.set(side * g.xc, 0.05, -l * 0.95); loose[i].rotation.y = side * 0.12; root.add(loose[i]);
      }
      if (loose[i]) loose[i].visible = broken;
      trackMeshes[i].visible = !broken;
    },
    // 주포 상태: 1 손상(살짝 휨), 2 파괴(앞부분이 잘리고 아래로 꺾임)
    setGun(state) {
      barrel.scale.z = state === 2 ? 0.55 : 1;
      barrel.rotation.x = state === 2 ? 0.16 : state === 1 ? 0.04 : 0;
    },
    // 바퀴 하나 빠짐: 그 바퀴의 위치를 돌려줌 (파편으로 날리는 데 사용)
    popWheel(side) {
      const cand = wheels.filter(w => w.kind === 'road' && !w.gone && (side == null || w.side === side));
      if (!cand.length) return null;
      const w = cand[Math.floor(Math.random() * cand.length)]; w.gone = true; placeWheels();
      return { pos: root.localToWorld(new T.Vector3(w.x, w.y, w.z)), r: w.r, w: w.w };
    },
    mats: [paint, paintT, paint2, m.metal, m.rubber, m.wood, m.link, ...trackMats, ...decalMats],
    // vL, vR: 왼쪽(+x)·오른쪽 궤도 속도 (m/s)
    // ground(x, z): 차체 좌표 바퀴 자리에서 땅까지의 높이 차 → 바퀴마다 따로 오르내림(개별 서스펜션)
    animate(dt, vL, vR, ground) {
      dist[0] += vL * dt; dist[1] += vR * dt;
      if (ground) for (const w of wheels) if (w.kind === 'road' && !w.roller) w.dy = (w.dy || 0) + (Math.max(-0.1, Math.min(0.12, ground(w.x, w.z))) - (w.dy || 0)) * Math.min(1, dt * 14);
      placeWheels();
      trackMats.forEach((mt, i) => { mt.map.offset.y = dist[i] / mt.userData.linkLen; });
    },
  };
}

function bake(group, utils) {
  if (!utils || !utils.mergeGeometries) return;
  T = T || utils.THREE;
  const byMat = new Map();
  for (const o of group.children) {
    if (!o.isMesh || o.isInstancedMesh || o.userData.keep) continue;
    o.updateMatrix();
    const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix);
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    if (!geo.attributes.uv || !geo.attributes.normal) continue;
    geo.clearGroups();
    if (!byMat.has(o.material)) byMat.set(o.material, { geos: [], meshes: [] });
    byMat.get(o.material).geos.push(geo); byMat.get(o.material).meshes.push(o);
  }
  for (const [mat, { geos, meshes }] of byMat) {
    const merged = utils.mergeGeometries(geos, false);
    if (!merged) continue;
    for (const o of meshes) { group.remove(o); o.geometry.dispose(); }
    const mesh = new T.Mesh(merged, mat); mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
}

root.TankModels = { build, bake, mgModel: (THREE, type) => { T = T || THREE; return mgModel(type); }, types: Object.keys(SPECS) };
})(window);
