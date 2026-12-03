// 맵 3: 북아프리카 사막 (1942년 엘 알라메인). 가운데 바위 고원(메사)과 양옆의 마른 협곡(와디)
// 좌표: 800m × 800m. A팀 남서, B팀 북동. 점대칭. 고원 위는 탁 트인 저격 자리, 협곡은 몸을 숨기고 돌아가는 길
(function (root) {
const deg = d => d * Math.PI / 180;
const symP = list => [...list, ...list.map(([x, z, ...r]) => [-x, -z, ...r])];
const mir = o => ({ ...o, x: -o.x, z: -o.z, rot: (o.rot || 0) + Math.PI });
const sym = list => [...list, ...list.map(mir)];

// 고원 위 폐허 요새: 성벽 조각 (모서리 대각 진입로는 비움)
const fort = [];
for (const [x, z, r] of [[-18, -48, 0], [18, 48, 0], [-48, 18, deg(90)], [48, -18, deg(90)], [18, -48, 0], [-18, 48, 0], [-48, -18, deg(90)], [48, 18, deg(90)]])
  fort.push({ type: 'ruin', x, z, rot: r, w: 16, d: 6, h: 6 });
// 오아시스 마을 (점대칭 2곳, 스폰 옆 측면)
const oasis = [{ type: 'ruin', x: 170, z: -330, rot: 0.3, w: 10, d: 9, h: 4 }, { type: 'house', x: 200, z: -352, rot: 0.3, w: 8, d: 8, h: 5 },
  { type: 'barn', x: 140, z: -355, rot: 0.3, w: 9, d: 12, h: 6 }, { type: 'house', x: 230, z: -330, rot: 1.8, w: 7, d: 7, h: 5 }];
// 와디(마른 협곡): 서쪽은 남→북으로 휘어 B 진영 북쪽으로, 동쪽은 점대칭
const WADI = [[-372, -230], [-330, -100], [-300, 30], [-250, 150], [-170, 250], [-60, 320], [60, 362]];
const WADI2 = WADI.map(([x, z]) => [-x, -z]);
// 고원 가장자리 바위 절벽 (대각 진입로 ±25°는 비움)
const rim = [];
for (let a = 0; a < 360; a += 11) {
  const off = Math.abs(((a - 45 + 540) % 180) - 90);   // 대각선(45°, 225°)에서 떨어진 각도
  if (off > 65) continue;
  rim.push([Math.cos(deg(a)) * 92, Math.sin(deg(a)) * 92, 2.6 + (a % 3)]);
}

const map = {
  id: 'desert',
  name: '엘 알라메인',
  desc: '가운데 바위 고원과 양옆 마른 협곡. 고원에서 저격하거나 협곡으로 돌아 들어가라',
  seed: 1942,
  env: {
    sky: 0xd8cbb0, fog: 0.0019, sun: [-0.3, 0.9, 0.25], grass: 0xc9a974, dry: 0xd8bf8c, dirt: 0x9c7a52, road: 0xa88a62,
    sunCol: 0xfff0d0, sunI: 3.0, hemiSky: 0xf1e3c4, hemiGround: 0x9a7d55, hemiI: 1.3,
    foliage: 'dry', grassN: 2500, edgeTrees: 0,
  },
  terrain: {
    waves: [[4, 0.009, 0.006, 0.7], [2.5, 0.022, 0.03, 1.9], [0.8, 0.07, 0.05, 0.3]],
    // 가운데 고원 + 스폰 앞 모래 언덕
    hills: symP([[0, 0, 95, 13], [-262, -262, 52, 14], [-150, -300, 40, 8], [-300, -150, 40, 8], [100, -200, 60, 9]]).filter((h, i, a) => a.findIndex(o => o[0] === h[0] && o[1] === h[1]) === i),
    flats: [[0, 0, 55], [-330, -330, 30], [330, 330, 30]],
    channels: [{ pts: WADI, w: 22, bank: 24, depth: 7 }, { pts: WADI2, w: 22, bank: 24, depth: 7 }],
  },
  buildings: [...fort, ...sym(oasis),
    { type: 'ruin', x: -230, z: -60, rot: 0.6, w: 12, d: 8, h: 4 }, { type: 'ruin', x: 230, z: 60, rot: 0.6, w: 12, d: 8, h: 4 },
  ],
  roads: [
    { w: 8, pts: [[-345, -315], [-215, -210], [-110, -110], [-45, -45], [0, 0], [45, 45], [110, 110], [215, 210], [345, 315]] },
    { w: 5, pts: [[-345, -300], ...WADI.slice(0, 6), [60, 362], [300, 352]] },
    { w: 5, pts: [[345, 300], ...WADI2.slice(0, 6), [-60, -362], [-300, -352]] },
  ],
  fields: [],
  walls: [[[150, -372], [150, -338]], [[-150, 372], [-150, 338]]],
  fences: [],
  poles: [[0, 40, 8]],
  props: [
    { type: 'wreck', x: -160, z: -60, rot: 1.0, tank: 'sherman' }, { type: 'wreck', x: 160, z: 60, rot: -2.1, tank: 'panther' },
    { type: 'wreck', x: -90, z: 230, rot: 0.4, tank: 'cromwell' }, { type: 'wreck', x: 90, z: -230, rot: 2.6, tank: 'tiger' },
    { type: 'wreck', x: -250, z: 120, rot: 2.0, tank: 'churchill' }, { type: 'wreck', x: 250, z: -120, rot: -1.2, tank: 'sherman' },
    { type: 'wreck', x: 70, z: 20, rot: 0.3, tank: 'cromwell' }, { type: 'wreck', x: -70, z: -20, rot: 3.4, tank: 'tiger' },
    { type: 'truck', x: -120, z: -150, rot: 0.8 }, { type: 'truck', x: 120, z: 150, rot: 3.9 },
    { type: 'truck', x: -270, z: -190, rot: 0.6 }, { type: 'truck', x: 270, z: 190, rot: 3.7 },
    { type: 'truck', x: 180, z: -300, rot: 1.2 }, { type: 'truck', x: -180, z: 300, rot: 4.3 },
    { type: 'well', x: 340, z: -330 }, { type: 'well', x: -340, z: 330 },
    { type: 'sign', x: -352, z: -322, rot: 0.8 }, { type: 'sign', x: 352, z: 322, rot: -2.3 }, { type: 'sign', x: 12, z: -10, rot: 0.8 },
    ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap(i => { const a = i * 0.4; return [
      { type: 'sandbag', x: -150 + Math.cos(a) * 9, z: 170 - Math.sin(a) * 9, rot: a }, { type: 'sandbag', x: 150 - Math.cos(a) * 9, z: -170 + Math.sin(a) * 9, rot: a },
      { type: 'sandbag', x: -230 + Math.cos(a) * 8, z: -180 + Math.sin(a) * 8, rot: a }, { type: 'sandbag', x: 230 - Math.cos(a) * 8, z: 180 - Math.sin(a) * 8, rot: a }]; }),
  ],
  scatter: [
    { type: 'barrel', n: 30, area: [0, 0, 160, 160] }, { type: 'crate', n: 20, area: [0, 0, 160, 160] },
    { type: 'tent', n: 8, area: [-290, -280, 60, 30] }, { type: 'tent', n: 8, area: [290, 280, 60, 30] },
    { type: 'barrel', n: 14, area: [-290, -280, 60, 30] }, { type: 'barrel', n: 14, area: [290, 280, 60, 30] },
    { type: 'crate', n: 8, area: [345, -345, 50, 50] }, { type: 'crate', n: 8, area: [-345, 345, 50, 50] },
    { type: 'grave', n: 12, area: [-120, 250, 20, 10] }, { type: 'grave', n: 12, area: [120, -250, 20, 10] },
    { type: 'cart', n: 2, area: [345, -345, 40, 40] }, { type: 'cart', n: 2, area: [-345, 345, 40, 40] },
    { type: 'tent', n: 4, area: [-262, 305, 40, 22] }, { type: 'tent', n: 4, area: [262, -305, 40, 22] },          // 오아시스 야영지
    { type: 'sandbag', n: 12, area: [0, 0, 140, 140] }, { type: 'barrel', n: 10, area: [-120, -150, 40, 40] }, { type: 'barrel', n: 10, area: [120, 150, 40, 40] },
  ],
  craters: 110,
  // 용의 이빨(대전차 장애물) 줄
  hedgehogs: [[[-150, -200], [-120, -230]], [[150, 200], [120, 230]], [[40, -200], [70, -215]], [[-40, 200], [-70, 215]], [[-200, 60], [-230, 30]], [[200, -60], [230, -30]]],
  // 오아시스 야자수 (마른 잎)
  orchards: [[-262, 305, 40, 22, 9], [262, -305, 40, 22, 9]],
  trenches: [[[-168, 150], [-156, 158], [-142, 162], [-130, 172]], [[168, -150], [156, -158], [142, -162], [130, -172]],
    [[-262, -248], [-250, -262], [-236, -270]], [[262, 248], [250, 262], [236, 270]],
    [[-60, -120], [-48, -128], [-34, -126]], [[60, 120], [48, 128], [34, 126]]],
  puddles: 0, mounds: 70,
  // 나무 대신 덤불 숲이 드문드문
  forests: [[-300, 120, 30, 60, 14], [300, -120, 30, 60, 14], [120, 300, 60, 30, 14], [-120, -300, 60, 30, 14]],
  scatterTrees: 20,
  hedges: [],
  rocks: 120,
  boulders: [...rim, ...symP([[-385, -150, 3.2], [-285, -40, 3.6], [-265, 95, 3], [-235, 232, 3.4], [-120, 290, 3.1]])],
  spawns: {
    A: [[-352, -300, deg(45)], [-338, -322, deg(45)], [-322, -342, deg(45)], [-300, -352, deg(45)], [-322, -305, deg(45)]],
    B: [[352, 300, deg(-135)], [338, 322, deg(-135)], [322, 342, deg(-135)], [300, 352, deg(-135)], [322, 305, deg(-135)]],
  },
  waypoints: [
    { id: 0, x: -330, z: -330, tags: [], links: [2, 10, 18] },
    { id: 1, x: 330, z: 330, tags: [], links: [9, 17, 23] },
    // 서쪽 와디 → 북쪽
    { id: 2, x: -365, z: -215, tags: ['cover'], links: [0, 3] },
    { id: 3, x: -330, z: -100, tags: ['cover'], links: [2, 4, 19] },
    { id: 4, x: -300, z: 30, tags: ['cover'], links: [3, 5] },
    { id: 5, x: -250, z: 150, tags: ['cover'], links: [4, 6] },
    { id: 6, x: -170, z: 250, tags: ['cover'], links: [5, 7, 22] },
    { id: 7, x: -60, z: 320, tags: ['cover'], links: [6, 8] },
    { id: 8, x: 60, z: 360, tags: [], links: [7, 9] },
    { id: 9, x: 200, z: 352, tags: [], links: [8, 1] },
    // 남쪽 → 동쪽 와디 (점대칭)
    { id: 10, x: -200, z: -352, tags: [], links: [0, 11] },
    { id: 11, x: -60, z: -360, tags: [], links: [10, 12] },
    { id: 12, x: 60, z: -320, tags: ['cover'], links: [11, 13, 19] },
    { id: 13, x: 170, z: -250, tags: ['cover'], links: [12, 14] },
    { id: 14, x: 250, z: -150, tags: ['cover'], links: [13, 15] },
    { id: 15, x: 300, z: -30, tags: ['cover'], links: [14, 16] },
    { id: 16, x: 330, z: 100, tags: ['cover'], links: [15, 17, 22] },
    { id: 17, x: 365, z: 215, tags: ['cover'], links: [16, 1] },
    // 가운데 고원
    { id: 18, x: -215, z: -210, tags: [], links: [0, 19] },
    { id: 19, x: -110, z: -110, tags: ['open'], links: [18, 20, 3, 12] },
    { id: 20, x: -40, z: -40, tags: ['highground'], links: [19, 21] },
    { id: 21, x: 40, z: 40, tags: ['highground'], links: [20, 22] },
    { id: 22, x: 110, z: 110, tags: ['open'], links: [21, 23, 16, 6] },
    { id: 23, x: 215, z: 210, tags: [], links: [22, 1] },
  ],
  routes: { L: [0, 2, 3, 4, 5, 6, 7, 8, 9, 1], C: [0, 18, 19, 20, 21, 22, 23, 1], R: [0, 10, 11, 12, 13, 14, 15, 16, 17, 1] },
};

if (typeof module !== 'undefined' && module.exports) module.exports = map;
else (root.MAPS = root.MAPS || {})[map.id] = map;
})(typeof window !== 'undefined' ? window : globalThis);
