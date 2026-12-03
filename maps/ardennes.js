// 맵 2: 아르덴 (1944년 겨울). 눈 덮인 강 계곡을 가로지르는 다리 3개가 핵심
// 좌표: 800m × 800m. A팀 남서, B팀 북동. 점대칭. 강(북서→남동)은 건널 수 없고 다리(중앙 마을, 북서, 남동)로만 통과
(function (root) {
const deg = d => d * Math.PI / 180;
const mir = o => ({ ...o, x: -o.x, z: -o.z, rot: (o.rot || 0) + Math.PI });   // 점대칭 짝
const sym = list => [...list, ...list.map(mir)];
const symP = list => [...list, ...list.map(([x, z, ...r]) => [-x, -z, ...r])];

// 강 물길 (점대칭)
const RIVER = [[-440, 430], [-330, 300], [-250, 215], [-170, 175], [-90, 110], [-35, 40], [0, 0], [35, -40], [90, -110], [170, -175], [250, -215], [330, -300], [440, -430]];
// 다리: rot = 건너는 방향
const BR = [
  { x: 0, z: 0, rot: Math.atan2(0.753, 0.659), len: 34, w: 9 },
  { x: -210, z: 195, rot: Math.atan2(0.447, 0.894), len: 32, w: 8 },
  { x: 210, z: -195, rot: Math.atan2(0.447, 0.894), len: 32, w: 8 },
];
// 다리 난간 (돌벽)
const parapets = BR.flatMap(b => {
  const dx = Math.sin(b.rot), dz = Math.cos(b.rot), px = dz, pz = -dx, h = b.len / 2 - 1;
  return [-1, 1].map(sd => [[b.x - dx * h + px * sd * (b.w / 2 - 0.4), b.z - dz * h + pz * sd * (b.w / 2 - 0.4)], [b.x + dx * h + px * sd * (b.w / 2 - 0.4), b.z + dz * h + pz * sd * (b.w / 2 - 0.4)]]);
});

// 강 양쪽으로 나뉜 마을: (u: 강을 따라, v: 강 건너 방향) 좌표로 배치
const U = [0.659, -0.753], Vv = [0.753, 0.659], RROT = Math.atan2(Vv[0], Vv[1]);
const at = (u, v) => [U[0] * u + Vv[0] * v, U[1] * u + Vv[1] * v];
const townB = [];
for (const u of [-46, -32, -18, 18, 32, 46]) for (const v of [34, 50]) { const [x, z] = at(u, v); townB.push({ type: u % 4 ? 'house' : 'house', x, z, rot: RROT + (v > 40 ? Math.PI : 0), w: 8, d: 7, h: 7 + (Math.abs(u) % 3) }); }
{ const [x, z] = at(-34, 78); townB.push({ type: 'church', x, z, rot: RROT, w: 11, d: 20 }); }
{ const [x, z] = at(40, 84); townB.push({ type: 'barn', x, z, rot: RROT + 0.2, w: 9, d: 13, h: 7 }); }
{ const [x, z] = at(70, 30); townB.push({ type: 'ruin', x, z, rot: RROT, w: 10, d: 8, h: 5 }); }
// 숲속 산장
const lodges = [{ type: 'barn', x: -300, z: -120, rot: 0.3, w: 9, d: 13, h: 7 }, { type: 'house', x: -120, z: -300, rot: 1.2, w: 7, d: 7 },
  { type: 'house', x: -150, z: 250, rot: 0.4, w: 7, d: 8 }, { type: 'ruin', x: -260, z: 260, rot: 0.6, w: 9, d: 8, h: 4 }];

const map = {
  id: 'ardennes',
  name: '아르덴 설원',
  desc: '얼어붙은 강 계곡. 건널 곳은 다리 3개뿐 — 다리목을 지키거나 뚫어라',
  seed: 1216,
  env: {
    sky: 0xb9c3cc, fog: 0.0042, sun: [0.3, 0.45, -0.6], grass: 0xe6eaee, dry: 0xc9ced4, dirt: 0x6f6a62, road: 0x8a7f72,
    sunCol: 0xdfe8f5, sunI: 1.6, hemiSky: 0xdfe8f2, hemiGround: 0x8a8e94, hemiI: 1.5,
    foliage: 'snow', grassN: 7000, snowfall: true, water: 0x55636b, ice: true,
  },
  terrain: {
    waves: [[5, 0.012, 0.01, 0.4], [2, 0.031, 0.025, 1.1], [0.5, 0.12, 0.1, 0.2]],
    hills: symP([[-262, -262, 52, 14], [-240, -80, 70, 12], [-80, -240, 70, 12], [-330, -330, 60, 8], [-150, 20, 45, 6]]),
    flats: [[-330, -330, 30], [330, 330, 30]],
    channels: [
      { pts: RIVER, w: 34, bank: 110, depth: 9 },                 // 넓은 계곡
      { pts: RIVER, w: 12, bank: 7, depth: 3.2, water: true },   // 강
    ],
  },
  bridges: BR,
  buildings: [...sym(townB), ...sym(lodges)],
  roads: [
    { w: 7, pts: [[-330, -310], [-215, -210], [-105, -95], [-17, -15], [17, 15], [105, 95], [215, 210], [330, 310]] },
    { w: 5, pts: [[-345, -300], [-345, -160], [-320, 20], [-262, 140], [-221, 173], [-199, 217], [-120, 300], [40, 345], [180, 340], [300, 345]] },
    { w: 5, pts: [[345, 300], [345, 160], [320, -20], [262, -140], [221, -173], [199, -217], [120, -300], [-40, -345], [-180, -340], [-300, -345]] },
    { w: 4, pts: [at(-90, -24), at(90, -24)] }, { w: 4, pts: [at(-90, 24), at(90, 24)] },   // 강변 길
  ],
  fields: [],
  walls: [...parapets],
  fences: [[[-60, -125], [-25, -150]], [[60, 125], [25, 150]], [[-175, -60], [-150, -35]], [[175, 60], [150, 35]]],
  poles: [[0, 40, 9]],
  props: sym([
    { type: 'wreck', x: -150, z: -30, rot: 1.0, tank: 'sherman' }, { type: 'wreck', x: -70, z: -200, rot: 2.2, tank: 'tiger' },
    { type: 'wreck', x: -255, z: 95, rot: 0.4, tank: 'panther' }, { type: 'wreck', x: 150, z: -250, rot: 2.6, tank: 'sherman' },
    { type: 'truck', x: -230, z: -40, rot: 0.5 }, { type: 'truck', x: -60, z: -230, rot: 1.9 }, { type: 'truck', x: -355, z: 60, rot: 2.8 },
    { type: 'well', x: at(-10, -40)[0], z: at(-10, -40)[1] }, { type: 'sign', x: -34, z: -24, rot: 0.8 }, { type: 'sign', x: -232, z: 160, rot: 0.4 },
    ...[0, 1, 2, 3, 4].flatMap(i => [{ type: 'sandbag', x: -34 + i * 2.4, z: -44 + i * 1.2, rot: 0.6 }, { type: 'sandbag', x: -236 + i * 1.4, z: 150 - i * 2.2, rot: 2.0 }]),
  ]),
  scatter: [
    { type: 'crate', n: 12, area: [-40, -60, 60, 30] }, { type: 'crate', n: 12, area: [40, 60, 60, 30] },
    { type: 'barrel', n: 10, area: [-40, -60, 60, 30] }, { type: 'barrel', n: 10, area: [40, 60, 60, 30] },
    { type: 'tent', n: 5, area: [-300, -230, 40, 30] }, { type: 'tent', n: 5, area: [300, 230, 40, 30] },
    { type: 'grave', n: 10, area: [...at(-34, -100), 16, 10] }, { type: 'grave', n: 10, area: [...at(34, 100), 16, 10] },
    { type: 'hay', n: 4, area: [-290, -120, 30, 30] }, { type: 'hay', n: 4, area: [290, 120, 30, 30] },
    { type: 'logs', n: 7, area: [-300, -120, 40, 40] }, { type: 'logs', n: 7, area: [300, 120, 40, 40] },          // 벌목장 통나무 더미
    { type: 'logs', n: 6, area: [-210, -60, 80, 80] }, { type: 'logs', n: 6, area: [210, 60, 80, 80] },
    { type: 'tent', n: 4, area: [-160, 260, 40, 20] }, { type: 'tent', n: 4, area: [160, -260, 40, 20] },
    { type: 'cart', n: 2, area: [-40, -60, 60, 30] }, { type: 'cart', n: 2, area: [40, 60, 60, 30] },
  ],
  craters: 70,
  hedgehogs: [[[-200, -140], [-180, -160]], [[200, 140], [180, 160]], [[-120, 40], [-100, 30]], [[120, -40], [100, -30]]],
  orchards: [],
  trenches: [[[-240, 140], [-228, 150], [-214, 152], [-200, 160]], [[240, -140], [228, -150], [214, -152], [200, -160]],
    [[-60, -40], [-50, -50], [-38, -56]], [[60, 40], [50, 50], [38, 56]], [[-150, -120], [-140, -112], [-128, -110]], [[150, 120], [140, 112], [128, 110]],
    [[-300, -60], [-290, -52], [-280, -50]], [[300, 60], [290, 52], [280, 50]]],
  puddles: 0, mounds: 50,
  // 빽빽한 침엽수림이 차선 사이를 가름
  forests: symP([[-240, -80, 90, 150, 110], [-80, -240, 150, 90, 110], [-150, 40, 60, 60, 45], [40, -150, 60, 60, 45], [-330, 200, 60, 80, 50], [200, -330, 80, 60, 50], [-80, 230, 70, 60, 40]]),
  scatterTrees: 140,
  hedges: [],
  rocks: 60,
  boulders: symP([[-40, 30, 2.5], [30, -45, 2.2], [-235, 230, 2.8], [-190, 155, 2.4]]),
  spawns: {
    A: [[-352, -300, deg(45)], [-338, -322, deg(45)], [-322, -342, deg(45)], [-300, -352, deg(45)], [-322, -305, deg(45)]],
    B: [[352, 300, deg(-135)], [338, 322, deg(-135)], [322, 342, deg(-135)], [300, 352, deg(-135)], [322, 305, deg(-135)]],
  },
  waypoints: [
    { id: 0, x: -330, z: -330, tags: [], links: [2, 10, 18] },
    { id: 1, x: 330, z: 330, tags: [], links: [9, 17, 23] },
    // 서쪽 → 북서 다리
    { id: 2, x: -345, z: -160, tags: [], links: [0, 3] },
    { id: 3, x: -320, z: 20, tags: ['cover'], links: [2, 4, 19] },
    { id: 4, x: -262, z: 140, tags: ['cover'], links: [3, 5] },
    { id: 5, x: -221, z: 173, tags: ['bridge'], links: [4, 6] },
    { id: 6, x: -199, z: 217, tags: ['bridge'], links: [5, 7] },
    { id: 7, x: -120, z: 300, tags: [], links: [6, 8, 22] },
    { id: 8, x: 40, z: 345, tags: [], links: [7, 9] },
    { id: 9, x: 180, z: 340, tags: [], links: [8, 1] },
    // 남쪽 → 남동 다리 (위의 점대칭)
    { id: 10, x: -180, z: -340, tags: [], links: [0, 11] },
    { id: 11, x: -40, z: -345, tags: [], links: [10, 12] },
    { id: 12, x: 120, z: -300, tags: [], links: [11, 13, 19] },
    { id: 13, x: 199, z: -217, tags: ['bridge'], links: [12, 14] },
    { id: 14, x: 221, z: -173, tags: ['bridge'], links: [13, 15] },
    { id: 15, x: 262, z: -140, tags: ['cover'], links: [14, 16] },
    { id: 16, x: 320, z: -20, tags: ['cover'], links: [15, 17, 22] },
    { id: 17, x: 345, z: 160, tags: [], links: [16, 1] },
    // 중앙: 마을 다리
    { id: 18, x: -215, z: -210, tags: ['cover'], links: [0, 19] },
    { id: 19, x: -105, z: -95, tags: ['open'], links: [18, 20, 3, 12] },
    { id: 20, x: -17, z: -15, tags: ['bridge'], links: [19, 21] },
    { id: 21, x: 17, z: 15, tags: ['bridge'], links: [20, 22] },
    { id: 22, x: 105, z: 95, tags: ['open'], links: [21, 23, 16, 7] },
    { id: 23, x: 215, z: 210, tags: ['cover'], links: [22, 1] },
  ],
  routes: { L: [0, 2, 3, 4, 5, 6, 7, 8, 9, 1], C: [0, 18, 19, 20, 21, 22, 23, 1], R: [0, 10, 11, 12, 13, 14, 15, 16, 17, 1] },
};

if (typeof module !== 'undefined' && module.exports) module.exports = map;
else (root.MAPS = root.MAPS || {})[map.id] = map;
})(typeof window !== 'undefined' ? window : globalThis);
