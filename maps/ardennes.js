// 맵 2: 아르덴 (1944년 겨울, 바스토뉴 주변). 눈 덮인 침엽수림과 능선 사이 교차로 마을
// 좌표: 800m × 800m. A팀 남서, B팀 북동. 점대칭. 숲이 빽빽해 근거리 매복전 위주
(function (root) {
const deg = d => d * Math.PI / 180;

// 교차로 마을: 도로 양옆으로 늘어선 집 (중앙 광장은 비움)
const town = [];
for (const [d, side] of [[30, 1], [52, 1], [74, 1], [30, -1], [52, -1], [74, -1]]) {
  town.push({ type: 'house', x: d, z: 16 * side, rot: 0, w: 8, d: 7 });          // 동서 도로변
  town.push({ type: 'house', x: -d, z: -16 * side, rot: 0, w: 8, d: 7 });
  town.push({ type: 'house', x: 16 * side, z: -d, rot: deg(90), w: 8, d: 7 });  // 남북 도로변
  town.push({ type: 'house', x: -16 * side, z: d, rot: deg(90), w: 8, d: 7 });
}

// 산림 감시 초소 (농가 대신)
const lodge = (cx, cz, s) => [
  { type: 'barn', x: cx + 6 * s, z: cz - 8 * s, rot: 0.7, w: 9, d: 13, h: 7 },
  { type: 'house', x: cx - 10 * s, z: cz + 4 * s, rot: 0.7, w: 7, d: 7 },
];

// 숲 사이 진지: 참호 띠 (점대칭 쌍으로)
const foxholes = [];
for (const [x, z] of [[-120, -40], [-60, -150], [-250, 80], [-180, -250]]) {
  foxholes.push([[x - 12, z], [x - 4, z + 5], [x + 6, z + 3], [x + 14, z + 8]]);
  foxholes.push([[-x + 12, -z], [-x + 4, -z - 5], [-x - 6, -z - 3], [-x - 14, -z - 8]]);
}

const map = {
  id: 'ardennes',
  name: '아르덴 설원',
  desc: '눈 덮인 침엽수림과 교차로 마을. 시야가 짧은 근거리 매복전',
  seed: 1216,
  env: {
    sky: 0xb9c3cc, fog: 0.0042, sun: [0.3, 0.45, -0.6], grass: 0xe6eaee, dry: 0xc9ced4, dirt: 0x6f6a62, road: 0x8a7f72,
    sunCol: 0xdfe8f5, sunI: 1.6, hemiSky: 0xdfe8f2, hemiGround: 0x8a8e94, hemiI: 1.5,
    foliage: 'snow', grassN: 7000, snowfall: true,
  },
  terrain: {
    waves: [[6, 0.012, 0.01, 0.4], [2.5, 0.031, 0.025, 1.1], [0.5, 0.12, 0.1, 0.2]],
    // 높은 능선 2개 + 스폰 뒤 언덕
    hills: [[150, -170, 95, 22], [-150, 170, 95, 22], [-280, -270, 55, 12], [280, 270, 55, 12], [-60, 260, 50, 8], [60, -260, 50, 8]],
    flats: [[0, 0, 95], [345, -345, 28], [-345, 345, 28]],
  },
  buildings: [...town, ...lodge(345, -345, 1), ...lodge(-345, 345, -1),
    { type: 'church', x: -40, z: 40, rot: deg(45), w: 12, d: 22, h: 12 },          // 광장 모퉁이 교회
    { type: 'church', x: 40, z: -40, rot: deg(45), w: 12, d: 22, h: 12 },           // 맞은편 교회 (점대칭)
    { type: 'ruin', x: -230, z: 330, rot: 0.2, w: 12, d: 10, h: 4 }, { type: 'ruin', x: 230, z: -330, rot: 0.2, w: 12, d: 10, h: 4 },
  ],
  roads: [
    { w: 7, pts: [[-345, -315], [-220, -220], [-110, -110], [0, 0], [110, 110], [220, 220], [345, 315]] },
    { w: 6, pts: [[-395, 0], [-230, 5], [-120, 0], [0, 0], [120, 0], [230, -5], [395, 0]] },
    { w: 6, pts: [[0, -395], [-5, -230], [0, -120], [0, 0], [0, 120], [5, 230], [0, 395]] },
    { w: 4, pts: [[-340, -300], [-340, -150], [-330, 50], [-300, 250], [-150, 330], [50, 340], [200, 330], [300, 352]] },
    { w: 4, pts: [[-300, -340], [-200, -330], [-50, -340], [150, -330], [300, -250], [330, -50], [340, 150], [352, 300]] },
  ],
  fields: [[-300, -170, 50, 90, 'meadow', 0], [300, 170, 50, 90, 'meadow', 0]],
  walls: [
    [[-24, -24], [-24, -60]], [[24, 24], [24, 60]], [[-90, 24], [-60, 24]], [[90, -24], [60, -24]],
    [[318, -372], [318, -330]], [[-318, 372], [-318, 330]],
  ],
  fences: [
    [[-352, -220], [-352, -60]], [[352, 220], [352, 60]],
    [[-260, -320], [-140, -320]], [[260, 320], [140, 320]],
  ],
  poles: [[1, 30, 8], [2, 30, 8]],
  props: [
    { type: 'wreck', x: -140, z: -95, rot: 0.8, tank: 'sherman' }, { type: 'wreck', x: 140, z: 95, rot: -2.3, tank: 'tiger' },
    { type: 'wreck', x: -25, z: -180, rot: 1.6, tank: 'panther' }, { type: 'wreck', x: 25, z: 180, rot: -1.5, tank: 'sherman' },
    { type: 'wreck', x: 95, z: -12, rot: 1.6, tank: 'sherman' }, { type: 'wreck', x: -95, z: 12, rot: -1.5, tank: 'panther' },
    { type: 'truck', x: -200, z: -12, rot: 1.6 }, { type: 'truck', x: 200, z: 12, rot: -1.5 },
    { type: 'truck', x: -12, z: -210, rot: 0.1 }, { type: 'truck', x: 12, z: 210, rot: 3.1 },
    { type: 'truck', x: -265, z: -235, rot: 0.7 }, { type: 'truck', x: 265, z: 235, rot: 3.8 },
    { type: 'well', x: 12, z: -14 }, { type: 'well', x: -12, z: 14 }, { type: 'well', x: 330, z: -360 }, { type: 'well', x: -330, z: 360 },
    { type: 'sign', x: 9, z: -9, rot: 0.8 }, { type: 'sign', x: -9, z: 9, rot: -2.3 },
    { type: 'sign', x: -352, z: -322, rot: 0.8 }, { type: 'sign', x: 352, z: 322, rot: -2.3 },
    ...[0, 1, 2, 3, 4, 5, 6].flatMap(i => { const a = i * 0.45; return [
      { type: 'sandbag', x: -26 + Math.cos(a) * 7, z: -26 + Math.sin(a) * 7, rot: a }, { type: 'sandbag', x: 26 - Math.cos(a) * 7, z: 26 - Math.sin(a) * 7, rot: a }]; }),
  ],
  scatter: [
    { type: 'crate', n: 16, area: [0, 0, 150, 150] }, { type: 'barrel', n: 22, area: [0, 0, 150, 150] },
    { type: 'tent', n: 7, area: [-300, -250, 50, 30] }, { type: 'tent', n: 7, area: [300, 250, 50, 30] },
    { type: 'crate', n: 8, area: [-300, -250, 50, 30] }, { type: 'crate', n: 8, area: [300, 250, 50, 30] },
    { type: 'barrel', n: 8, area: [345, -345, 50, 50] }, { type: 'barrel', n: 8, area: [-345, 345, 50, 50] },
    { type: 'grave', n: 14, area: [-60, 60, 20, 14] }, { type: 'grave', n: 14, area: [60, -60, 20, 14] },
    { type: 'cart', n: 3, area: [0, 0, 140, 140] },
  ],
  craters: 85,
  hedgehogs: [[[-130, -40], [-155, -62]], [[130, 40], [155, 62]], [[-150, -180], [-125, -205]], [[150, 180], [125, 205]], [[60, -190], [90, -200]], [[-60, 190], [-90, 200]]],
  orchards: [],
  trenches: foxholes,
  puddles: 0, mounds: 55,
  // 빽빽한 침엽수림 (노르망디보다 크고 촘촘)
  forests: [
    [-230, 0, 70, 150, 190], [230, 0, 70, 150, 190],
    [0, -230, 150, 70, 190], [0, 230, 150, 70, 190],
    [-170, 260, 100, 45, 80], [170, -260, 100, 45, 80],
    [-370, 120, 45, 140, 70], [370, -120, 45, 140, 70],
    [120, 370, 140, 45, 70], [-120, -370, 140, 45, 70],
    [-240, -140, 60, 50, 55], [240, 140, 60, 50, 55],
  ],
  scatterTrees: 200,
  hedges: [[90, -120, 90, -60], [-90, 120, -90, 60], [-120, 90, -60, 90], [120, -90, 60, -90]],
  rocks: 50,
  spawns: {
    A: [[-352, -300, deg(45)], [-338, -322, deg(45)], [-322, -342, deg(45)], [-300, -352, deg(45)], [-322, -305, deg(45)]],
    B: [[352, 300, deg(-135)], [338, 322, deg(-135)], [322, 342, deg(-135)], [300, 352, deg(-135)], [322, 305, deg(-135)]],
  },
  // 경로 구조는 노르망디와 같음 (모서리 두 갈래 + 중앙 대각선 + 능선 2곳)
  waypoints: [
    { id: 0, x: -330, z: -330, tags: [], links: [2, 8, 14] },
    { id: 1, x: 330, z: 330, tags: [], links: [7, 13, 18] },
    { id: 2, x: -340, z: -150, tags: ['cover'], links: [0, 3] },
    { id: 3, x: -330, z: 50, tags: ['cover'], links: [2, 4, 19] },
    { id: 4, x: -300, z: 250, tags: ['cover'], links: [3, 5] },
    { id: 5, x: -150, z: 330, tags: [], links: [4, 6, 19] },
    { id: 6, x: 50, z: 340, tags: ['cover'], links: [5, 7] },
    { id: 7, x: 200, z: 330, tags: [], links: [6, 1] },
    { id: 8, x: -200, z: -330, tags: [], links: [0, 9] },
    { id: 9, x: -50, z: -340, tags: ['cover'], links: [8, 10] },
    { id: 10, x: 150, z: -330, tags: [], links: [9, 11, 20] },
    { id: 11, x: 300, z: -250, tags: ['cover'], links: [10, 12] },
    { id: 12, x: 330, z: -50, tags: ['cover'], links: [11, 13, 20] },
    { id: 13, x: 340, z: 150, tags: ['cover'], links: [12, 1] },
    { id: 14, x: -220, z: -220, tags: ['open'], links: [0, 15] },
    { id: 15, x: -110, z: -110, tags: ['cover'], links: [14, 16, 19, 20] },
    { id: 16, x: 0, z: 0, tags: ['cover'], links: [15, 17] },
    { id: 17, x: 110, z: 110, tags: ['cover'], links: [16, 18, 19, 20] },
    { id: 18, x: 220, z: 220, tags: ['open'], links: [17, 1] },
    { id: 19, x: -150, z: 170, tags: ['highground'], links: [3, 5, 15, 17] },
    { id: 20, x: 150, z: -170, tags: ['highground'], links: [10, 12, 15, 17] },
  ],
  routes: { L: [0, 2, 3, 4, 5, 6, 7, 1], C: [0, 14, 15, 16, 17, 18, 1], R: [0, 8, 9, 10, 11, 12, 13, 1] },
};

if (typeof module !== 'undefined' && module.exports) module.exports = map;
else (root.MAPS = root.MAPS || {})[map.id] = map;
})(typeof window !== 'undefined' ? window : globalThis);
