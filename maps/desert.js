// 맵 3: 북아프리카 사막 (1942년 엘 알라메인). 모래 언덕과 바위 능선, 중앙 폐허 요새
// 좌표: 800m × 800m. A팀 남서, B팀 북동. 점대칭. 탁 트인 장거리 포격전 + 언덕 뒤 매복
(function (root) {
const deg = d => d * Math.PI / 180;

// 중앙 요새 폐허: 사각 성벽 조각 (모서리 대각 진입로는 비움)
const fort = [];
for (const [x, z, r] of [[-18, -48, 0], [18, 48, 0], [-48, 18, deg(90)], [48, -18, deg(90)], [18, -48, 0], [-18, 48, 0], [-48, -18, deg(90)], [48, 18, deg(90)]])
  fort.push({ type: 'ruin', x, z, rot: r, w: 16, d: 6, h: 6 });

// 오아시스 마을 (점대칭 2곳): 흙벽 폐허 + 창고
const oasis = (cx, cz, s) => [
  { type: 'ruin', x: cx - 12 * s, z: cz + 6 * s, rot: 0.3, w: 10, d: 9, h: 4 },
  { type: 'ruin', x: cx + 8 * s, z: cz - 14 * s, rot: 0.3, w: 9, d: 9, h: 5 },
  { type: 'barn', x: cx + 14 * s, z: cz + 10 * s, rot: 0.3, w: 9, d: 12, h: 6 },
];

const map = {
  id: 'desert',
  name: '엘 알라메인',
  desc: '모래 언덕과 바위 능선, 중앙 폐허 요새. 멀리서 쏘는 장거리 포격전',
  seed: 1942,
  env: {
    sky: 0xd8cbb0, fog: 0.0019, sun: [-0.3, 0.9, 0.25], grass: 0xc9a974, dry: 0xd8bf8c, dirt: 0x9c7a52, road: 0xa88a62,
    sunCol: 0xfff0d0, sunI: 3.0, hemiSky: 0xf1e3c4, hemiGround: 0x9a7d55, hemiI: 1.3,
    foliage: 'dry', grassN: 2500, edgeTrees: 0,
  },
  terrain: {
    // 큰 모래 물결 + 잔물결
    waves: [[5, 0.009, 0.006, 0.7], [3, 0.022, 0.03, 1.9], [0.8, 0.07, 0.05, 0.3]],
    // 스폰을 가리는 큰 모래 언덕 + 중앙 양옆 능선
    hills: [[-230, -230, 70, 16], [230, 230, 70, 16], [150, -170, 85, 18], [-150, 170, 85, 18], [-60, -250, 50, 10], [60, 250, 50, 10], [-260, -60, 50, 10], [260, 60, 50, 10]],
    flats: [[0, 0, 70], [345, -345, 30], [-345, 345, 30]],
  },
  buildings: [...fort, ...oasis(345, -345, 1), ...oasis(-345, 345, -1),
    { type: 'ruin', x: -200, z: 40, rot: 0.6, w: 12, d: 8, h: 4 }, { type: 'ruin', x: 200, z: -40, rot: 0.6, w: 12, d: 8, h: 4 },
  ],
  roads: [
    { w: 8, pts: [[-345, -315], [-220, -220], [-110, -110], [0, 0], [110, 110], [220, 220], [345, 315]] },
    { w: 5, pts: [[-340, -300], [-340, -150], [-330, 50], [-300, 250], [-150, 330], [50, 340], [200, 330], [300, 352]] },
    { w: 5, pts: [[-300, -340], [-200, -330], [-50, -340], [150, -330], [300, -250], [330, -50], [340, 150], [352, 300]] },
  ],
  fields: [],
  walls: [[[318, -372], [318, -330]], [[-318, 372], [-318, 330]], [[372, -318], [330, -318]], [[-372, 318], [-330, 318]]],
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
  rocks: 160,
  spawns: {
    A: [[-352, -300, deg(45)], [-338, -322, deg(45)], [-322, -342, deg(45)], [-300, -352, deg(45)], [-322, -305, deg(45)]],
    B: [[352, 300, deg(-135)], [338, 322, deg(-135)], [322, 342, deg(-135)], [300, 352, deg(-135)], [322, 305, deg(-135)]],
  },
  waypoints: [
    { id: 0, x: -330, z: -330, tags: [], links: [2, 8, 14] },
    { id: 1, x: 330, z: 330, tags: [], links: [7, 13, 18] },
    { id: 2, x: -340, z: -150, tags: [], links: [0, 3] },
    { id: 3, x: -330, z: 50, tags: ['cover'], links: [2, 4, 19] },
    { id: 4, x: -300, z: 250, tags: [], links: [3, 5] },
    { id: 5, x: -150, z: 330, tags: [], links: [4, 6, 19] },
    { id: 6, x: 50, z: 340, tags: [], links: [5, 7] },
    { id: 7, x: 200, z: 330, tags: [], links: [6, 1] },
    { id: 8, x: -200, z: -330, tags: [], links: [0, 9] },
    { id: 9, x: -50, z: -340, tags: [], links: [8, 10] },
    { id: 10, x: 150, z: -330, tags: [], links: [9, 11, 20] },
    { id: 11, x: 300, z: -250, tags: [], links: [10, 12] },
    { id: 12, x: 330, z: -50, tags: ['cover'], links: [11, 13, 20] },
    { id: 13, x: 340, z: 150, tags: [], links: [12, 1] },
    { id: 14, x: -220, z: -220, tags: ['cover'], links: [0, 15] },
    { id: 15, x: -110, z: -110, tags: ['open'], links: [14, 16, 19, 20] },
    { id: 16, x: 0, z: 0, tags: ['cover'], links: [15, 17] },
    { id: 17, x: 110, z: 110, tags: ['open'], links: [16, 18, 19, 20] },
    { id: 18, x: 220, z: 220, tags: ['cover'], links: [17, 1] },
    { id: 19, x: -150, z: 170, tags: ['highground'], links: [3, 5, 15, 17] },
    { id: 20, x: 150, z: -170, tags: ['highground'], links: [10, 12, 15, 17] },
  ],
  routes: { L: [0, 2, 3, 4, 5, 6, 7, 1], C: [0, 14, 15, 16, 17, 18, 1], R: [0, 8, 9, 10, 11, 12, 13, 1] },
};

if (typeof module !== 'undefined' && module.exports) module.exports = map;
else (root.MAPS = root.MAPS || {})[map.id] = map;
})(typeof window !== 'undefined' ? window : globalThis);
