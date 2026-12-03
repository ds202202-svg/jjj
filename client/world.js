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
    const grass = C(env.grass), dry = C(env.dry), dirt = C(env.dirt), wheat = C(0xb39a55), plowed = C(0x5a4632), meadow = C(0x6c7c3e), road = C(env.road ?? 0x76654a), cob = C(0x7d776a), burnt = C(0x2f2924), mud = C(0x4d4a44), wadi = C(env.wadi ?? 0x8a5a3a), c = new T.Color();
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
      if (Math.hypot(x, z) < 26 && !(map.terrain.channels || []).length) c.lerp(cob, 0.6);
      for (const ch of map.terrain.channels || []) {   // 수로 바닥: 협곡은 붉은 바위·자갈색, 강가는 젖은 흙
        const cut = window.Sim.channelCut(ch, map.bridges, x, z);
        if (cut > 0.3 && ch.depth < 8) c.lerp(ch.water ? mud : wadi, Math.min(0.85, cut / ch.depth));
      }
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

  // ── 강물 (수로를 따라 띠) + 돌다리 ──
  for (const c of map.terrain.channels || []) {
    if (!c.water) continue;
    const pts = [];
    for (let i = 1; i < c.pts.length; i++) { const [x1, z1] = c.pts[i - 1], [x2, z2] = c.pts[i], n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 3); for (let k = i === 1 ? 0 : 1; k <= n; k++) pts.push([x1 + (x2 - x1) * k / n, z1 + (z2 - z1) * k / n]); }
    const pos = [], uv = [], idx = [];
    let s = 0, lastY = null;
    const nearBridge = (x, z) => (map.bridges || []).some(b => { const a = window.Sim.bridgeAxis(b); return distSeg(x, z, ...a) < b.w / 2 + 9; });
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      if (i) s += 3;
      const y = lastY != null && nearBridge(p[0], p[1]) ? lastY : (lastY = H(p[0], p[1]) + c.depth * 0.55);   // 다리 밑은 앞 수면 높이 유지
      for (const sd of [-1, 1]) { pos.push(p[0] - tz * sd * (c.w / 2 + 2.5), y, p[1] + tx * sd * (c.w / 2 + 2.5)); uv.push(sd < 0 ? 0 : 1, s / 20); }
      if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const wt = tex(env.ice ? 'ice' : 'water', 128, 256, (g, w, h, R) => {
      g.fillStyle = env.ice ? '#7f97a4' : '#3f5560'; g.fillRect(0, 0, w, h);
      if (env.ice) { g.strokeStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 40; i++) { g.lineWidth = 0.5 + R(); g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo(x += (R() - 0.5) * 40, y += (R() - 0.5) * 40); g.stroke(); }
        for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(70,95,110,.35)'; g.beginPath(); g.ellipse(R() * w, R() * h, 6 + R() * 18, 4 + R() * 10, R() * 3, 0, 7); g.fill(); } }   // 얼음 금·녹은 자리
      else for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(255,255,255,${0.05 + R() * 0.12})`; g.fillRect(R() * w, R() * h, 6 + R() * 18, 1); }   // 물결
    });
    const wm = new T.Mesh(geo, std({ map: wt, color: 0xffffff, roughness: env.ice ? 0.25 : 0.08, metalness: env.ice ? 0.1 : 0.3, transparent: true, opacity: env.ice ? 0.96 : 0.88 }));
    wm.receiveShadow = true; group.add(wm);
  }
  for (const b of map.bridges || []) {
    const y = H(b.x, b.z), deep = 5.2, archR = Math.min(4.2, b.len / 5);
    const sh = new T.Shape([new T.Vector2(-b.len / 2, -deep), new T.Vector2(b.len / 2, -deep), new T.Vector2(b.len / 2, 0.35), new T.Vector2(-b.len / 2, 0.35)]);
    const hole = new T.Path(); hole.absarc(0, -deep, archR, 0, PI, false); sh.holes.push(hole);                                   // 가운데 아치
    const side = new T.ExtrudeGeometry(sh, { depth: b.w, bevelEnabled: false }).translate(0, 0, -b.w / 2).rotateY(PI / 2);
    const bm = new T.Mesh(side, std({ map: TEX.stone(0.25, 0.25) }));
    bm.position.set(b.x, y, b.z); bm.rotation.y = b.rot; shadowy(bm); group.add(bm);
    const deck = new T.Mesh(new T.BoxGeometry(b.w - 1, 0.1, b.len), std({ map: TEX.road(), transparent: true, roughness: 1 }));   // 바퀴 자국 난 노면
    deck.position.set(b.x, y + 0.4, b.z); deck.rotation.y = b.rot; deck.receiveShadow = true; group.add(deck);
  }

  // ── 인스턴싱 도우미 ──
  const instOf = (geo, mat, n, cast = true) => { const m = shadowy(new T.InstancedMesh(geo, mat, Math.max(1, n)), cast); m.count = n; group.add(m); return m; };
  const kinds = {};
  for (const o of game.obstacles) {
    const key = o.kind === 'tree' ? 'tree_' + (o.leaf || 'pine') + '_' + ((o.i ?? 0) % 3) : o.kind === 'soldier' ? `soldier_${o.side || 0}_${o.pose || 0}` : o.kind;   // 나무: 종마다 모양 3가지, 병사: 진영·자세별
    (kinds[key] ||= []).push(o);
    o.instKey = key; o.inst = kinds[key].length - 1;
  }
  const N = k => (kinds[k] || []).length;
  const leafMat = std({ color: 0xffffff, roughness: 1, side: T.DoubleSide });
  const barkMat = std({ color: 0xffffff, roughness: 1 });   // 줄기 색은 인스턴스마다 (자작나무는 흰색)
  const pineGeos = [new T.CylinderGeometry(0.22, 0.34, 4, 6).translate(0, 2, 0), new T.ConeGeometry(2.4, 5.5, 8).translate(0, 5.5, 0), new T.ConeGeometry(1.7, 4.2, 8).translate(0, 8.2, 0)];
  // ── 사실적인 나무: 층층이 처진 가지(침엽수) / 굵은 가지 + 잎 뭉치 여러 개(활엽수) ──
  const wob = (a, ph, k = 1) => Math.sin(a * 3 + ph) * 0.5 + Math.sin(a * 5 + ph * 2.3) * 0.3 * k + Math.sin(a * 8 + ph * 0.7) * 0.2;
  const nz = (x, y, z, ph) => Math.sin(x * 1.7 + ph) * Math.sin(y * 1.9 + ph * 1.3) * Math.sin(z * 2.1 + ph * 0.7) + 0.5 * Math.sin(x * 3.9 + y * 3.1 - z * 2.7 + ph);
  const lumpy = (r, ph, amt = 0.28) => {                // 표면이 울퉁불퉁한 잎 뭉치
    const g = new T.IcosahedronGeometry(r, 2), P = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = v.clone().normalize(); v.addScaledVector(n, nz(n.x * 2, n.y * 2, n.z * 2, ph) * r * amt); P.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g;
  };
  const tier = (r, h, y, ph, droop) => {               // 끝이 들쭉날쭉하고 아래로 처진 침엽수 가지 한 층
    const g = new T.ConeGeometry(r, h, 14, 3, true), P = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); const a = Math.atan2(v.z, v.x), t = (h / 2 - v.y) / h;   // t: 0 꼭대기 → 1 아래 끝
      const k = 1 + wob(a, ph) * 0.32 * t; v.x *= k; v.z *= k; v.y -= droop * t * t * (0.7 + 0.3 * wob(a, ph + 1));
      P.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); return g.translate(0, y, 0);
  };
  const branch = (len, r, x, y, z, tilt, yaw) => [new T.CylinderGeometry(r * 0.45, r, len, 6).translate(0, len / 2, 0), x, y, z, tilt * Math.cos(yaw), 0, -tilt * Math.sin(yaw)];
  function makeTree(kind, v) {
    const TR = rng(kind.length * 131 + v * 17 + 5), bark = [], leaf = [];
    if (kind === 'palm') {   // 야자수: 휘어진 마디 줄기 + 늘어진 잎
      const H = 6.5 + v * 0.8, lean = 0.12 + v * 0.06; let px = 0, py = 0;
      for (let i = 0; i < 8; i++) { const t = i / 8, nx = Math.sin(t * 1.4) * lean * H * 0.4, ny = (i + 1) / 8 * H; bark.push([new T.CylinderGeometry(0.17 - t * 0.05, 0.22 - t * 0.05, Math.hypot(nx - px, H / 8) + 0.05, 8), (px + nx) / 2, (py + ny) / 2, 0, 0, 0, -Math.atan2(nx - px, H / 8)]); bark.push([new T.TorusGeometry(0.2 - t * 0.05, 0.03, 4, 10), nx, ny, 0, PI / 2]); px = nx; py = ny; }
      for (let k = 0; k < 9; k++) {
        const a = k / 9 * PI * 2 + TR() * 0.3, g = new T.PlaneGeometry(0.75, 3.4, 1, 6), P = g.attributes.position;
        for (let j = 0; j < P.count; j++) { const yy = P.getY(j) + 1.7, t = yy / 3.4; P.setXYZ(j, P.getX(j) * Math.sin(t * PI) * 1.2, -t * t * 1.6, yy); }
        g.computeVertexNormals(); leaf.push([g, px, py, 0, -0.35, a, 0]);
      }
      leaf.push([lumpy(0.35, TR() * 6), px, py - 0.1, 0]);   // 열매 뭉치
    } else if (kind === 'pine') {
      const H = 9.5 + v * 0.9, n = 6 + v;
      bark.push([new T.CylinderGeometry(0.12, 0.34, H, 7).translate(0, H / 2, 0)]);
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), r = 2.7 * (1 - t) ** 0.9 + 0.45, y = 2.4 + t * (H - 2.6);
        leaf.push([tier(r, 1.9 + (1 - t) * 1.4, y, TR() * 6, 0.55 + 0.4 * (1 - t)), (TR() - 0.5) * 0.25, 0, (TR() - 0.5) * 0.25, 0, TR() * 6]);
      }
      for (let i = 0; i < 4; i++) bark.push(branch(1.3, 0.07, 0, 1.6 + i * 0.5, 0, 1.9, TR() * 6));   // 아래쪽 마른 가지
    } else {
      const fruit = kind === 'fruit', birch = kind === 'oak' && v === 2;
      const H = fruit ? 2.6 : birch ? 6.5 : 4.2 + v * 0.5, rT = birch ? 0.2 : fruit ? 0.26 : 0.4;
      bark.push([new T.CylinderGeometry(rT * 0.6, rT, H, 8).translate(0, H / 2, 0), 0, 0, 0, (TR() - 0.5) * 0.08, 0, (TR() - 0.5) * 0.08]);
      bark.push([new T.CylinderGeometry(rT * 1.05, rT * 1.5, 0.6, 8).translate(0, 0.3, 0)]);   // 밑동 뿌리 퍼짐
      const nb = birch ? 3 : 4 + v, tips = [];
      for (let i = 0; i < nb; i++) {
        const yaw = i / nb * 6.28 + TR() * 0.8, tilt = (birch ? 0.35 : fruit ? 0.95 : 0.7) + TR() * 0.35, len = (birch ? 2.2 : fruit ? 2.4 : 3.2) + TR() * 1.2, y0 = H * (0.75 + TR() * 0.2);
        bark.push(branch(len, rT * 0.55, 0, y0, 0, tilt, yaw));
        tips[i] = [Math.sin(tilt) * Math.sin(yaw) * len, y0 + Math.cos(tilt) * len, Math.sin(tilt) * Math.cos(yaw) * len];
      }
      tips.push([0, H + (birch ? 2.4 : 1.6), 0]);
      for (const [x, y, z] of tips) {
        const k = birch ? 2 : 3;
        for (let j = 0; j < k; j++) {
          const r = (birch ? 1.0 : fruit ? 1.25 : 1.55) * (0.75 + TR() * 0.5);
          leaf.push([lumpy(1, TR() * 6), x + (TR() - 0.5) * 1.6, y + (TR() - 0.3) * 1.2, z + (TR() - 0.5) * 1.6, 0, TR() * 6, 0, r, r * (birch ? 1.35 : 0.85), r]);
        }
      }
    }
    return [merge(utils, bark), merge(utils, leaf)];
  }
  // ── 보병·대전차포 (정점 색으로 한 덩어리) ──
  function mergeC(parts) {   // [geo, color, pos, quat, scale]
    return utils.mergeGeometries(parts.map(([g, c, p, q, sc]) => {
      const gg = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(new T.Matrix4().compose(p, q || new T.Quaternion(), sc || new T.Vector3(1, 1, 1)));
      for (const k of Object.keys(gg.attributes)) if (!['position', 'normal'].includes(k)) gg.deleteAttribute(k);
      const cc = new T.Color(c), n = gg.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) a.set([cc.r, cc.g, cc.b], i * 3);
      gg.setAttribute('color', new T.BufferAttribute(a, 3)); return gg;
    }), false);
  }
  const V = (x, y, z) => new T.Vector3(x, y, z), UPV = V(0, 1, 0);
  function soldierGeo(side, pose) {
    const P = [], U = side ? 0x5d6256 : 0x5a5838, Ud = side ? 0x464a42 : 0x45432b, SK = 0xc99a74, BOOT = 0x2a2018, WEB = side ? 0x2f2a22 : 0x7a6a45, HEL = side ? 0x4d5249 : 0x4f5232, WOOD = 0x5a3b22, MET = 0x222222;
    const part = (g, c, p, q, sc) => P.push([g, c, p, q, sc]);
    const limb = (a, b, r, c, r2 = r) => { const d = b.clone().sub(a), L = d.length(); part(new T.CylinderGeometry(r2, r, L, 7), c, a.clone().addScaledVector(d, 0.5), new T.Quaternion().setFromUnitVectors(UPV, d.normalize())); part(new T.SphereGeometry(r2 * 1.05, 7, 5), c, b); };
    const kneel = pose === 2, dy = kneel ? -0.45 : 0, aim = pose === 1 || pose === 2;
    // 다리 (무릎 꿇기: 한쪽 무릎은 땅에)
    const legs = kneel ? [[V(-0.1, 0.55, 0), V(-0.1, 0.5, 0.45), V(-0.1, 0.06, 0.48)], [V(0.1, 0.55, 0), V(0.1, 0.09, 0.08), V(0.1, 0.1, -0.38)]]
      : [[V(-0.1, 0.95, 0), V(-0.1, 0.5, aim ? 0.08 : 0.02), V(-0.1, 0.08, aim ? 0.12 : 0)], [V(0.1, 0.95, 0), V(0.11, 0.5, -0.02), V(0.12, 0.08, aim ? -0.12 : 0)]];
    for (const [h, k, f] of legs) { limb(h, k, 0.075, U, 0.065); limb(k, f, 0.065, Ud, 0.055); part(new T.BoxGeometry(0.12, 0.1, 0.27), BOOT, f.clone().add(V(0, -0.02, 0.06))); }
    // 몸통·벨트·탄입대·배낭
    const ty = 0.95 + dy;
    part(new T.CylinderGeometry(0.19, 0.16, 0.6, 9).scale(1, 1, 0.68), U, V(0, ty + 0.3, aim ? 0.03 : 0), new T.Quaternion().setFromAxisAngle(V(1, 0, 0), aim ? 0.18 : 0));
    part(new T.CylinderGeometry(0.17, 0.17, 0.07, 9).scale(1, 1, 0.72), WEB, V(0, ty + 0.04, 0));
    for (const sx of [-0.09, 0.09]) part(new T.BoxGeometry(0.1, 0.09, 0.06), WEB, V(sx, ty + 0.06, 0.13));
    for (const sx of [-1, 1]) part(new T.BoxGeometry(0.045, 0.62, 0.02), WEB, V(sx * 0.08, ty + 0.32, 0.12), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), sx * 0.12));   // 멜빵
    part(new T.BoxGeometry(0.3, 0.32, 0.14), WEB, V(0, ty + 0.38, aim ? -0.12 : -0.16));
    part(new T.CylinderGeometry(0.05, 0.05, 0.26, 7), Ud, V(0, ty + 0.58, aim ? -0.12 : -0.16), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), PI / 2));   // 말아 둔 담요
    part(new T.CylinderGeometry(0.035, 0.035, 0.12, 6), WOOD, V(0.16, ty - 0.02, -0.08));   // 야전삽 자루
    // 머리·얼굴·헬멧
    const hy = ty + 0.72, hz = aim ? 0.12 : 0.02;
    part(new T.CylinderGeometry(0.05, 0.055, 0.1, 7), SK, V(0, hy - 0.11, hz * 0.7));
    part(new T.SphereGeometry(0.105, 10, 8).scale(0.92, 1.05, 1), SK, V(0, hy, hz));
    part(new T.SphereGeometry(0.022, 5, 4), SK, V(0, hy - 0.01, hz + 0.1));
    for (const sx of [-1, 1]) part(new T.SphereGeometry(0.013, 5, 4), 0x1a1410, V(sx * 0.035, hy + 0.02, hz + 0.09));
    if (side) {   // 독일식 철모: 옆·뒤가 내려온 모양
      part(new T.SphereGeometry(0.135, 12, 6, 0, PI * 2, 0, PI / 2), HEL, V(0, hy + 0.02, hz - 0.01));
      part(new T.CylinderGeometry(0.135, 0.16, 0.08, 12, 1, true), HEL, V(0, hy - 0.02, hz - 0.015));
    } else {      // 미군 M1 철모 + 테두리
      part(new T.SphereGeometry(0.135, 12, 6, 0, PI * 2, 0, PI / 2).scale(1, 0.9, 1.05), HEL, V(0, hy + 0.03, hz));
      part(new T.CylinderGeometry(0.155, 0.155, 0.015, 12), HEL, V(0, hy + 0.03, hz));
      part(new T.BoxGeometry(0.2, 0.01, 0.02), WEB, V(0, hy - 0.08, hz + 0.05));   // 턱끈
    }
    // 팔 + 소총
    const sh = [V(-0.2, ty + 0.55, aim ? 0.06 : 0), V(0.2, ty + 0.55, aim ? 0.06 : 0)];
    let hands, rifle;
    if (aim) { hands = [V(-0.04, ty + 0.48, 0.52), V(0.07, ty + 0.55, 0.16)]; rifle = [V(0.06, ty + 0.6, 0.0), V(-0.02, ty + 0.5, 1.05)]; }
    else if (pose === 3) { hands = [V(-0.06, hy - 0.02, hz + 0.2), V(0.06, hy - 0.02, hz + 0.2)]; rifle = [V(0.12, ty + 0.85, -0.2), V(-0.18, ty - 0.1, -0.2)]; }
    else { hands = [V(-0.24, ty + 0.05, 0.05), V(0.2, ty + 0.2, 0.18)]; rifle = [V(0.22, ty - 0.1, 0.12), V(0.17, ty + 0.95, 0.2)]; }
    hands.forEach((h, i) => { const el = sh[i].clone().lerp(h, 0.5).add(V((i ? 1 : -1) * 0.06, -0.12, -0.02)); limb(sh[i], el, 0.058, U, 0.05); limb(el, h, 0.05, U, 0.045); part(new T.SphereGeometry(0.04, 6, 5), SK, h); });
    { const d = rifle[1].clone().sub(rifle[0]), L = d.length(), q = new T.Quaternion().setFromUnitVectors(UPV, d.clone().normalize());
      part(new T.BoxGeometry(0.045, L * 0.72, 0.075), WOOD, rifle[0].clone().addScaledVector(d, 0.36), q);
      part(new T.CylinderGeometry(0.014, 0.014, L * 0.32, 5), MET, rifle[0].clone().addScaledVector(d, 0.84), q);
      part(new T.BoxGeometry(0.035, 0.14, 0.05), MET, rifle[0].clone().addScaledVector(d, 0.5), q); }
    if (pose === 3) part(new T.BoxGeometry(0.14, 0.06, 0.12), MET, V(0, hy - 0.0, hz + 0.16));   // 쌍안경
    return mergeC(P);
  }
  function atGunGeo() {
    const P = [], G = 0x6d6e58, D = 0x3a3a33, R0 = 0x1c1c1a, part = (g, c, p, q) => P.push([g, c, p, q]);
    part(new T.BoxGeometry(1.9, 1.05, 0.05), G, V(0, 0.95, 0.35), new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.15));       // 방패
    part(new T.BoxGeometry(0.5, 0.35, 0.06), G, V(-0.55, 1.6, 0.42), new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.15));
    part(new T.CylinderGeometry(0.05, 0.06, 2.9, 10).rotateX(PI / 2), D, V(0, 1.0, 1.6));                                          // 포신
    part(new T.CylinderGeometry(0.09, 0.09, 0.3, 10).rotateX(PI / 2), D, V(0, 1.0, 3.0));                                          // 포구 제퇴기
    part(new T.CylinderGeometry(0.11, 0.11, 1.2, 10).rotateX(PI / 2), G, V(0, 0.92, 0.2));                                         // 주퇴복좌기
    part(new T.BoxGeometry(0.4, 0.3, 0.6), G, V(0, 0.8, 0.0));
    for (const sx of [-1, 1]) {
      part(new T.CylinderGeometry(0.42, 0.42, 0.18, 16).rotateZ(PI / 2), R0, V(sx * 0.82, 0.42, 0.15));
      part(new T.CylinderGeometry(0.22, 0.22, 0.2, 10).rotateZ(PI / 2), G, V(sx * 0.82, 0.42, 0.15));
      part(new T.BoxGeometry(0.12, 0.12, 2.4), G, V(sx * 0.55, 0.32, -1.2), new T.Quaternion().setFromEuler(new T.Euler(-0.18, sx * 0.32, 0)));   // 가랑이 포가
      part(new T.BoxGeometry(0.3, 0.06, 0.2), D, V(sx * 0.92, 0.08, -2.25));
    }
    for (let i = 0; i < 3; i++) part(new T.CylinderGeometry(0.06, 0.06, 0.5, 8).rotateX(PI / 2), 0x8a6a30, V(1.3 + i * 0.13, 0.06, -0.6 + i * 0.05));   // 탄피 상자 옆 포탄
    part(new T.BoxGeometry(0.5, 0.3, 0.8), 0x4a5030, V(1.35, 0.15, 0.3));
    return mergeC(P);
  }
  const vcMat = std({ vertexColors: true, roughness: 0.9 });
  const treeGeos = {};
  for (const kind of ['pine', 'oak', 'fruit']) for (let v = 0; v < 3; v++) treeGeos[kind + '_' + v] = makeTree(env.foliage === 'dry' && kind === 'fruit' ? 'palm' : kind, v);   // 사막 과수원 = 오아시스 야자수
  const gableGeo = (w, h, d) => new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, h)]), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
  const fenceGeo = merge(utils, [[new T.BoxGeometry(0.12, 1.25, 0.12), 0, 0.62, -0.5], [new T.BoxGeometry(0.06, 0.1, 1), 0, 0.5, 0], [new T.BoxGeometry(0.06, 0.1, 1), 0, 0.95, 0]]);
  const poleGeo = merge(utils, [[new T.CylinderGeometry(0.1, 0.14, 7.5, 7), 0, 3.75, 0], [new T.BoxGeometry(1.8, 0.1, 0.1), 0, 7.0, 0, 0, PI / 2, 0], [new T.CylinderGeometry(0.05, 0.05, 0.2, 6), 0, 7.15, 0.75], [new T.CylinderGeometry(0.05, 0.05, 0.2, 6), 0, 7.15, -0.75]]);
  const bagGeo = merge(utils, [[new T.IcosahedronGeometry(1, 1), 0, 0.2, -0.45, 0, 0, 0, 0.5, 0.22, 0.42], [new T.IcosahedronGeometry(1, 1), 0, 0.2, 0.45, 0, 0, 0, 0.5, 0.22, 0.42], [new T.IcosahedronGeometry(1, 1), 0, 0.6, 0, 0, 0, 0, 0.5, 0.22, 0.42]]);
  const barrelGeo = merge(utils, [[new T.CylinderGeometry(0.3, 0.3, 0.9, 12), 0, 0.45, 0], [new T.TorusGeometry(0.31, 0.025, 4, 14), 0, 0.2, 0, PI / 2], [new T.TorusGeometry(0.31, 0.025, 4, 14), 0, 0.7, 0, PI / 2]]);
  const inst = {
    ...Object.fromEntries(Object.entries(treeGeos).map(([k, [b, l]]) => ['tree_' + k, [instOf(b, barkMat, N('tree_' + k)), instOf(l, leafMat, N('tree_' + k))]])),
    ...Object.fromEntries([0, 1].flatMap(sd => [0, 1, 2, 3].map(ps => [`soldier_${sd}_${ps}`, [instOf(soldierGeo(sd, ps), vcMat, N(`soldier_${sd}_${ps}`))]]))),
    gun: [instOf(atGunGeo(), vcMat, N('gun'))],
    logs: [instOf(merge(utils, [[0, -0.36, 0.28], [0, 0.36, 0.28], [0, -1.08, 0.28], [0, 1.08, 0.28], [0, 0, 0.88], [0, -0.72, 0.88], [0, 0.72, 0.88], [0, -0.36, 1.48], [0, 0.36, 1.48]].map(([_, x, y], i) => [new T.CylinderGeometry(0.3 + (i % 3) * 0.02, 0.32, 3.6 + (i % 2) * 0.5, 10), x, y * 0.86, (i % 3 - 1) * 0.15, PI / 2, 0, 0])), std({ map: TEX.planks(0.4, 0.4), color: 0xd8b48a }), N('logs'))],
    bush: [instOf(merge(utils, [[lumpy(1, 1.3, 0.35), 0, 0.75, 0, 0, 0, 0, 1.2, 0.9, 1.1], [lumpy(1, 2.1, 0.35), 0.8, 0.6, 0.3, 0, 1, 0, 0.9, 0.75, 0.9], [lumpy(1, 3.7, 0.35), -0.75, 0.55, -0.25, 0, 2, 0, 0.95, 0.7, 0.85], [lumpy(1, 4.4, 0.35), 0.1, 1.25, -0.2, 0, 0, 0, 0.75, 0.6, 0.75]]), leafMat, N('bush'))],
    rock: [instOf(new T.IcosahedronGeometry(1, 0), std({ color: 0x77736a, flatShading: true }), N('rock'))],
    wall: [instOf(new T.BoxGeometry(0.6, 1.25, 1).translate(0, 0.55, 0), std({ map: TEX.stone(0.5, 0.6), color: 0xffffff }), N('wall'))],
    fence: [instOf(fenceGeo, std({ map: TEX.planks(0.3, 0.3), color: 0xbfb5a0 }), N('fence'))],
    hay: [instOf(new T.CylinderGeometry(0.85, 0.85, 1.3, 18).rotateZ(PI / 2).translate(0, 0.85, 0), std({ map: TEX.straw() }), N('hay'))],
    crate: [instOf(new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), std({ map: TEX.crate() }), N('crate'))],
    barrel: [instOf(barrelGeo, std({ color: 0xffffff, roughness: 0.7, metalness: 0.4 }), N('barrel'))],
    pole: [instOf(poleGeo, std({ map: TEX.planks(0.1, 1), color: 0x9a8a78 }), N('pole'))],
    sandbag: [instOf(bagGeo, std({ color: 0x9a8b62 }), N('sandbag'))],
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
      if (key.startsWith('tree_')) {
        const birch = key === 'tree_oak_2';
        inst[key][0].setColorAt(i, birch ? col.setHSL(0.1, 0.06, 0.78 + R() * 0.1) : col.setHSL(0.07 + R() * 0.03, 0.3, 0.17 + R() * 0.06));
        if (key.startsWith('tree_pine')) tint(key, i, 0.27 + R() * 0.05, 0.35, 0.15 + R() * 0.07);
        else if (birch) tint(key, i, 0.18 + R() * 0.05, 0.5, 0.3 + R() * 0.08);
        else if (key.startsWith('tree_oak')) tint(key, i, 0.2 + R() * 0.07, 0.42, 0.2 + R() * 0.08);
        else tint(key, i, 0.2 + R() * 0.05, 0.5, 0.32 + R() * 0.08);
      }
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
      foliage(col.setHSL(0.27 + R() * 0.05, 0.35, 0.13 + R() * 0.06)); c1.setColorAt(i, col); c2.setColorAt(i, col); trunk.setColorAt(i, col.setHSL(0.07, 0.3, 0.17));
    }
  }

  // ── 건물 (부품을 만든 뒤 재질별로 병합) ──
  const bg = new T.Group();
  const M = {
    plaster: std({ map: TEX.plaster(0.25, 0.25) }), stone: std({ map: TEX.stone(0.35, 0.35) }), planks: std({ map: TEX.planks(0.3, 0.3) }),
    roof: std({ map: TEX.roof(0.3, 0.3) }), slate: std({ map: TEX.slate(0.4, 0.4) }), dark: std({ color: 0x1b1a18 }),
    frame: std({ color: 0xd8d0bc }), shutter: std({ color: 0x41594a }), door: std({ color: 0x4f3523 }), beam: std({ color: 0x2a221c }),
    roof2: std({ map: TEX.roof(0.3, 0.3), color: 0x9c8a7c }), plaster2: std({ map: TEX.plaster(0.25, 0.25), color: 0xd9c9a4 }), shutter2: std({ color: 0x6b3b2a }), glass: std({ color: 0x24303a, roughness: 0.25, metalness: 0.3 }),
  };
  const gable = (w, h, d) => { const s = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, h)]); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); };
  const buildings = {};   // 장애물 번호 → 건물 그룹 (피해·붕괴 연출용으로 건물마다 따로 둠)
  function addBuilding(o, parts) {
    const b = new T.Group();
    for (const [geo, mat, x = 0, y = 0, z = 0, ry = 0] of parts) { const mesh = new T.Mesh(geo, mat); mesh.position.set(x, y, z); mesh.rotation.y = ry; b.add(mesh); }
    if (root.TankModels && root.TankModels.bake) root.TankModels.bake(b, utils);   // 건물 하나 안에서 재질별 병합
    b.position.set(o.x, o.y, o.z); b.rotation.y = o.rot;
    bg.add(b); buildings[o.i] = b;
  }
  // 벽면에 창문·덧문 배치 (face: 0=+z, 1=-z, 2=+x, 3=-x)
  function windows(parts, w, d, y, face, n, shutters = true) {
    const along = face < 2 ? w : d;
    for (let i = 0; i < n; i++) {
      const u = -along / 2 + along * (i + 0.5) / n, out = (face < 2 ? d : w) / 2 + 0.04;
      const [x, z, ry] = face === 0 ? [u, out, 0] : face === 1 ? [u, -out, PI] : face === 2 ? [out, u, PI / 2] : [-out, u, -PI / 2];
      const nx = Math.sin(ry), nz2 = Math.cos(ry), at = (d, dy = 0) => [x + nx * d, y + dy, z + nz2 * d];
      parts.push([new T.BoxGeometry(1.1, 1.35, 0.08), M.frame, ...at(0), ry], [new T.BoxGeometry(0.88, 1.12, 0.06), M.glass, ...at(0.03), ry]);
      parts.push([new T.BoxGeometry(0.07, 1.12, 0.05), M.frame, ...at(0.06), ry], [new T.BoxGeometry(0.88, 0.07, 0.05), M.frame, ...at(0.06, 0.12), ry]);   // 창살
      parts.push([new T.BoxGeometry(1.3, 0.1, 0.28), M.stone, ...at(0.12, -0.72), ry]);                                                                // 창턱
      if (shutters) for (const sd of [-1, 1]) {
        const ox = Math.cos(ry) * sd * 0.85, oz = -Math.sin(ry) * sd * 0.85;
        parts.push([new T.BoxGeometry(0.55, 1.25, 0.06), shutters === 2 ? M.shutter2 : M.shutter, x + ox, y, z + oz, ry + sd * 0.25]);
      }
    }
  }
  for (const o of game.obstacles) {
    const parts = [];
    if (o.kind === 'house') {
      // 집마다 모양을 다르게: 0 박공 기와집 · 1 목조 골조(하프팀버) · 2 모임지붕 석조 · 3 2층 도시주택(지붕창)
      const HR = rng(o.i * 31 + 7), style = Math.floor(HR() * 4), wh = o.h * (style === 3 ? 0.68 : 0.6), rh = o.h - wh;
      const wallM = style === 2 ? M.stone : HR() < 0.5 ? M.plaster : M.plaster2, roofM = [M.roof, M.roof2, M.slate][Math.floor(HR() * 3)], sh = HR() < 0.5 ? 1 : 2;
      parts.push([new T.BoxGeometry(o.w, wh + 2, o.d), wallM, 0, wh / 2 - 1, 0]);
      if (style === 2) {
        parts.push([new T.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(PI / 4).scale(o.w + 1.2, rh * 0.85, o.d + 1.2).translate(0, wh + rh * 0.425, 0), roofM]);
      } else {
        const ov = 0.7;   // 처마 돌출
        parts.push([gable(o.w + ov * 2, rh, o.d + ov * 2), roofM, 0, wh - 0.05, 0]);
        parts.push([gable(o.w - 0.05, rh - 0.1, o.d + 0.02), wallM, 0, wh - 0.05, 0]);                                  // 박공벽
        parts.push([new T.BoxGeometry(0.25, 0.25, o.d + ov * 2 + 0.1), M.beam, 0, wh + rh - 0.05, 0]);                    // 용마루
        for (const sd of [-1, 1]) {   // 박공 끝 장식판
          const L = Math.hypot(o.w / 2 + ov, rh), a = Math.atan2(rh, o.w / 2 + ov);
          const g = new T.BoxGeometry(L, 0.28, 0.1).rotateZ(sd * a).translate(sd * -(o.w / 2 + ov) / 2, rh / 2, 0);
          parts.push([g.clone().translate(0, 0, o.d / 2 + ov + 0.05), M.beam, 0, wh - 0.05, 0], [g.translate(0, 0, -(o.d / 2 + ov + 0.05)), M.beam, 0, wh - 0.05, 0]);
        }
        if (style === 3) for (const sd of [-1, 1]) {   // 지붕창
          const dx = sd * o.w * 0.22, dz = o.d / 2 - 0.2;
          parts.push([new T.BoxGeometry(1.4, 1.3, 1.6), wallM, dx, wh + rh * 0.35, dz - 0.4], [gable(1.8, 0.8, 1.9), roofM, dx, wh + rh * 0.35 + 0.65, dz - 0.4]);
          parts.push([new T.BoxGeometry(0.8, 0.8, 0.06), M.glass, dx, wh + rh * 0.35, dz + 0.42], [new T.BoxGeometry(1.0, 1.0, 0.04), M.frame, dx, wh + rh * 0.35, dz + 0.4]);
        }
      }
      if (style === 1) {   // 하프팀버: 검은 들보를 벽에 노출
        for (const [face, len, dep] of [[0, o.w, o.d], [1, o.w, o.d], [2, o.d, o.w], [3, o.d, o.w]]) {
          const out = dep / 2 + 0.05, ry = [0, PI, PI / 2, -PI / 2][face], put = (u, y, g) => { const [x, z] = face === 0 ? [u, out] : face === 1 ? [-u, -out] : face === 2 ? [out, -u] : [-out, u]; parts.push([g, M.beam, x, y, z, ry]); };
          for (const y of [0.35, wh * 0.5, wh - 0.15]) put(0, y, new T.BoxGeometry(len, 0.22, 0.1));
          const nPost = Math.max(2, Math.round(len / 2.2));
          for (let i = 0; i <= nPost; i++) put(-len / 2 + len * i / nPost, wh / 2, new T.BoxGeometry(0.22, wh, 0.1));
          for (let i = 0; i < nPost; i += 2) put(-len / 2 + len * (i + 0.5) / nPost, wh * 0.25 + 0.2, new T.BoxGeometry(0.16, Math.hypot(len / nPost, wh * 0.45), 0.08).rotateZ(Math.atan2(len / nPost, wh * 0.45)));
        }
      } else {
        for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) parts.push([new T.BoxGeometry(0.45, wh, 0.45), M.stone, x * (o.w / 2 - 0.15), wh / 2, z * (o.d / 2 - 0.15)]);   // 모서리 돌
        parts.push([new T.BoxGeometry(o.w + 0.15, 0.18, o.d + 0.15), M.stone, 0, wh - 0.1, 0]);                                                                // 처마 띠
      }
      const cx = (HR() < 0.5 ? 1 : -1) * o.w * 0.28;
      parts.push([new T.BoxGeometry(0.8, 2.6, 0.8), M.stone, cx, wh + rh * 0.65, -o.d * 0.15], [new T.BoxGeometry(1.0, 0.15, 1.0), M.stone, cx, wh + rh * 0.65 + 1.3, -o.d * 0.15]);   // 굴뚝 + 갓
      parts.push([new T.CylinderGeometry(0.12, 0.12, 0.4, 6), M.dark, cx + 0.15, wh + rh * 0.65 + 1.55, -o.d * 0.15]);
      const dx = 0;   // 문은 가운데, 정면 창은 양옆
      parts.push([new T.BoxGeometry(1.4, 2.35, 0.1), M.frame, dx, 1.17, o.d / 2 + 0.03], [new T.BoxGeometry(1.15, 2.15, 0.12), M.door, dx, 1.08, o.d / 2 + 0.06], [new T.BoxGeometry(1.7, 0.18, 0.6), M.stone, dx, 0.09, o.d / 2 + 0.3]);
      if (HR() < 0.5) parts.push([new T.BoxGeometry(2.0, 0.1, 1.1).rotateX(0.35), roofM, dx, 2.65, o.d / 2 + 0.5], [new T.BoxGeometry(0.1, 0.5, 0.1).rotateX(-0.8), M.beam, dx - 0.8, 2.35, o.d / 2 + 0.3], [new T.BoxGeometry(0.1, 0.5, 0.1).rotateX(-0.8), M.beam, dx + 0.8, 2.35, o.d / 2 + 0.3]);   // 현관 차양
      const nf = style === 3 ? 2 : 1;
      for (let f = 0; f < nf; f++) {
        const y = nf === 2 ? (f ? wh * 0.75 : wh * 0.3) : wh * 0.6;
        windows(parts, o.w, o.d, y, 0, f ? 3 : 2, sh); windows(parts, o.w, o.d, y, 1, 2 + f, sh);
        windows(parts, o.w, o.d, y, 2, Math.max(1, Math.floor(o.d / 3.5)), sh); windows(parts, o.w, o.d, y, 3, Math.max(1, Math.floor(o.d / 3.5)), sh);
      }
      parts.push([new T.BoxGeometry(o.w + 0.15, 0.55, o.d + 0.15), M.stone, 0, 0.1, 0]);                                     // 기단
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

  // 무너진 건물 잔해 더미 (붕괴 때 만듦)
  function rubble(o) {
    const parts = [], RR = rng(o.i * 977 + 3), mat = o.kind === 'house' ? M.plaster : o.kind === 'barn' ? M.planks : M.stone;
    for (let i = 0; i < 22; i++) { const sz = 0.6 + RR() * 1.6; parts.push([new T.IcosahedronGeometry(sz, 0), i % 3 ? M.stone : mat, (RR() - 0.5) * o.w * 0.9, sz * 0.3, (RR() - 0.5) * o.d * 0.9, RR() * 3]); }
    for (let i = 0; i < 6; i++) parts.push([new T.BoxGeometry(0.25, 0.25, 3 + RR() * 4).rotateX((RR() - 0.5) * 0.8), M.beam, (RR() - 0.5) * o.w * 0.7, 0.9 + RR(), (RR() - 0.5) * o.d * 0.7, RR() * 3]);
    for (let i = 0; i < 3; i++) { const hgt = 1 + RR() * 2.5; parts.push([new T.BoxGeometry(o.w * (0.2 + RR() * 0.2), hgt, 0.5), mat, (RR() - 0.5) * o.w * 0.6, hgt / 2 - 0.3, (RR() > 0.5 ? 1 : -1) * o.d * 0.45, 0]); }   // 남은 벽 조각
    const g = new T.Group();
    for (const [geo, m, x, y, z, ry] of parts) { const mesh = new T.Mesh(geo, m); mesh.position.set(x, y, z); mesh.rotation.y = ry; g.add(mesh); }
    if (root.TankModels && root.TankModels.bake) root.TankModels.bake(g, utils);
    g.traverse(c => { if (c.isMesh) shadowy(c); });
    g.position.set(o.x, o.y, o.z); g.rotation.y = o.rot;
    group.add(g); return g;
  }

  return { group, inst, wrecks, roadSegs, craters, fieldAt, buildings, rubble };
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
    if (k === 'tree' || k === 'pole' || k === 'fence' || k === 'sign' || k === 'soldier') q.premultiply(t.setFromAxisAngle(tip, k === 'fence' ? 1.5 : 1.45));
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
