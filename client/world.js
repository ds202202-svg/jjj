// 맵 그래픽 (지형·도로·밭·풀·나무·소품·건물·잔해). 클래식 스크립트: window.WorldBuilder.build(THREE, utils, game)
// 충돌·시야는 shared/sim.js가 담당하고, 이 파일은 보이는 것만 만든다. 순수 장식(풀·구덩이·전선)은 충돌 없음.
(function (root) {
'use strict';
let T = null;
const cache = {};
const PI = Math.PI;
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ── 캔버스 텍스처 ──
function tex(key, w, h, draw, rx = 1, ry = 1) {
  if (!cache[key]) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h, rng(key.length * 131));
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
    cache[key] = t;
  }
  const t = cache[key].clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return t;
}
const noise = (g, w, h, R, n, a, b) => { for (let i = 0; i < n; i++) { g.fillStyle = R() < 0.5 ? a : b; g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3); } };
const TEX = {
  plaster: (rx, ry) => tex('plaster', 256, 256, (g, w, h, R) => {
    g.fillStyle = '#c9bc9e'; g.fillRect(0, 0, w, h); noise(g, w, h, R, 6000, 'rgba(255,250,235,.1)', 'rgba(70,60,40,.1)');
    for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(120,100,80,.12)'; g.fillRect(R() * w, R() * h, 20 + R() * 60, 10 + R() * 30); } // 벗겨진 회벽
    g.fillStyle = 'rgba(60,50,40,.25)'; g.fillRect(0, h - 26, w, 26);                                                          // 아래쪽 얼룩
  }, rx, ry),
  stone: (rx, ry) => tex('stone', 256, 256, (g, w, h, R) => {
    g.fillStyle = '#5d5a52'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 22) for (let x = -(y % 44 ? 20 : 0); x < w; x += 40 + R() * 10) {
      const c = 120 + R() * 50; g.fillStyle = `rgb(${c},${c - 4},${c - 14})`; g.fillRect(x + 2, y + 2, 36 + R() * 6, 18);
    }
    noise(g, w, h, R, 4000, 'rgba(255,255,255,.06)', 'rgba(0,0,0,.12)');
  }, rx, ry),
  roof: (rx, ry) => tex('roof', 256, 256, (g, w, h, R) => {
    g.fillStyle = '#5a2c20'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = (y / 16 % 2) * 12; x < w; x += 24) { const c = 110 + R() * 40; g.fillStyle = `rgb(${c},${c * 0.48},${c * 0.36})`; g.fillRect(x + 1, y + 1, 22, 14); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 1, y + 12, 22, 3); }
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(70,90,50,.25)'; g.beginPath(); g.arc(R() * w, R() * h, 4 + R() * 12, 0, 7); g.fill(); } // 이끼
  }, rx, ry),
  slate: (rx, ry) => tex('slate', 256, 256, (g, w, h, R) => {
    g.fillStyle = '#3b3e42'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 12) for (let x = (y / 12 % 2) * 10; x < w; x += 20) { const c = 55 + R() * 25; g.fillStyle = `rgb(${c},${c + 3},${c + 8})`; g.fillRect(x + 1, y + 1, 18, 10); }
  }, rx, ry),
  planks: (rx, ry) => tex('planks', 256, 256, (g, w, h, R) => {
    for (let x = 0; x < w; x += 16) { const c = 80 + R() * 40; g.fillStyle = `rgb(${c},${c * 0.68},${c * 0.45})`; g.fillRect(x, 0, 16, h); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 0, 2, h); }
    noise(g, w, h, R, 3000, 'rgba(255,240,210,.06)', 'rgba(0,0,0,.12)');
  }, rx, ry),
  road: () => tex('road', 128, 256, (g, w, h, R) => {
    g.clearRect(0, 0, w, h);
    const grd = g.createLinearGradient(0, 0, w, 0);
    grd.addColorStop(0, 'rgba(110,95,66,0)'); grd.addColorStop(0.12, 'rgba(118,101,70,1)'); grd.addColorStop(0.88, 'rgba(118,101,70,1)'); grd.addColorStop(1, 'rgba(110,95,66,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (const u of [0.3, 0.7]) { g.fillStyle = 'rgba(70,58,40,.45)'; g.fillRect(w * u - 7, 0, 14, h); } // 바퀴 자국
    g.fillStyle = 'rgba(90,110,55,.5)'; g.fillRect(w * 0.47, 0, w * 0.06, h);                          // 가운데 풀
    for (let i = 0; i < 2500; i++) { const x = w * (0.12 + R() * 0.76); g.fillStyle = R() < 0.5 ? 'rgba(160,140,105,.35)' : 'rgba(50,40,28,.3)'; g.fillRect(x, R() * h, 2, 2); }
  }),
  grass: () => tex('grass', 128, 128, (g, w, h, R) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      const x = 8 + R() * (w - 16), top = h * (0.05 + R() * 0.5), lean = (R() - 0.5) * 30, c = 150 + R() * 100;
      g.strokeStyle = `rgb(${c},${c},${c})`; g.lineWidth = 2 + R() * 2;
      g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + lean * 0.3, (h + top) / 2, x + lean, top); g.stroke();
    }
  }),
  straw: () => tex('straw', 128, 128, (g, w, h, R) => {
    g.fillStyle = '#b39a5a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.strokeStyle = R() < 0.5 ? 'rgba(220,200,130,.5)' : 'rgba(90,70,30,.4)'; g.beginPath(); const x = R() * w, y = R() * h; g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 18, y + (R() - 0.5) * 6); g.stroke(); }
  }),
  crate: () => tex('crate', 128, 128, (g, w, h, R) => {
    for (let y = 0; y < h; y += 32) { const c = 120 + R() * 30; g.fillStyle = `rgb(${c},${c * 0.75},${c * 0.45})`; g.fillRect(0, y, w, 32); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, y, w, 2); }
    g.strokeStyle = 'rgba(70,45,20,.9)'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); g.beginPath(); g.moveTo(8, 8); g.lineTo(w - 8, h - 8); g.stroke();
    g.fillStyle = 'rgba(20,20,20,.55)'; g.font = 'bold 22px sans-serif'; g.fillText('AMMO', 30, 72);
  }),
};

// ── 도우미 ──
function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
function merge(utils, parts) { // [geo, x, y, z, rx, ry, rz, sx, sy, sz]
  const geos = parts.map(([g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1]) => {
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
    const gg = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m);
    for (const k of Object.keys(gg.attributes)) if (!['position', 'normal', 'uv'].includes(k)) gg.deleteAttribute(k);
    return gg;
  });
  return utils.mergeGeometries(geos, false);
}
const std = (o) => new T.MeshStandardMaterial({ roughness: 0.95, ...o });

function build(THREE, utils, game) {
  T = THREE;
  const map = game.map, env = map.env, H = game.height;
  const R = rng((map.seed || 1) * 31 + 7);
  const group = new T.Group();
  const shadowy = (o, cast = true) => { o.castShadow = cast; o.receiveShadow = true; return o; };

  // ── 도로·밭·구덩이 정보 ──
  const roadSegs = [];
  for (const rd of map.roads || []) for (let i = 1; i < rd.pts.length; i++) roadSegs.push([...rd.pts[i - 1], ...rd.pts[i], rd.w]);
  const roadEdge = (x, z) => { let d = Infinity; for (const [ax, az, bx, bz, w] of roadSegs) d = Math.min(d, distSeg(x, z, ax, az, bx, bz) - w / 2); return d; };
  const fieldAt = (x, z) => {
    for (const [cx, cz, w, d, type, rot] of map.fields || []) {
      const dx = x - cx, dz = z - cz, c = Math.cos(rot), s = Math.sin(rot), u = dx * c - dz * s, v = dx * s + dz * c;
      if (Math.abs(u) < w / 2 && Math.abs(v) < d / 2) return { type, u, v, edge: Math.min(w / 2 - Math.abs(u), d / 2 - Math.abs(v)) };
    }
    return null;
  };
  const craters = [];
  for (let i = 0, tries = 0; i < (map.craters || 0) && tries < 2000; tries++) {
    const x = (R() * 2 - 1) * 370, z = (R() * 2 - 1) * 370;
    if (roadEdge(x, z) < 3) continue;
    craters.push([x, z, 2 + R() * 3.5]); i++;
  }

  // ── 지면 (정점 색: 풀·흙·밭·도로 가장자리·포탄 구덩이) ──
  {
    const geo = new T.PlaneGeometry(1000, 1000, 256, 256).rotateX(-PI / 2);
    const pos = geo.attributes.position, colors = [];
    const C = hex => new T.Color(hex);
    const grass = C(env.grass), dry = C(env.dry), dirt = C(env.dirt), wheat = C(0xb39a55), plowed = C(0x5a4632), meadow = C(0x6c7c3e), road = C(env.road ?? 0x76654a), cob = C(0x7d776a), burnt = C(0x2f2924), c = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), y = H(x, z);
      pos.setY(i, y);
      const slope = Math.abs(H(x + 2, z) - H(x - 2, z)) + Math.abs(H(x, z + 2) - H(x, z - 2));
      const patch = 0.5 + 0.5 * Math.sin(x * 0.05 + Math.sin(z * 0.04) * 2), fine = 0.5 + 0.5 * Math.sin(x * 0.31 + z * 0.17) * Math.cos(z * 0.27 - x * 0.11);
      c.copy(grass).lerp(dry, patch * 0.55 + fine * 0.12).lerp(dirt, Math.min(0.7, slope / 3));
      const f = fieldAt(x, z);
      if (f) {
        const k = Math.min(1, f.edge / 2.5);
        if (f.type === 'wheat') c.lerp(wheat.clone().multiplyScalar(0.85 + 0.2 * Math.sin(f.v * 2.2)), 0.9 * k);
        else if (f.type === 'plowed') c.lerp(plowed.clone().multiplyScalar(0.8 + 0.3 * (Math.sin(f.v * 3.1) > 0 ? 1 : 0)), 0.95 * k);
        else c.lerp(meadow, 0.7 * k);
      }
      const re = roadEdge(x, z);
      if (re < 2.5) c.lerp(road, Math.min(1, (2.5 - re) / 3) * 0.7);
      if (Math.hypot(x, z) < 26) c.lerp(cob, 0.6);
      for (const [cx, cz, r] of craters) {
        const d = Math.hypot(x - cx, z - cz);
        if (d < r * 1.6) c.lerp(d < r ? burnt : dirt, d < r ? 0.85 * (1 - d / r) ** 0.5 : 0.5 * (1 - (d - r) / (r * 0.6)));
      }
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const nt = tex('groundNoise', 256, 256, (g, w, h, R) => { for (let i = 0; i < w * h; i += 1) { const v = 185 + R() * 70; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i % w, Math.floor(i / w), 1, 1); } }, 256, 256);
    group.add(shadowy(new T.Mesh(geo, std({ vertexColors: true, map: nt, roughness: 1 })), false));
  }

  // ── 도로 (지형을 따라가는 띠) ──
  {
    const mat = std({ map: TEX.road(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 1 });
    for (const rd of map.roads || []) {
      const pts = [];
      for (let i = 1; i < rd.pts.length; i++) {
        const [x1, z1] = rd.pts[i - 1], [x2, z2] = rd.pts[i], L = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(L / 2);
        for (let k = i === 1 ? 0 : 1; k <= n; k++) pts.push([x1 + (x2 - x1) * k / n, z1 + (z2 - z1) * k / n]);
      }
      const pos = [], uv = [], idx = [];
      let s = 0;
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
        if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
        for (const side of [-1, 1]) {
          const x = p[0] - tz * side * rd.w / 2, z = p[1] + tx * side * rd.w / 2;
          pos.push(x, H(x, z) + 0.07, z); uv.push(side < 0 ? 0 : 1, s / 7);
        }
        if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
      });
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx); geo.computeVertexNormals();
      const mesh = new T.Mesh(geo, mat); mesh.receiveShadow = true; mesh.renderOrder = 1;
      group.add(mesh);
    }
  }

  // ── 인스턴싱 도우미 ──
  const instOf = (geo, mat, n, cast = true) => { const m = shadowy(new T.InstancedMesh(geo, mat, Math.max(1, n)), cast); m.count = n; group.add(m); return m; };
  const kinds = {};
  for (const o of game.obstacles) {
    const key = o.kind === 'tree' ? 'tree_' + (o.leaf || 'pine') : o.kind;
    (kinds[key] ||= []).push(o);
    o.instKey = key; o.inst = kinds[key].length - 1;
  }
  const N = k => (kinds[k] || []).length;
  const leafMat = std({ color: 0xffffff, roughness: 1 });
  const barkMat = std({ color: 0x4a3826, roughness: 1 });
  const pineGeos = [new T.CylinderGeometry(0.22, 0.34, 4, 6).translate(0, 2, 0), new T.ConeGeometry(2.4, 5.5, 8).translate(0, 5.5, 0), new T.ConeGeometry(1.7, 4.2, 8).translate(0, 8.2, 0)];
  const oakGeos = [new T.CylinderGeometry(0.25, 0.42, 5, 7).translate(0, 2.5, 0),
    merge(utils, [[new T.IcosahedronGeometry(1, 1), 0, 6.3, 0, 0, 0, 0, 3.1, 2.4, 3.1], [new T.IcosahedronGeometry(1, 1), 1.4, 7.6, 0.6, 0, 0, 0, 2.1, 1.8, 2.1], [new T.IcosahedronGeometry(1, 1), -1.3, 7.2, -0.8, 0, 0, 0, 2.0, 1.7, 2.0]])];
  const gableGeo = (w, h, d) => new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, h)]), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
  const fenceGeo = merge(utils, [[new T.BoxGeometry(0.12, 1.25, 0.12), 0, 0.62, -0.5], [new T.BoxGeometry(0.06, 0.1, 1), 0, 0.5, 0], [new T.BoxGeometry(0.06, 0.1, 1), 0, 0.95, 0]]);
  const poleGeo = merge(utils, [[new T.CylinderGeometry(0.1, 0.14, 7.5, 7), 0, 3.75, 0], [new T.BoxGeometry(1.8, 0.1, 0.1), 0, 7.0, 0, 0, PI / 2, 0], [new T.CylinderGeometry(0.05, 0.05, 0.2, 6), 0, 7.15, 0.75], [new T.CylinderGeometry(0.05, 0.05, 0.2, 6), 0, 7.15, -0.75]]);
  const bagGeo = merge(utils, [[new T.IcosahedronGeometry(1, 1), 0, 0.2, -0.45, 0, 0, 0, 0.5, 0.22, 0.42], [new T.IcosahedronGeometry(1, 1), 0, 0.2, 0.45, 0, 0, 0, 0.5, 0.22, 0.42], [new T.IcosahedronGeometry(1, 1), 0, 0.6, 0, 0, 0, 0, 0.5, 0.22, 0.42]]);
  const barrelGeo = merge(utils, [[new T.CylinderGeometry(0.3, 0.3, 0.9, 12), 0, 0.45, 0], [new T.TorusGeometry(0.31, 0.025, 4, 14), 0, 0.2, 0, PI / 2], [new T.TorusGeometry(0.31, 0.025, 4, 14), 0, 0.7, 0, PI / 2]]);
  const inst = {
    tree_pine: [instOf(pineGeos[0], barkMat, N('tree_pine')), instOf(pineGeos[1], leafMat, N('tree_pine')), instOf(pineGeos[2], leafMat, N('tree_pine'))],
    tree_oak: [instOf(oakGeos[0], barkMat, N('tree_oak')), instOf(oakGeos[1], leafMat, N('tree_oak'))],
    bush: [instOf(new T.IcosahedronGeometry(1, 1).scale(1.5, 1.1, 1.5).translate(0, 0.8, 0), leafMat, N('bush'))],
    rock: [instOf(new T.IcosahedronGeometry(1, 0), std({ color: 0x77736a, flatShading: true }), N('rock'))],
    wall: [instOf(new T.BoxGeometry(0.6, 1.25, 1).translate(0, 0.55, 0), std({ map: TEX.stone(0.5, 0.6), color: 0xffffff }), N('wall'))],
    fence: [instOf(fenceGeo, std({ map: TEX.planks(0.3, 0.3), color: 0xbfb5a0 }), N('fence'))],
    hay: [instOf(new T.CylinderGeometry(0.85, 0.85, 1.3, 18).rotateZ(PI / 2).translate(0, 0.85, 0), std({ map: TEX.straw() }), N('hay'))],
    crate: [instOf(new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), std({ map: TEX.crate() }), N('crate'))],
    barrel: [instOf(barrelGeo, std({ color: 0xffffff, roughness: 0.7, metalness: 0.4 }), N('barrel'))],
    pole: [instOf(poleGeo, std({ map: TEX.planks(0.1, 1), color: 0x9a8a78 }), N('pole'))],
    sandbag: [instOf(bagGeo, std({ color: 0x9a8b62 }), N('sandbag'))],
    tree_fruit: [instOf(oakGeos[0], barkMat, N('tree_fruit')), instOf(oakGeos[1], leafMat, N('tree_fruit'))],
    grave: [instOf(merge(utils, [[new T.BoxGeometry(0.5, 0.7, 0.1), 0, 0.35, 0], [new T.CylinderGeometry(0.25, 0.25, 0.1, 12), 0, 0.7, 0, PI / 2, 0, 0], [new T.BoxGeometry(0.6, 0.08, 0.9), 0, 0.04, 0.45]]), std({ map: TEX.stone(0.3, 0.3), color: 0xffffff }), N('grave'))],
    hedgehog: [instOf(merge(utils, [[new T.BoxGeometry(0.14, 2.1, 0.14), 0, 0.6, 0, 0.95, 0, 0], [new T.BoxGeometry(0.14, 2.1, 0.14), 0, 0.6, 0, 0, 0, 0.95], [new T.BoxGeometry(0.14, 2.1, 0.14), 0, 0.6, 0, -0.75, 0.8, 0.5]]), std({ color: 0x4a3a30, metalness: 0.6, roughness: 0.7 }), N('hedgehog'))],
    truck: [instOf(merge(utils, [
      [new T.BoxGeometry(2.0, 0.3, 6), 0, 0.85, 0], [new T.BoxGeometry(2.1, 1.5, 1.7), 0, 1.75, 1.9], [new T.BoxGeometry(1.6, 0.9, 1.3), 0, 1.4, 3.2],
      [new T.BoxGeometry(2.3, 0.15, 3.4), 0, 1.2, -0.9], [new T.BoxGeometry(0.08, 0.6, 3.4), 1.12, 1.55, -0.9], [new T.BoxGeometry(0.08, 0.6, 3.4), -1.12, 1.55, -0.9],
      [new T.CylinderGeometry(1.1, 1.1, 2.4, 14, 1, true, 0, PI * 0.7), 0, 1.8, -1.6, PI / 2, 0, PI / 2],
      ...[[1, 2.9], [-1, 2.9], [1, -0.6], [-1, -0.6], [1, -1.9], [-1, -1.9]].map(([sx, z]) => [new T.CylinderGeometry(0.5, 0.5, 0.3, 14), sx * 1.05, 0.5, z, 0, 0, PI / 2])]),
      std({ color: 0x2d2a26, metalness: 0.4, roughness: 0.8, side: T.DoubleSide }), N('truck'))],
    cart: [instOf(merge(utils, [[new T.BoxGeometry(1.4, 0.12, 2.2), 0, 0.9, 0], [new T.BoxGeometry(0.06, 0.4, 2.2), 0.7, 1.15, 0], [new T.BoxGeometry(0.06, 0.4, 2.2), -0.7, 1.15, 0],
      [new T.CylinderGeometry(0.6, 0.6, 0.08, 14), 0.8, 0.6, 0, 0, 0, PI / 2], [new T.CylinderGeometry(0.6, 0.6, 0.08, 14), -0.8, 0.6, 0, 0, 0, PI / 2],
      [new T.BoxGeometry(0.08, 0.08, 1.8), 0.4, 0.8, 1.9], [new T.BoxGeometry(0.08, 0.08, 1.8), -0.4, 0.8, 1.9]]), std({ map: TEX.planks(0.4, 0.4) }), N('cart'))],
    tent: [instOf(gableGeo(3.4, 2.3, 4.2), std({ color: 0x5f6040, roughness: 1, side: T.DoubleSide }), N('tent'))],
    well: [instOf(merge(utils, [[new T.CylinderGeometry(1.0, 1.05, 0.9, 16, 1, true), 0, 0.45, 0], [new T.CylinderGeometry(0.85, 0.85, 0.9, 16, 1, true), 0, 0.45, 0], [new T.RingGeometry(0.85, 1.0, 16), 0, 0.9, 0, -PI / 2, 0, 0]]), std({ map: TEX.stone(0.4, 0.3), side: T.DoubleSide }), N('well')),
      instOf(merge(utils, [[new T.BoxGeometry(0.12, 2.2, 0.12), 0.9, 1.1, 0], [new T.BoxGeometry(0.12, 2.2, 0.12), -0.9, 1.1, 0], [new T.BoxGeometry(2.0, 0.08, 0.08), 0, 1.8, 0], [gableGeo(2.2, 0.7, 1.6), 0, 2.2, 0]]), std({ map: TEX.planks(0.3, 0.3) }), N('well'))],
    sign: [instOf(merge(utils, [[new T.BoxGeometry(0.1, 2.4, 0.1), 0, 1.2, 0], [new T.BoxGeometry(0.04, 0.25, 1.2), 0.06, 2.0, 0.4], [new T.BoxGeometry(0.04, 0.25, 1.1), -0.06, 1.65, -0.35, 0, 0.6, 0]]), std({ map: TEX.planks(0.2, 0.2), color: 0xd8ccb0 }), N('sign'))],
  };
  const col = new T.Color(), WHITE = new T.Color(0xf2f4f6);
  // 맵 환경에 따라 잎 색 보정: 겨울은 눈 덮인 흰빛, 사막은 마른 올리브색
  const foliage = c => env.foliage === 'snow' ? c.lerp(WHITE, 0.55) : env.foliage === 'dry' ? c.offsetHSL(-0.08, -0.12, 0.12) : c;
  const tint = (key, i, h, s, l) => { for (const m of inst[key]) if (m.material === leafMat || ['wall', 'barrel', 'crate', 'hay', 'grave'].includes(key)) m.setColorAt(i, m.material === leafMat ? foliage(col.setHSL(h, s, l)) : col.setHSL(h, s, l)); };
  for (const [key, list] of Object.entries(kinds)) {
    if (!inst[key]) continue;
    list.forEach((o, i) => {
      setInst(o, false, inst);
      if (key === 'tree_pine') tint(key, i, 0.27 + R() * 0.05, 0.35, 0.15 + R() * 0.07);
      else if (key === 'tree_oak') tint(key, i, 0.2 + R() * 0.07, 0.42, 0.2 + R() * 0.08);
      else if (key === 'tree_fruit') tint(key, i, 0.2 + R() * 0.05, 0.5, 0.32 + R() * 0.08);
      else if (key === 'grave') tint(key, i, 0.1, 0.03, 0.6 + R() * 0.3);
      else if (key === 'bush') tint(key, i, 0.25 + R() * 0.05, 0.4, 0.17 + R() * 0.06);
      else if (key === 'wall') tint(key, i, 0.1, 0.05, 0.75 + R() * 0.25);
      else if (key === 'barrel') tint(key, i, [0.22, 0.05, 0.6][Math.floor(R() * 3)], 0.3, 0.25 + R() * 0.1);
      else if (key === 'crate' || key === 'hay') tint(key, i, 0.1, 0.1, 0.85 + R() * 0.15);
    });
  }
  // 전신주 사이 전선 (장식)
  {
    const poles = kinds.pole || [], pts = [];
    for (let i = 1; i < poles.length; i++) {
      const a = poles[i - 1], b = poles[i];
      if (Math.hypot(a.x - b.x, a.z - b.z) > 45) continue;
      for (const off of [-0.75, 0.75]) {
        const ox = Math.cos(a.rot) * off, oz = -Math.sin(a.rot) * off;
        for (let k = 0; k < 8; k++) {
          const t0 = k / 8, t1 = (k + 1) / 8, y = t => a.y + 7.15 + (b.y - a.y) * t - Math.sin(t * PI) * 0.8;
          pts.push(a.x + (b.x - a.x) * t0 + ox, y(t0), a.z + (b.z - a.z) * t0 + oz, a.x + (b.x - a.x) * t1 + ox, y(t1), a.z + (b.z - a.z) * t1 + oz);
        }
      }
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    group.add(new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0x222222 })));
  }

  // ── 참호(어두운 흙 띠 + 양옆 흙더미)·물웅덩이·흙더미 (장식) ──
  {
    const dirtMat = std({ color: 0x3d3125, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 });
    const moundPos = [];
    for (const tr of map.trenches || []) {
      const pos = [], idx = [];
      const pts = [];
      for (let i = 1; i < tr.length; i++) { const [x1, z1] = tr[i - 1], [x2, z2] = tr[i], n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 1.5); for (let k = i === 1 ? 0 : 1; k <= n; k++) pts.push([x1 + (x2 - x1) * k / n, z1 + (z2 - z1) * k / n]); }
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
        for (const sd of [-1, 1]) { const x = p[0] - tz * sd * 0.9, z = p[1] + tx * sd * 0.9; pos.push(x, H(x, z) + 0.05, z); if (i % 2 === 0) moundPos.push([p[0] - tz * sd * 1.8, p[1] + tx * sd * 1.8]); }
        if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
      });
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      group.add(shadowy(new T.Mesh(geo, dirtMat), false));
    }
    for (let i = 0; i < (map.mounds || 0); i++) moundPos.push([(R() * 2 - 1) * 370, (R() * 2 - 1) * 370]);
    const mm = instOf(new T.IcosahedronGeometry(1, 1), std({ color: 0x5a4a36, flatShading: true }), moundPos.length);
    const m = new T.Matrix4(), q = new T.Quaternion(), sv = new T.Vector3(), p = new T.Vector3();
    moundPos.forEach(([x, z], i) => { const sc = 0.8 + R() * 0.8; m.compose(p.set(x, H(x, z) - 0.2, z), q.setFromAxisAngle(new T.Vector3(0, 1, 0), R() * 6), sv.set(sc * 1.2, sc * 0.45, sc)); mm.setMatrixAt(i, m); });
    // 물웅덩이: 도로 위 무작위 (어둡고 매끄러워 하늘을 반사하는 느낌)
    const water = std({ color: 0x2c343a, roughness: 0.05, metalness: 0.35, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -6 });
    const disc = new T.CircleGeometry(1, 20).rotateX(-PI / 2);
    for (let i = 0; i < (map.puddles || 0) && roadSegs.length; i++) {
      const [ax, az, bx, bz] = roadSegs[Math.floor(R() * roadSegs.length)], t = R(), x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const pd = new T.Mesh(disc, water); pd.position.set(x, H(x, z) + 0.1, z); pd.scale.set(1 + R() * 1.6, 1, 0.6 + R() * 0.8); pd.rotation.y = R() * 3; pd.receiveShadow = true; pd.renderOrder = 2;
      group.add(pd);
    }
  }

  // ── 풀 (수만 개, 충돌 없음) ──
  if (!utils.low) {
    const blade = merge(utils, [[new T.PlaneGeometry(1, 0.7), 0, 0.35, 0], [new T.PlaneGeometry(1, 0.7), 0, 0.35, 0, 0, PI / 2, 0]]);
    const mat = std({ map: TEX.grass(), alphaTest: 0.45, side: T.DoubleSide, roughness: 1 });
    const n = env.grassN ?? 24000, mesh = instOf(blade, mat, n, false);
    const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), up = new T.Vector3(0, 1, 0);
    const solid = game.obstacles.filter(o => !['tree', 'bush'].includes(o.kind));
    let k = 0;
    for (let tries = 0; k < n && tries < n * 3; tries++) {
      const x = (R() * 2 - 1) * 398, z = (R() * 2 - 1) * 398;
      if (roadEdge(x, z) < 0.5 || Math.hypot(x, z) < 24) continue;
      const f = fieldAt(x, z);
      if (f && f.type === 'plowed' && R() < 0.9) continue;
      if (solid.some(o => Math.abs(o.x - x) < o.r && Math.abs(o.z - z) < o.r)) continue;
      const wheat = f && f.type === 'wheat', sc = 0.6 + R() * 0.8;
      m.compose(p.set(x, H(x, z) - 0.05, z), q.setFromAxisAngle(up, R() * PI), s.set(sc, sc * (wheat ? 1.6 : 1), sc));
      mesh.setMatrixAt(k, m);
      mesh.setColorAt(k, wheat ? col.setHSL(0.12, 0.45, 0.55 + R() * 0.1) : foliage(col.setHSL(0.2 + R() * 0.08, 0.45, 0.28 + R() * 0.12)));
      k++;
    }
    mesh.count = k;
  }

  // ── 맵 바깥 숲 (경계가 비어 보이지 않게, 충돌 없음) ──
  {
    const n = env.edgeTrees ?? 900, trunk = instOf(pineGeos[0], barkMat, n, false), c1 = instOf(pineGeos[1], leafMat, n, false), c2 = instOf(pineGeos[2], leafMat, n, false);
    const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), up = new T.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) {
      let x, z;
      do { x = (R() * 2 - 1) * 495; z = (R() * 2 - 1) * 495; } while (Math.max(Math.abs(x), Math.abs(z)) < 408);
      const sc = 0.9 + R() * 0.7;
      m.compose(p.set(x, H(x, z) - 0.2, z), q.setFromAxisAngle(up, R() * 6), s.set(sc, sc, sc));
      for (const mm of [trunk, c1, c2]) mm.setMatrixAt(i, m);
      foliage(col.setHSL(0.27 + R() * 0.05, 0.35, 0.13 + R() * 0.06)); c1.setColorAt(i, col); c2.setColorAt(i, col);
    }
  }

  // ── 건물 (부품을 만든 뒤 재질별로 병합) ──
  const bg = new T.Group();
  const M = {
    plaster: std({ map: TEX.plaster(0.25, 0.25) }), stone: std({ map: TEX.stone(0.35, 0.35) }), planks: std({ map: TEX.planks(0.3, 0.3) }),
    roof: std({ map: TEX.roof(0.3, 0.3) }), slate: std({ map: TEX.slate(0.4, 0.4) }), dark: std({ color: 0x1b1a18 }),
    frame: std({ color: 0xd8d0bc }), shutter: std({ color: 0x41594a }), door: std({ color: 0x4f3523 }), beam: std({ color: 0x2a221c }),
  };
  const gable = (w, h, d) => { const s = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, h)]); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); };
  function addBuilding(o, parts) {
    const b = new T.Group();
    for (const [geo, mat, x = 0, y = 0, z = 0, ry = 0] of parts) { const mesh = new T.Mesh(geo, mat); mesh.position.set(x, y, z); mesh.rotation.y = ry; b.add(mesh); }
    b.position.set(o.x, o.y, o.z); b.rotation.y = o.rot; b.updateMatrixWorld(true);
    for (const c of [...b.children]) { c.applyMatrix4(b.matrix); bg.add(c); }
  }
  // 벽면에 창문·덧문 배치 (face: 0=+z, 1=-z, 2=+x, 3=-x)
  function windows(parts, w, d, y, face, n, shutters = true) {
    const along = face < 2 ? w : d;
    for (let i = 0; i < n; i++) {
      const u = -along / 2 + along * (i + 0.5) / n, out = (face < 2 ? d : w) / 2 + 0.04;
      const [x, z, ry] = face === 0 ? [u, out, 0] : face === 1 ? [u, -out, PI] : face === 2 ? [out, u, PI / 2] : [-out, u, -PI / 2];
      parts.push([new T.BoxGeometry(1.1, 1.3, 0.08), M.frame, x, y, z, ry], [new T.BoxGeometry(0.9, 1.1, 0.1), M.dark, x * 1.003, y, z * 1.003, ry]);
      if (shutters) for (const sd of [-1, 1]) {
        const ox = Math.cos(ry) * sd * 0.85, oz = -Math.sin(ry) * sd * 0.85;
        parts.push([new T.BoxGeometry(0.55, 1.25, 0.06), M.shutter, x + ox, y, z + oz, ry]);
      }
    }
  }
  for (const o of game.obstacles) {
    const parts = [];
    if (o.kind === 'house') {
      const wh = o.h * 0.6, rh = o.h - wh;
      parts.push([new T.BoxGeometry(o.w, wh + 2, o.d), M.plaster, 0, wh / 2 - 1, 0]);
      parts.push([gable(o.w + 0.8, rh, o.d + 0.8), M.roof, 0, wh, 0]);
      parts.push([new T.BoxGeometry(0.8, 2.2, 0.8), M.stone, o.w * 0.25, wh + rh * 0.7, -o.d * 0.2]);                 // 굴뚝
      parts.push([new T.BoxGeometry(1.2, 2.1, 0.1), M.door, 0.8, 1.05, o.d / 2 + 0.05], [new T.BoxGeometry(1.5, 0.15, 0.4), M.stone, 0.8, 0.07, o.d / 2 + 0.25]);
      windows(parts, o.w, o.d, wh * 0.62, 0, 1); windows(parts, o.w, o.d, wh * 0.62, 1, 2);
      windows(parts, o.w, o.d, wh * 0.62, 2, Math.max(1, Math.floor(o.d / 3.5))); windows(parts, o.w, o.d, wh * 0.62, 3, Math.max(1, Math.floor(o.d / 3.5)));
      parts.push([new T.BoxGeometry(o.w + 0.1, 0.5, o.d + 0.1), M.stone, 0, 0.1, 0]);                                     // 기단
    } else if (o.kind === 'barn') {
      const wh = o.h * 0.55, rh = o.h - wh;
      parts.push([new T.BoxGeometry(o.w, wh + 2, o.d), M.planks, 0, wh / 2 - 1, 0], [gable(o.w + 1, rh, o.d + 1), M.slate, 0, wh, 0]);
      parts.push([new T.BoxGeometry(3.6, 3.8, 0.12), M.door, 0, 1.9, o.d / 2 + 0.06], [new T.BoxGeometry(0.15, 3.8, 0.14), M.beam, 0, 1.9, o.d / 2 + 0.08]);
      windows(parts, o.w, o.d, wh * 0.75, 2, 2, false); windows(parts, o.w, o.d, wh * 0.75, 3, 2, false);
    } else if (o.kind === 'church') {
      const wh = 7, rh = 4.5;
      parts.push([new T.BoxGeometry(o.w, wh + 2, o.d), M.stone, 0, wh / 2 - 1, 0], [gable(o.w + 0.8, rh, o.d + 0.6), M.slate, 0, wh, 0]);
      parts.push([new T.BoxGeometry(5, 16, 5), M.stone, 0, 7, o.d / 2 + 2.3], [new T.ConeGeometry(3.6, 7, 4).rotateY(PI / 4), M.slate, 0, 18.5, o.d / 2 + 2.3]);
      parts.push([new T.CylinderGeometry(0.9, 0.9, 0.15, 20).rotateX(PI / 2), M.frame, 0, 12, o.d / 2 + 4.85]);           // 시계
      parts.push([new T.BoxGeometry(1.8, 3.2, 0.12), M.door, 0, 1.6, o.d / 2 + 4.82]);
      for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) parts.push([new T.BoxGeometry(0.12, 3, 1.2), M.dark, sd * (o.w / 2 + 0.04), 3.8, -o.d / 2 + 3 + i * (o.d - 6) / 3]);
      for (let i = 0; i < 4; i++) parts.push([new T.BoxGeometry(0.7, 0.7, 0.7), M.stone, (i % 2 ? 1 : -1) * 2.2, 10.5 + (i > 1 ? 4 : 0), o.d / 2 + 0.2]); // 탑 모서리 장식
    } else if (o.kind === 'ruin') {
      // 무너진 공장: 높이가 들쭉날쭉한 벽 + 잔해 + 그을린 들보
      for (const [face, len] of [[0, o.w], [1, o.w], [2, o.d], [3, o.d]]) {
        const n = 5;
        for (let i = 0; i < n; i++) {
          if (R() < 0.18) continue;
          const hgt = 1 + R() * 5, u = -len / 2 + len * (i + 0.5) / n, out = (face < 2 ? o.d : o.w) / 2;
          const [x, z] = face === 0 ? [u, out] : face === 1 ? [u, -out] : face === 2 ? [out, u] : [-out, u];
          parts.push([new T.BoxGeometry(face < 2 ? len / n : 0.5, hgt + 1, face < 2 ? 0.5 : len / n), M.stone, x, (hgt - 1) / 2, z]);
        }
      }
      for (let i = 0; i < 14; i++) parts.push([new T.IcosahedronGeometry(0.6 + R() * 1.2, 0), M.stone, (R() - 0.5) * o.w * 0.8, 0.2, (R() - 0.5) * o.d * 0.8]);
      for (let i = 0; i < 4; i++) { const g = new T.CylinderGeometry(0.15, 0.15, 6, 6).rotateZ(1.1 + R() * 0.6); parts.push([g, M.beam, (R() - 0.5) * o.w * 0.6, 1.5, (R() - 0.5) * o.d * 0.6, R() * 3]); }
    }
    if (parts.length) addBuilding(o, parts);
  }
  if (root.TankModels && root.TankModels.bake) root.TankModels.bake(bg, utils);
  bg.traverse(o => { if (o.isMesh) shadowy(o); });
  group.add(bg);

  // ── 전차 잔해 (타 버린 전차 모델) ──
  const wrecks = [];
  for (const o of game.obstacles) {
    if (o.kind !== 'wreck' || !root.TankModels) continue;
    const type = o.tank || 'sherman', d = window.Sim.TANKS[type];
    const w = root.TankModels.build(T, utils, type, d);
    for (const m of w.mats) m.color.multiplyScalar(0.18);
    w.turret.rotation.y = R() * 2 - 1; w.gun.rotation.x = 0.12;
    w.root.position.set(o.x, o.y - 0.15, o.z); w.root.rotation.set((R() - 0.5) * 0.12, o.rot, (R() - 0.5) * 0.12);
    group.add(w.root);
    wrecks.push({ x: o.x, y: o.y + 2, z: o.z });
  }

  return { group, inst, wrecks, roadSegs, craters, fieldAt };
}

// 장애물 하나의 인스턴스 행렬 (서 있음 / 쓰러짐)
const _m = () => ({ m: new T.Matrix4(), q: new T.Quaternion(), t: new T.Quaternion(), s: new T.Vector3(), p: new T.Vector3(), up: new T.Vector3(0, 1, 0) });
let tmp = null;
function setInst(o, fallen, inst) {
  const meshes = inst[o.instKey];
  if (!meshes) return;
  tmp ||= _m();
  const { m, q, t, s, p, up } = tmp;
  const k = o.kind, sz = o.s || 1;
  q.setFromAxisAngle(up, o.rot || 0);
  s.set(sz, sz, sz);
  if (k === 'rock') s.set(sz, sz * 0.7, sz);
  if (k === 'wall' || k === 'fence') s.set(1, 1, (o.len || 1.4) * 1.03);
  let y = o.y - (k === 'tree' ? 0.2 : 0);
  if (fallen) {
    const tip = new T.Vector3(Math.cos(o.fallDir), 0, -Math.sin(o.fallDir));
    if (k === 'tree' || k === 'pole' || k === 'fence' || k === 'sign') q.premultiply(t.setFromAxisAngle(tip, k === 'fence' ? 1.5 : 1.45));
    else if (k === 'wall') { s.y *= 0.3; s.x *= 1.8; y -= 0.1; }
    else if (k === 'bush') s.y *= 0.25;
    else if (k === 'hay' || k === 'sandbag') s.y *= 0.45;
    else { s.y *= 0.25; s.x *= 1.2; s.z *= 1.2; }
  }
  m.compose(p.set(o.x, y, o.z), q, s);
  for (const mesh of meshes) { mesh.setMatrixAt(o.inst, m); mesh.instanceMatrix.needsUpdate = true; }
}

root.WorldBuilder = { build, setInst };
})(window);
