// 게임 시뮬레이션 (렌더링과 무관). 브라우저에서는 <script>로, Node(멀티 서버)에서는 require로 같은 코드를 사용한다.
// Three.js에 의존하지 않는다.
(function (root) {
'use strict';

const DEG = Math.PI / 180;
const G = 9.8;
const DT = 1 / 60;

// ── 벡터 ──
const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
const add = (a, b) => V(a.x + b.x, a.y + b.y, a.z + b.z);
const sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
const mul = (a, s) => V(a.x * s, a.y * s, a.z * s);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const len = a => Math.hypot(a.x, a.y, a.z);
const norm = a => { const l = len(a) || 1; return V(a.x / l, a.y / l, a.z / l); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const approach = (a, b, s) => a < b ? Math.min(a + s, b) : Math.max(a - s, b);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const rotY = (v, a) => V(v.x * Math.cos(a) + v.z * Math.sin(a), v.y, -v.x * Math.sin(a) + v.z * Math.cos(a));
function rng(seed) { let s = Math.abs(Math.floor(seed)) % 2147483646 + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// ── 탱크 데이터 (계획서 4.1). 게임용 수치 ──
// armor: 차체 [전/측/후] mm, slope: 전면 경사(°). tArmor: 포탑. gun.pen: AP 0m 관통력(mm), vel: AP 탄속(m/s)
// hull: [폭, 높이, 길이] m, tur: [폭, 높이, 길이, 차체 위 z 위치]
const TANKS = {
  sherman:   { name: 'M4A3 셔먼',  nation: 'us', role: '균형형',   mass: 31, climb: 30, hp: 800,  speed: 48, reverse: 18, accel: 4.0, turn: 40, turret: 24, reload: 3.4, ammo: 71,
    armor: { front: 63, side: 38, rear: 38, slope: 47 }, tArmor: { front: 76, side: 51, rear: 51 },
    gun: { cal: 76, pen: 125, vel: 790, len: 4.2, brake: false }, hull: [2.6, 1.2, 5.9], tur: [2.2, 0.9, 2.4, -0.2], shape: 'round' },
  t34:       { name: 'T-34/85',    nation: 'su', role: '기동형',   mass: 32, climb: 32, hp: 700,  speed: 55, reverse: 15, accel: 4.5, turn: 42, turret: 20, reload: 3.9, ammo: 56,
    armor: { front: 45, side: 45, rear: 40, slope: 60 }, tArmor: { front: 90, side: 75, rear: 52 },
    gun: { cal: 85, pen: 140, vel: 800, len: 4.6, brake: false }, hull: [3.0, 1.1, 6.1], tur: [2.3, 0.8, 2.7, 0.3], shape: 'round' },
  tiger:     { name: '티거 I',     nation: 'de', role: '중장갑',   mass: 57, climb: 28, hp: 1100, speed: 38, reverse: 12, accel: 3.0, turn: 30, turret: 16, reload: 4.5, ammo: 92,
    armor: { front: 100, side: 80, rear: 80, slope: 10 }, tArmor: { front: 100, side: 80, rear: 80 },
    gun: { cal: 88, pen: 165, vel: 810, len: 5.0, brake: true }, hull: [3.4, 1.3, 6.3], tur: [2.7, 1.0, 3.0, 0.0], shape: 'box' },
  panther:   { name: '판터',       nation: 'de', role: '고관통',   mass: 45, climb: 30, hp: 900,  speed: 46, reverse: 12, accel: 3.5, turn: 32, turret: 20, reload: 3.4, ammo: 79,
    armor: { front: 80, side: 50, rear: 40, slope: 55 }, tArmor: { front: 100, side: 45, rear: 45 },
    gun: { cal: 75, pen: 185, vel: 925, len: 5.6, brake: true }, hull: [3.3, 1.2, 6.9], tur: [2.4, 0.9, 2.8, 0.2], shape: 'box' },
  churchill: { name: '처칠 VII',   nation: 'uk', role: '최중장갑', mass: 40, climb: 35, hp: 1200, speed: 20, reverse: 10, accel: 2.5, turn: 25, turret: 14, reload: 3.4, ammo: 84,
    armor: { front: 152, side: 95, rear: 50, slope: 0 }, tArmor: { front: 152, side: 95, rear: 95 },
    gun: { cal: 75, pen: 95, vel: 620, len: 3.8, brake: false }, hull: [3.25, 1.4, 7.4], tur: [2.2, 1.0, 2.2, 0.4], shape: 'box' },
  cromwell:  { name: '크롬웰',     nation: 'uk', role: '경전차',   mass: 28, climb: 30, hp: 600,  speed: 64, reverse: 22, accel: 5.0, turn: 48, turret: 26, reload: 2.8, ammo: 64,
    armor: { front: 76, side: 63, rear: 32, slope: 0 }, tArmor: { front: 76, side: 63, rear: 57 },
    gun: { cal: 75, pen: 95, vel: 620, len: 3.8, brake: false }, hull: [2.9, 1.1, 6.4], tur: [2.3, 0.9, 2.2, 0.3], shape: 'box' },
};

// ── 포탄 (계획서 4.2) ── pen: 관통력 배수, fall: km당 관통력 감쇠율, vel: 탄속 배수, ric: 도탄 각도(°)
const SHELLS = {
  AP:   { name: 'AP',   desc: '철갑탄',       pen: 1.0,  fall: 0.15, vel: 1.0,  dmg: 1.0,  ric: 70, drag: 0.04,
          info: '가장 기본적인 탄. 관통력·피해·탄도가 고르다. 어떤 상황에도 무난하다.' },
  APHE: { name: 'APHE', desc: '철갑고폭탄',   pen: 0.9,  fall: 0.15, vel: 0.97, dmg: 1.35, ric: 70, drag: 0.045, fire: 2, rack: 1.6,
          info: '관통한 뒤 안에서 터진다. 관통력은 조금 낮지만 피해가 크고 화재·탄약고 유폭이 잘 난다.' },
  APCR: { name: 'APCR', desc: '고속철갑탄',   pen: 1.3,  fall: 0.4,  vel: 1.15, dmg: 0.8,  ric: 68, drag: 0.09,
          info: '텅스텐 탄심. 가까이서 관통력이 높지만 멀어지면 빨리 약해진다. 피해는 작다.' },
  APDS: { name: 'APDS', desc: '분리철갑탄',   pen: 1.5,  fall: 0.3,  vel: 1.3,  dmg: 0.65, ric: 62, drag: 0.06,
          info: '가장 빠르고 관통력이 가장 높다. 대신 피해가 가장 작고, 경사 장갑에 쉽게 튕긴다.' },
  HE:   { name: 'HE',   desc: '고폭탄',       pen: 0,    fall: 0,    vel: 0.8,  dmg: 1.0,  ric: 90, splash: 5, drag: 0.05,
          info: '관통력은 거의 없지만 터지면서 주변 5m에 피해를 준다. 장갑이 얇은 곳이나 무리 지은 적에 좋다.' },
  HEAT: { name: 'HEAT', desc: '성형작약탄',   pen: 1.2,  fall: 0,    vel: 0.6,  dmg: 0.9,  ric: 80, drag: 0.06,
          info: '거리와 상관없이 관통력이 일정하다. 탄속이 느려 멀리 있는 적은 앞쪽을 겨냥해야 한다.' },
};
const SHELL_ORDER = ['AP', 'APHE', 'APCR', 'APDS', 'HE', 'HEAT'];
// 출격 시 탄종 2개 선택: 첫 번째 60%, 두 번째 40% 적재
const AI_LOADOUTS = [['AP', 'APCR'], ['APHE', 'HE'], ['APHE', 'APCR'], ['AP', 'HEAT'], ['APDS', 'HE'], ['APHE', 'APDS']];
function cleanLoadout(l) {
  if (!Array.isArray(l)) return null;
  const a = [...new Set(l.filter(k => SHELL_ORDER.includes(k)))].slice(0, 2);
  return a.length === 2 ? a : null;
}

// ── 부품(모듈) 손상: 0 정상, 1 손상, 2 파괴. 시간이 지나면 자동 수리 ──
const MODULES = {
  engine: { name: '엔진',         repair: 15 },   // 손상: 속도·가속 60%, 파괴: 이동 불가
  gun:    { name: '주포',         repair: 12 },   // 손상: 산포·재장전 증가, 파괴: 사격 불가
  ring:   { name: '포탑 구동',    repair: 10 },   // 손상: 포탑 선회 35%, 파괴: 포탑 고정
  trackL: { name: '왼쪽 궤도',    repair: 8 },    // 파괴: 이동 불가
  trackR: { name: '오른쪽 궤도',  repair: 8 },
};
const MOD_KEYS = Object.keys(MODULES);
const immobile = t => t.mod.trackL === 2 || t.mod.trackR === 2 || t.mod.engine === 2;

// ── 업그레이드 (전차별 모듈 0~5단계) ──
const UPGRADES = {
  engine: { name: '엔진 개량',     desc: '최고 속도 +3%, 가속 +6% (단계당)' },
  armor:  { name: '증가 장갑',     desc: '장갑 +4%, HP +3% (단계당)' },
  gun:    { name: '주포 개량',     desc: '관통력 +4%, 탄속 +2% (단계당)' },
  reload: { name: '장전수 훈련',   desc: '재장전 시간 -4% (단계당)' },
  turret: { name: '포탑 구동장치', desc: '포탑 선회 +8%, 차체 선회 +4% (단계당)' },
};

// ── 기관총 개량 (기관총마다 따로, 0~3단계) ──
const MG_UPG = {
  barrel: { name: '중총열',     desc: '피해 +10% (단계당)' },
  feed:   { name: '급탄 장치',  desc: '발사 속도 +10% (단계당)' },
  sight:  { name: '조준기',     desc: '정확도 +12%, 사거리 +6% (단계당)' },
  belt:   { name: '탄띠 확장',  desc: '한 번에 오래 쏨 (점사 +0.4초, 단계당)' },
};
const MG_UPG_MAX = 3, MG_UPG_COST = [800, 1800, 3500];
function cleanMgUp(u) { return Object.fromEntries(Object.keys(MG_UPG).map(k => [k, Math.max(0, Math.min(MG_UPG_MAX, Math.floor(Number(u && u[k]) || 0)))])); }

// ── 도색(스킨): 전차마다 4종. base 바탕색, blobs 얼룩, stripes 줄무늬, poly 각진 위장, wash 겨울 백색 칠, dots 점 ──
const SKINS = {
  sherman: [
    { id: 'std', name: '올리브 드랩', cost: 0, base: '#5a6232' },
    { id: 'normandy', name: '노르망디 위장', cost: 2500, base: '#5a6232', blobs: [['#2a2a22', 16, 20], ['#6f6248', 10, 18]] },
    { id: 'winter', name: '겨울 백색 칠', cost: 3000, base: '#5a6232', wash: '#e4e6e2' },
    { id: 'desert', name: '사막 모래색', cost: 3500, base: '#b9a274', blobs: [['#8a7552', 10, 26]] },
  ],
  t34: [
    { id: 'std', name: '4BO 녹색', cost: 0, base: '#4b5731' },
    { id: 'winter', name: '겨울 백색 칠', cost: 2500, base: '#4b5731', wash: '#e8eae6' },
    { id: 'stripe', name: '3색 줄무늬', cost: 3000, base: '#4b5731', stripes: [['#6b5638', 7, 34], ['#2b2c22', 6, 22]] },
    { id: 'guards', name: '근위대 붉은 별', cost: 4500, base: '#3f4a2a', poly: [['#565d38', 14, 40]], dots: '#7a2a1e' },
  ],
  tiger: [
    { id: 'std', name: '3색 얼룩', cost: 0, base: '#b39f6b', blobs: [['#5c6440', 9, 26], ['#6e4b33', 6, 22]] },
    { id: 'gray', name: '초기형 회색', cost: 2500, base: '#5c6066' },
    { id: 'winter', name: '겨울 백색 칠', cost: 3000, base: '#b39f6b', wash: '#e6e6e0' },
    { id: 'ambush', name: '매복 위장', cost: 5000, base: '#b39f6b', blobs: [['#53603b', 18, 24], ['#6b4630', 14, 20]], dots: '#c8b57c' },
  ],
  panther: [
    { id: 'std', name: '매복 위장', cost: 0, base: '#b8a46c', blobs: [['#53603b', 20, 26], ['#6b4630', 16, 22]], dots: '#56623c' },
    { id: 'yellow', name: '단색 다크옐로', cost: 2000, base: '#c4ad6e' },
    { id: 'stripe', name: '줄무늬 위장', cost: 3500, base: '#b8a46c', stripes: [['#53603b', 10, 18], ['#6b4630', 8, 14]] },
    { id: 'night', name: '야간 위장', cost: 5000, base: '#3f4530', poly: [['#6b4630', 12, 36], ['#b8a46c', 10, 20]] },
  ],
  churchill: [
    { id: 'std', name: '영국 갈색 녹색', cost: 0, base: '#625e3c' },
    { id: 'caunter', name: '캔터 위장', cost: 3000, base: '#b5ad8a', poly: [['#6c7058', 8, 60], ['#454a3c', 6, 40]] },
    { id: 'mickey', name: '미키마우스 위장', cost: 3500, base: '#625e3c', blobs: [['#2e2e28', 14, 30]] },
    { id: 'winter', name: '겨울 백색 칠', cost: 3000, base: '#625e3c', wash: '#e2e4de' },
  ],
  cromwell: [
    { id: 'std', name: 'SCC 15 올리브', cost: 0, base: '#625e3c' },
    { id: 'desert', name: '사막 라이트스톤', cost: 2500, base: '#c4b38a', blobs: [['#9c8a62', 8, 30]] },
    { id: 'disrupt', name: '분할 위장', cost: 3500, base: '#625e3c', poly: [['#2f2f28', 12, 38]] },
    { id: 'stripe', name: '줄무늬 위장', cost: 4000, base: '#6b6a44', stripes: [['#3a3a2e', 9, 20]] },
  ],
};
const skinOf = (type, id) => (SKINS[type] || []).find(s => s.id === id) || (SKINS[type] || [])[0];

// ── 전차장 기관총 (가까이 온 적에게 자동 점사) ──
// dmg: 한 발 피해, rate: 초당 발수, range: 사거리(m), spread: 산포(°), wound: 명중 시 상대 전차장 부상 확률, cost: 구매 가격
const MGUNS = {
  m1919: { name: 'M1919A4', cal: '.30구경 (7.62mm)', nation: 'us', dmg: 0.8, rate: 8,  range: 140, spread: 1.2, wound: 0.010, cost: 1500 },
  m2:    { name: 'M2 브라우닝', cal: '.50구경 (12.7mm)', nation: 'us', dmg: 2.0, rate: 8,  range: 190, spread: 1.0, wound: 0.022, cost: 4000 },
  mg34:  { name: 'MG34',     cal: '7.92mm',            nation: 'de', dmg: 0.8, rate: 14, range: 150, spread: 1.4, wound: 0.010, cost: 1500 },
  mg42:  { name: 'MG42',     cal: '7.92mm',            nation: 'de', dmg: 0.7, rate: 20, range: 150, spread: 1.9, wound: 0.010, cost: 3500 },
  dt:    { name: 'DT',       cal: '7.62mm',            nation: 'su', dmg: 0.9, rate: 10, range: 130, spread: 1.3, wound: 0.011, cost: 1500 },
  bren:  { name: '브렌',     cal: '.303구경 (7.7mm)',  nation: 'uk', dmg: 1.0, rate: 8,  range: 160, spread: 0.9, wound: 0.012, cost: 1500 },
};
const MG_DEFAULT = { us: 'm2', su: 'dt', de: 'mg34', uk: 'bren' };   // 국적 기본 장비 (무료)
function mgStats(type, up) {
  const b = MGUNS[type], u = cleanMgUp(up);
  return { type, dmg: b.dmg * (1 + 0.1 * u.barrel), rate: b.rate * (1 + 0.1 * u.feed), range: b.range * (1 + 0.06 * u.sight), spread: b.spread * (1 - 0.12 * u.sight), wound: b.wound, burst: 1.5 + 0.4 * u.belt };
}
const UPG_MAX = 5, UPG_COST = [1000, 2000, 3500, 5500, 8000];
// 업그레이드를 반영한 전차 수치 (원본은 건드리지 않음)
function applyUpgrades(base, upg) {
  const L = k => Math.max(0, Math.min(UPG_MAX, Math.floor((upg && upg[k]) || 0)));
  const d = JSON.parse(JSON.stringify(base)), e = L('engine'), a = L('armor'), g = L('gun'), r = L('reload'), tu = L('turret');
  d.speed *= 1 + 0.03 * e; d.reverse *= 1 + 0.03 * e; d.accel *= 1 + 0.06 * e;
  for (const k of ['front', 'side', 'rear']) { d.armor[k] *= 1 + 0.04 * a; d.tArmor[k] *= 1 + 0.04 * a; }
  d.hp = Math.round(d.hp * (1 + 0.03 * a));
  d.gun.pen *= 1 + 0.04 * g; d.gun.vel *= 1 + 0.02 * g;
  d.reload *= 1 - 0.04 * r;
  d.turret *= 1 + 0.08 * tu; d.turn *= 1 + 0.04 * tu;
  return d;
}

const DIFF = {
  easy:   { err: 1.2,  react: 0.9, lead: false },
  normal: { err: 0.6,  react: 0.5, lead: true },
  hard:   { err: 0.25, react: 0.3, lead: true },
};

// ── 지형 ──
// SHORTCUT: 높이맵 PNG 대신 수식(파형 + 언덕 + 평탄화). file:// 에서 이미지 픽셀을 읽을 수 없기 때문
// 수로(강·협곡): 선을 따라 땅을 파냄. w: 바닥 폭, bank: 비탈 폭, depth: 깊이. 다리 자리는 메워 둑길로 만듦
function polyDist(pts, x, z) { let d = Infinity; for (let i = 1; i < pts.length; i++) d = Math.min(d, distToSeg2(x, z, ...pts[i - 1], ...pts[i])); return d; }
function bridgeAxis(b) { const dx = Math.sin(b.rot) * b.len / 2, dz = Math.cos(b.rot) * b.len / 2; return [b.x - dx, b.z - dz, b.x + dx, b.z + dz]; }
function channelCut(c, bridges, x, z) {
  const d = polyDist(c.pts, x, z), hw = c.w / 2;
  if (d > hw + c.bank) return 0;
  const t = d < hw ? 1 : 1 - (d - hw) / c.bank, f = t * t * (3 - 2 * t);
  let fill = 0;
  if (c.water) for (const b of bridges || []) { const bd = distToSeg2(x, z, ...bridgeAxis(b)); if (bd < b.w / 2 + 5) fill = Math.max(fill, bd < b.w / 2 ? 1 : 1 - (bd - b.w / 2) / 5); }
  return c.depth * f * (1 - fill);
}
function heightFn(terrain) {
  const raw = (x, z) => {
    let h = 0;
    for (const [a, fx, fz, ph] of terrain.waves) h += a * Math.sin(x * fx + ph) * Math.cos(z * fz + ph * 0.7);
    for (const [hx, hz, r, hh] of terrain.hills) h += hh * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (r * r));
    for (const c of terrain.channels || []) h -= channelCut(c, terrain.bridges, x, z);
    return h;
  };
  const flats = (terrain.flats || []).map(([x, z, r]) => [x, z, r, raw(x, z)]);
  return (x, z) => {
    let h = raw(x, z);
    for (const [fx, fz, r, fh] of flats) {
      const d = Math.hypot(x - fx, z - fz);
      if (d < r * 1.5) { const f = d < r ? 1 : 1 - (d - r) / (r * 0.5); h += (fh - h) * f * f * (3 - 2 * f); }
    }
    return h;
  };
}

// ── 월드 (장애물 + 공간 격자) ──
// 소품 충돌 크기. breakable: 전차가 밀고 지나가면 쓰러짐
const PROPS = {
  wall: { r: 0.75, h: 1.3, breakable: true }, fence: { r: 0.5, h: 1.2, breakable: true }, hay: { r: 1.4, h: 1.9, breakable: true },
  crate: { r: 0.8, h: 1.1, breakable: true }, barrel: { r: 0.45, h: 1.0, breakable: true }, pole: { r: 0.3, h: 7.5, breakable: true },
  sandbag: { r: 0.9, h: 0.9, breakable: true }, wreck: { r: 3.2, h: 2.4, breakable: false },
  grave: { r: 0.35, h: 0.9, breakable: true }, hedgehog: { r: 1.0, h: 1.3, breakable: false }, truck: { r: 3.0, h: 2.8, breakable: false },
  cart: { r: 1.4, h: 1.6, breakable: true }, tent: { r: 2.2, h: 2.4, breakable: true }, well: { r: 1.2, h: 1.6, breakable: false },
  sign: { r: 0.3, h: 2.4, breakable: true }, water: { r: 6, h: 1.5, breakable: false }, soldier: { r: 0.35, h: 1.8, breakable: true },
  gun: { r: 1.6, h: 1.6, breakable: true }, post: { r: 0.6, h: 1.4, breakable: true }, logs: { r: 1.8, h: 1.3, breakable: true },
};
// 건물 내구도: 면적(m²)당 HP, 최대값. 0이 되면 무너져 낮은 잔해 더미가 됨
const BUILD_HP = { house: [18, 2200], barn: [14, 1800], church: [16, 3400], ruin: [20, 2600] };
const CELL = 16, OFF = 520, NCELL = Math.ceil(OFF * 2 / CELL);

function distToSeg2(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 ? clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1) : 0;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}

function buildWorld(map) {
  const height = heightFn({ ...map.terrain, bridges: map.bridges });
  const R = rng(map.seed || 1);
  const obstacles = [];
  const wp = Object.fromEntries(map.waypoints.map(w => [w.id, w]));
  const segs = [];
  for (const w of map.waypoints) for (const l of w.links) if (l > w.id) segs.push([w.x, w.z, wp[l].x, wp[l].z]);
  for (const rd of map.roads || []) for (let i = 1; i < rd.pts.length; i++) segs.push([...rd.pts[i - 1], ...rd.pts[i]]); // 도로 위에도 나무를 심지 않음
  const spawns = [...map.spawns.A, ...map.spawns.B];
  const clearOfPaths = (x, z, m) => segs.every(s => distToSeg2(x, z, ...s) > m) && spawns.every(s => Math.hypot(x - s[0], z - s[1]) > m + 15);
  const clearOfHouses = (x, z, m) => obstacles.every(o => o.kind === 'tree' || o.kind === 'bush' || Math.hypot(x - o.x, z - o.z) > o.r + m);
  const addOb = (o) => { o.i = obstacles.length; o.y = height(o.x, o.z); o.fallen = false; obstacles.push(o); };

  for (const o of map.buildings) {
    const w = o.w || 8, d = o.d || 8, [k, cap] = BUILD_HP[o.type] || [16, 2000], hp = Math.min(cap, Math.round(w * d * k));
    addOb({ kind: o.type, x: o.x, z: o.z, rot: o.rot || 0, w, d, h: o.h || 7, r: Math.hypot(w, d) / 2, breakable: false, s: 1, hp, maxHp: hp });
  }
  const prop = (kind, x, z, rot, extra) => addOb({ kind, x, z, rot: rot ?? R() * 6.28, s: 1, ...PROPS[kind], ...extra });
  // 강물: 물길을 따라 지나갈 수 없는 원기둥 (다리 위는 비움). 시야·포탄 궤적은 물 위로 통과
  for (const c of map.terrain.channels || []) {
    if (!c.water) continue;
    for (let i = 1; i < c.pts.length; i++) {
      const [x1, z1] = c.pts[i - 1], [x2, z2] = c.pts[i], L = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(L / 5);
      for (let k = 0; k < n; k++) {
        const x = x1 + (x2 - x1) * k / n, z = z1 + (z2 - z1) * k / n;
        if (Math.abs(x) > 420 || Math.abs(z) > 420) continue;
        if ((map.bridges || []).some(b => distToSeg2(x, z, ...bridgeAxis(b)) < b.w / 2 + c.w / 2 + 2)) continue;
        addOb({ kind: 'water', x, z, rot: 0, s: 1, r: c.w / 2 + 1.5, h: c.depth * 0.6, breakable: false });
      }
    }
  }
  for (const [x, z, sc] of map.boulders || []) addOb({ kind: 'rock', x, z, s: sc, r: sc * 0.9, h: sc * 1.2, rot: R() * 6.28, breakable: false });
  for (const o of map.props || []) prop(o.type, o.x, o.z, o.rot, o.tank ? { tank: o.tank } : null);
  const line = (pts, kind, step) => {
    for (let i = 1; i < pts.length; i++) {
      const [x1, z1] = pts[i - 1], [x2, z2] = pts[i], L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / step));
      for (let k = 0; k < n; k++) prop(kind, x1 + (x2 - x1) * (k + 0.5) / n, z1 + (z2 - z1) * (k + 0.5) / n, Math.atan2(x2 - x1, z2 - z1), { len: L / n });
    }
  };
  for (const l of map.walls || []) line(l, 'wall', 1.4);
  for (const l of map.hedgehogs || []) line(l, 'hedgehog', 4.5);
  // 과수원: 격자로 심은 작은 과일나무 [x, z, 폭, 깊이, 간격]
  for (const [cx, cz, w, d, sp] of map.orchards || []) for (let x = cx - w / 2; x <= cx + w / 2; x += sp) for (let z = cz - d / 2; z <= cz + d / 2; z += sp) {
    const px = x + (R() - 0.5), pz = z + (R() - 0.5);
    if (!clearOfPaths(px, pz, 8)) continue;
    const s = 0.5 + R() * 0.15; addOb({ kind: 'tree', x: px, z: pz, s, r: 0.35, h: 5, rot: R() * 6.28, breakable: true, leaf: 'fruit' });
  }
  for (const l of map.fences || []) line(l, 'fence', 2.4);
  for (const [ri, spacing, off] of map.poles || []) {                // 도로를 따라 전신주
    const pts = map.roads[ri].pts;
    for (let i = 1; i < pts.length; i++) {
      const [x1, z1] = pts[i - 1], [x2, z2] = pts[i], L = Math.hypot(x2 - x1, z2 - z1), nx = -(z2 - z1) / L, nz = (x2 - x1) / L;
      for (let d = spacing / 2; d < L; d += spacing) prop('pole', x1 + (x2 - x1) * d / L + nx * off, z1 + (z2 - z1) * d / L + nz * off, Math.atan2(x2 - x1, z2 - z1));
    }
  }
  const tree = (x, z) => { const s = 0.8 + R() * 0.6; addOb({ kind: 'tree', x, z, s, r: 0.5 * s, h: 9 * s, rot: R() * 6.28, breakable: true, leaf: R() < 0.4 ? 'oak' : 'pine' }); };
  // 무작위 배치도 점대칭으로: 짝(중심이 원점 대칭인 영역)이 있으면 같은 자리를 뒤집어 함께 놓아 양 팀 엄폐를 똑같이
  const ok2 = (x, z, pr, hr) => clearOfPaths(x, z, pr) && clearOfHouses(x, z, hr) && clearOfPaths(-x, -z, pr) && clearOfHouses(-x, -z, hr);
  const paired = (list, key) => { const used = new Set(), out = []; list.forEach((a, i) => { if (used.has(i)) return; const [ax, az] = key(a); const j = list.findIndex((b, k) => k > i && !used.has(k) && key(b)[0] === -ax && key(b)[1] === -az); if (j >= 0) used.add(j); out.push([a, j >= 0]); }); return out; };
  for (const [[cx, cz, w, d, n], mir] of paired(map.forests, f => f)) {
    for (let k = 0, tries = 0; k < n && tries < n * 6; tries++) {
      const x = cx + (R() - 0.5) * w, z = cz + (R() - 0.5) * d;
      if (mir ? !ok2(x, z, 9, 3) : !clearOfPaths(x, z, 9) || !clearOfHouses(x, z, 3)) continue;
      tree(x, z); if (mir) { const t = obstacles[obstacles.length - 1]; addOb({ ...t, x: -x, z: -z, i: undefined }); } k++;
    }
  }
  for (let k = 0, tries = 0; k < map.scatterTrees && tries < 5000; tries++) {
    const x = (R() * 2 - 1) * 380, z = (R() * 2 - 1) * 380;
    if (!ok2(x, z, 10, 4)) continue;
    tree(x, z); const t = obstacles[obstacles.length - 1]; addOb({ ...t, x: -x, z: -z, i: undefined }); k += 2;
  }
  for (const [sc, mir] of paired(map.scatter || [], a => [a.area[0], a.area[1]])) {
    const [cx, cz, w, d] = sc.area;
    for (let k = 0, tries = 0; k < sc.n && tries < sc.n * 20; tries++) {
      const x = cx + (R() - 0.5) * w, z = cz + (R() - 0.5) * d;
      if (mir ? !ok2(x, z, 7, 2) : !clearOfPaths(x, z, 7) || !clearOfHouses(x, z, 2)) continue;
      prop(sc.type, x, z); if (mir) { const t = obstacles[obstacles.length - 1]; addOb({ ...t, x: -x, z: -z, rot: t.rot + Math.PI, i: undefined }); } k++;
    }
  }
  for (const [x1, z1, x2, z2] of map.hedges) {
    const L = Math.hypot(x2 - x1, z2 - z1), n = Math.floor(L / 2.5);
    for (let k = 0; k <= n; k++) {
      const x = x1 + (x2 - x1) * k / n + (R() - 0.5), z = z1 + (z2 - z1) * k / n + (R() - 0.5);
      addOb({ kind: 'bush', x, z, s: 0.8 + R() * 0.5, r: 1.0, h: 2.2, rot: R() * 6.28, breakable: true });
    }
  }
  for (let k = 0, tries = 0; k < map.rocks && tries < 5000; tries++) {
    const x = (R() * 2 - 1) * 380, z = (R() * 2 - 1) * 380;
    if (!ok2(x, z, 14, 4)) continue;
    const s = 1.5 + R() * 2.5, rot = R() * 6.28;
    addOb({ kind: 'rock', x, z, s, r: s * 0.9, h: s * 1.2, rot, breakable: false }); addOb({ kind: 'rock', x: -x, z: -z, s, r: s * 0.9, h: s * 1.2, rot: rot + Math.PI, breakable: false }); k += 2;
  }

  // 보병: 참호 속 병사·대전차포 진지·천막/트럭 옆 병사 (RNG를 쓰지 않아 다른 배치는 그대로)
  const face = (x, z) => Math.atan2(-x, -z);                                    // 맵 중앙(적 방향)을 바라봄
  for (const tr of map.trenches || []) {
    tr.forEach(([x, z], i) => { if (i % 2 === 0 || i === tr.length - 1) prop('soldier', x, z, face(x, z), { pose: (i + 1) % 3 === 0 ? 2 : 1, side: x + z < 0 ? 0 : 1 }); });
    const [ax, az] = tr[0], [bx, bz] = tr[1], L = Math.hypot(bx - ax, bz - az) || 1, gx = ax - (bx - ax) / L * 7, gz = az - (bz - az) / L * 7;
    if (clearOfPaths(gx, gz, 6)) {
      prop('gun', gx, gz, face(gx, gz));
      [[-1.9, -0.3, 2], [1.9, -0.8, 0], [0, -3.6, 3]].forEach(([dx, dz, pose]) => { const c = Math.cos(face(gx, gz)), sn = Math.sin(face(gx, gz)); prop('soldier', gx + dx * c + dz * sn, gz - dx * sn + dz * c, face(gx, gz) + (pose === 3 ? 2.6 : 0), { pose, side: gx + gz < 0 ? 0 : 1 }); });
    }
  }
  obstacles.filter(o => o.kind === 'tent' || o.kind === 'truck').forEach((o, i) => {
    if (i % 2) return;
    const x = o.x + Math.cos(o.rot) * 3.5, z = o.z - Math.sin(o.rot) * 3.5;
    if (clearOfPaths(x, z, 4)) prop('soldier', x, z, o.rot + 1.2 + i, { pose: i % 4 === 0 ? 3 : 0, side: x + z < 0 ? 0 : 1 });
  });

  const cells = new Array(NCELL * NCELL);
  for (const o of obstacles) {
    const i0 = Math.floor((o.x - o.r + OFF) / CELL), i1 = Math.floor((o.x + o.r + OFF) / CELL);
    const j0 = Math.floor((o.z - o.r + OFF) / CELL), j1 = Math.floor((o.z + o.r + OFF) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) (cells[i * NCELL + j] ||= []).push(o);
  }
  return { height, obstacles, cells };
}

function forCells(game, x0, z0, x1, z1, fn) {
  const ci = v => clamp(Math.floor((v + OFF) / CELL), 0, NCELL - 1);
  const i0 = ci(Math.min(x0, x1)), i1 = ci(Math.max(x0, x1)), j0 = ci(Math.min(z0, z1)), j1 = ci(Math.max(z0, z1));
  const stamp = ++game.stamp;
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const arr = game.cells[i * NCELL + j];
    if (arr) for (const o of arr) if (o._s !== stamp) { o._s = stamp; fn(o); }
  }
}

// 선분(o + dir*t, 0..L)과 장애물 원기둥의 교차 거리
function segCircle(o, dir, L, ob, r = ob.r) {
  const px = o.x - ob.x, pz = o.z - ob.z, a = dir.x * dir.x + dir.z * dir.z;
  if (a < 1e-9) return null;
  const b = 2 * (px * dir.x + pz * dir.z), c = px * px + pz * pz - r * r, disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  let t = (-b - Math.sqrt(disc)) / (2 * a);
  if (c < 0) t = 0;
  if (t < 0 || t > L) return null;
  const y = o.y + dir.y * t;
  return y > ob.y - 1 && y < ob.y + ob.h ? t : null;
}

// ── 탱크 좌표계 ──
function frame(t, noSusp) {
  const Y = t.up, f = V(Math.sin(t.yaw), 0, Math.cos(t.yaw));
  let X = norm(cross(Y, f)), Z = cross(X, Y), Yp = Y;
  if (!noSusp && (t.sp || t.sr)) {
    // 서스펜션: 피치(앞뒤 끄덕임, +면 앞이 들림)와 롤(좌우 기울기)
    const cp = Math.cos(t.sp || 0), sp = Math.sin(t.sp || 0), cr = Math.cos(t.sr || 0), sr = Math.sin(t.sr || 0);
    const Z1 = add(mul(Z, cp), mul(Y, sp)), Y1 = sub(mul(Y, cp), mul(Z, sp));
    const X2 = add(mul(X, cr), mul(Y1, sr)), Y2 = sub(mul(Y1, cr), mul(X, sr));
    X = X2; Yp = Y2; Z = Z1;
  }
  return { X, Y: Yp, Z, o: V(t.x, t.y, t.z) };
}
const toWorld = (F, l) => V(F.o.x + F.X.x * l.x + F.Y.x * l.y + F.Z.x * l.z, F.o.y + F.X.y * l.x + F.Y.y * l.y + F.Z.y * l.z, F.o.z + F.X.z * l.x + F.Y.z * l.y + F.Z.z * l.z);
const dirWorld = (F, l) => V(F.X.x * l.x + F.Y.x * l.y + F.Z.x * l.z, F.X.y * l.x + F.Y.y * l.y + F.Z.y * l.z, F.X.z * l.x + F.Y.z * l.y + F.Z.z * l.z);
const dirLocal = (F, w) => V(dot(w, F.X), dot(w, F.Y), dot(w, F.Z));

function gun(t) {
  const F = frame(t), d = t.d, base = 0.5 + d.hull[1];
  const [, th, tl, tz] = d.tur;
  const pivL = add(V(0, base, tz), rotY(V(0, th / 2, tl / 2), t.ty));
  const dirL = V(Math.sin(t.ty) * Math.cos(t.gp), Math.sin(t.gp), Math.cos(t.ty) * Math.cos(t.gp));
  const pivot = toWorld(F, pivL), dir = dirWorld(F, dirL);
  return { pivot, dir, muzzle: add(pivot, mul(dir, d.gun.len)), F };
}

// 피격 판정용 상자 2개 (차체, 포탑)
function boxes(t) {
  const F = frame(t), d = t.d, [w, h, l] = d.hull, base = 0.5 + h;
  const [tw, th, tl, tz] = d.tur, c = Math.cos(t.ty), s = Math.sin(t.ty);
  return [
    { part: 'hull', c: toWorld(F, V(0, base / 2, 0)), X: F.X, Y: F.Y, Z: F.Z, half: [w / 2, base / 2, l / 2], armor: d.armor },
    { part: 'turret', c: toWorld(F, V(0, base + th / 2, tz)), X: add(mul(F.X, c), mul(F.Z, -s)), Y: F.Y, Z: add(mul(F.X, s), mul(F.Z, c)),
      half: [tw / 2, th / 2, tl / 2], armor: d.tArmor },
    barrelBox(t, F),
  ];
}
// 포신: 가늘고 긴 상자 (맞으면 주포 손상·파괴)
function barrelBox(t, F) {
  const g = gun(t), L = t.d.gun.len, r = t.d.gun.cal / 1000 * 1.6 + 0.03;
  const X = norm(cross(F.Y, g.dir)), Y = cross(g.dir, X);
  return { part: 'barrel', c: add(g.pivot, mul(g.dir, L * 0.55)), X, Y, Z: g.dir, half: [r, r, L * 0.45], armor: { front: 25, side: 25, rear: 25 } };
}

function rayBox(o, dir, maxT, b) {
  const d = sub(o, b.c), axes = [b.X, b.Y, b.Z];
  let tmin = 0, tmax = maxT, face = -1, sign = 0;
  for (let i = 0; i < 3; i++) {
    const e = dot(axes[i], d), f = dot(axes[i], dir), h = b.half[i];
    if (Math.abs(f) < 1e-9) { if (Math.abs(e) > h) return null; continue; }
    let t1 = (-h - e) / f, t2 = (h - e) / f, s1 = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s1 = 1; }
    if (t1 > tmin) { tmin = t1; face = i; sign = s1; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  return face < 0 ? null : { t: tmin, face, sign };
}

// 선분 충돌: 탱크 → 장애물 → 지형 중 가장 가까운 것
function hitSegment(game, o, dir, L, skipId) {
  let best = null;
  const mx = o.x + dir.x * L / 2, mz = o.z + dir.z * L / 2;
  for (const t of game.tanks) {
    if (t.id === skipId || Math.hypot(t.x - mx, t.z - mz) > L / 2 + 6) continue;
    for (const b of boxes(t)) {
      const h = rayBox(o, dir, L, b);
      if (h && (!best || h.t < best.t)) best = { t: h.t, kind: 'tank', tank: t, box: b, face: h.face, sign: h.sign };
    }
  }
  forCells(game, o.x, o.z, o.x + dir.x * L, o.z + dir.z * L, ob => {
    if (ob.fallen) return;
    const t = segCircle(o, dir, L, ob);
    if (t != null && (!best || t < best.t)) best = { t, kind: 'obstacle', ob };
  });
  const lim = best ? best.t : L;
  for (let s = 0.5; s <= lim; s += 1.5) {
    if (o.y + dir.y * s < game.height(o.x + dir.x * s, o.z + dir.z * s)) { best = { t: s, kind: 'ground' }; break; }
  }
  return best;
}

function raycast(game, o, dir, max, skipId) {
  const h = hitSegment(game, o, dir, max, skipId);
  return h ? h.t : max;
}

// 시야 (지형, 건물·바위, 숲)
function eye(t) { return V(t.x, t.y + 0.6 + t.d.hull[1] + t.d.tur[1], t.z); }
function center(t) { return V(t.x, t.y + 1.4, t.z); }
function los(game, from, to) {
  const d = sub(to, from), L = len(d), dir = mul(d, 1 / L);
  for (let s = 4; s < L - 3; s += 4) if (from.y + dir.y * s < game.height(from.x + dir.x * s, from.z + dir.z * s) + 0.2) return false;
  let trees = 0, blocked = false;
  forCells(game, from.x, from.z, to.x, to.z, ob => {
    if (blocked || ob.fallen || ob.kind === 'bush' || ob.kind === 'water') return;
    if (ob.kind === 'tree') { if (distToSeg2(ob.x, ob.z, from.x, from.z, to.x, to.z) < 2.5) trees++; }
    else if (segCircle(from, dir, L, ob, ob.r * 0.8) != null) blocked = true;
  });
  return !blocked && !(trees >= 3 && L > 150);
}

// ── 게임 생성 ──
// AI 붙이기 (경기 시작 시, 또는 멀티에서 연결이 끊긴 플레이어의 탱크를 이어받을 때)
function makeAI(game, t, difficulty) {
  const lanes = ['C', 'L', 'R', 'C', 'R'];
  const route = game.map.routes[lanes[t.index % lanes.length]].slice();
  if (t.team === 'B') route.reverse();
  let wp = 1, best = Infinity; // 가장 가까운 웨이포인트부터 이어서 진행
  route.forEach((id, i) => { const w = game.wp[id], dd = Math.hypot(w.x - t.x, w.z - t.z); if (dd < best) { best = dd; wp = Math.max(1, i); } });
  t.ai = { diff: DIFF[difficulty] || DIFF.normal, route, wp, target: null, los: false, seen: 0, stuck: 0, unstick: 0, unstickTurn: 1, errX: 0, errY: 0, retreat: false };
}

function makeTank(game, id, slot, index) {
  const d = slot.upg ? applyUpgrades(TANKS[slot.tank], slot.upg) : TANKS[slot.tank];
  const sp = game.map.spawns[slot.team][index % game.map.spawns[slot.team].length];
  const loadout = cleanLoadout(slot.shells) || (slot.ai ? AI_LOADOUTS[Math.floor(game.rand() * AI_LOADOUTS.length)] : ['AP', 'APCR']);
  const ammo = Object.fromEntries(SHELL_ORDER.map(k => [k, 0]));
  ammo[loadout[0]] = Math.round(d.ammo * 0.6); ammo[loadout[1]] = d.ammo - ammo[loadout[0]];
  const t = {
    id, name: slot.name, team: slot.team, type: slot.tank, d,
    x: sp[0], z: sp[1], y: 0, yaw: sp[2], v: 0, ty: 0, gp: 0, up: V(0, 1, 0), vel: V(),
    vx: 0, vz: 0, w: 0, sp: 0, spv: 0, sr: 0, srv: 0,   // 평면 속도, 선회 각속도, 서스펜션 피치·롤과 그 속도
    hp: d.hp, alive: true, reload: 0, shell: loadout[0], loadout, ammo, fire: 0, track: 0, ammoRack: false,
    mg: mgStats(MGUNS[slot.mg] ? slot.mg : MG_DEFAULT[d.nation], slot.mgUp), skin: slot.skin ? skinOf(slot.tank, slot.skin).id : slot.ai ? SKINS[slot.tank][Math.floor(game.rand() * SKINS[slot.tank].length)].id : 'std', mgs: { cd: 0, burst: 0, pause: 0, target: null }, mgDown: 0,
    mod: Object.fromEntries(MOD_KEYS.map(k => [k, 0])), modT: Object.fromEntries(MOD_KEYS.map(k => [k, 0])), revealed: 0, lastBy: null,
    input: { throttle: 0, turn: 0, brake: false, aim: null, fire: false, shell: null },
    stats: { shots: 0, hits: 0, dmgDealt: 0, dmgTaken: 0, kills: 0, used: Object.fromEntries(SHELL_ORDER.map(k => [k, 0])), longest: 0 },
    ai: null,
  };
  t.y = game.height(t.x, t.z);
  t.index = index;
  if (slot.ai) makeAI(game, t, slot.difficulty);
  return t;
}

function createGame(opts) {
  const map = opts.map, world = buildWorld(map);
  const game = {
    map, height: world.height, obstacles: world.obstacles, cells: world.cells, stamp: 0,
    tanks: [], shells: [], events: [], state: 'countdown', clock: opts.countdown ?? 5, time: 0, timeLimit: opts.timeLimit ?? 480,
    tick: 0, nextShell: 0, visible: { A: new Set(), B: new Set() }, result: null, rand: rng(opts.seed ?? 1),
    wp: Object.fromEntries(map.waypoints.map(w => [w.id, w])),
  };
  const idx = { A: 0, B: 0 };
  opts.slots.forEach((s, i) => game.tanks.push(makeTank(game, i, s, idx[s.team]++)));
  return game;
}

// ── 손상 (계획서 4.4, 4.5) ──
function damage(game, t, amt, by) {
  if (!t.alive || amt <= 0) return 0;
  amt = Math.min(amt, t.hp);
  t.hp -= amt;
  t.stats.dmgTaken += amt;
  if (by && by !== t) by.stats.dmgDealt += amt;
  if (t.hp <= 0) {
    t.alive = false; t.v = 0; t.fire = 0; t.vel = V();
    if (by && by.team !== t.team) by.stats.kills++;
    game.events.push({ type: 'destroyed', target: t.id, by: by ? by.id : null, ammo: t.ammoRack });
  }
  return amt;
}

function baseDamage(shooter) { return shooter.d.gun.cal * 3; }

function splash(game, shell, p, excludeId) {
  const S = SHELLS[shell.type];
  if (!S.splash) return;
  const by = game.tanks[shell.owner];
  forCells(game, p.x - S.splash, p.z - S.splash, p.x + S.splash, p.z + S.splash, ob => {   // 폭발 반경 안의 나무·소품도 쓰러짐
    if (ob.breakable && !ob.fallen && Math.hypot(ob.x - p.x, ob.z - p.z) < S.splash * 0.7 + ob.r) breakObstacle(game, ob, Math.atan2(ob.x - p.x, ob.z - p.z));
  });
  for (const t of game.tanks) {
    if (!t.alive || t.id === excludeId) continue;
    const d = len(sub(center(t), p));
    if (d < S.splash) { t.lastBy = by.id; damage(game, t, baseDamage(by) * 0.4 * (1 - 0.8 * d / S.splash), by); }
  }
}

// 장갑 판정 (실제 명중과 킬캠 예측이 같은 식을 씀)
function armorCheck(game, s, dir, hit, dist) {
  const S = SHELLS[s.type], shooter = game.tanks[s.owner], b = hit.box, axes = [b.X, b.Y, b.Z];
  let n = mul(axes[hit.face], hit.sign), armor;
  if (hit.face === 2) armor = hit.sign > 0 ? b.armor.front : b.armor.rear;
  else if (hit.face === 0) armor = b.armor.side;
  else armor = 20; // 상면·하면
  if (b.part === 'hull' && hit.face === 2 && hit.sign > 0 && b.armor.slope) {
    const sl = b.armor.slope * DEG;
    n = add(mul(b.Z, Math.cos(sl)), mul(b.Y, Math.sin(sl)));
  }
  const cosA = -dot(dir, n);
  const angle = Math.acos(clamp(cosA, -1, 1)) / DEG;
  const pen = s.type === 'HE' ? shooter.d.gun.cal * 0.35 : shooter.d.gun.pen * S.pen * Math.max(0.2, 1 - S.fall * dist / 1000);
  const eff = cosA > 0.02 ? armor / cosA : 9999;
  const result = angle > S.ric ? 'ricochet' : eff > pen ? 'blocked' : 'pen';
  return { n, angle, armor, eff, pen, result, face: ['side', 'top', hit.sign > 0 ? 'front' : 'rear'][hit.face] };
}

// 포탄을 앞으로 시뮬레이션해 무엇에 맞을지 미리 봄 (상태 변경 없음). 킬캠 시작 판단용
function peekShell(game, s, maxSteps = 24) {
  let x = s.x, y = s.y, z = s.z, vx = s.vx, vy = s.vy, vz = s.vz, dist = s.dist;
  for (let i = 0; i < maxSteps; i++) {
    ({ x: vx, y: vy, z: vz } = shellVel(s.type, V(vx, vy, vz)));
    const sp = Math.hypot(vx, vy, vz), dir = V(vx / sp, vy / sp, vz / sp), L = sp * DT;
    const hit = hitSegment(game, V(x, y, z), dir, L, s.age + i * DT < 0.1 ? s.owner : -1);
    if (hit) return { steps: i, hit, pos: V(x + dir.x * hit.t, y + dir.y * hit.t, z + dir.z * hit.t), info: hit.kind === 'tank' ? armorCheck(game, s, dir, hit, dist + hit.t) : null };
    x += vx * DT; y += vy * DT; z += vz * DT; dist += L;
  }
  return null;
}

function resolveHit(game, s, p, dir, hit) {
  const S = SHELLS[s.type], shooter = game.tanks[s.owner];
  const dist = s.dist + hit.t;
  const ev = { type: 'hit', shell: s.type, shellId: s.id, owner: s.owner, pos: p, dir, dist, kind: hit.kind, target: null, damage: 0 };
  game.events.push(ev);

  if (hit.kind !== 'tank') {
    ev.result = hit.kind;
    if (hit.kind === 'obstacle' && hit.ob.breakable && s.type !== 'HEAT') breakObstacle(game, hit.ob, Math.atan2(dir.x, dir.z));
    if (hit.kind === 'obstacle' && hit.ob.hp > 0) damageBuilding(game, hit.ob, baseDamage(shooter) * S.dmg * (s.type === 'HE' ? 2 : 1), p, dir);
    splash(game, s, p, null);
    return;
  }

  const t = hit.tank, b = hit.box;
  const { n, angle, armor, eff, pen, face, result } = armorCheck(game, s, dir, hit, dist);
  Object.assign(ev, { target: t.id, normal: n, angle, armor, eff, pen, part: b.part, face });

  if (!t.alive) { ev.result = 'wreck'; splash(game, s, p, t.id); return; }
  if (t.team !== shooter.team) { shooter.stats.hits++; shooter.stats.longest = Math.max(shooter.stats.longest, dist); }
  t.lastBy = shooter.id;
  { // 피격 충격: 맞은 방향으로 차체가 흔들림
    const F = frame(t, true), kick = shooter.d.gun.cal / t.d.mass * 0.03, lz = dot(dir, F.Z), lx = dot(dir, F.X);
    t.spv += lz * kick; t.srv -= lx * kick;
  }

  const base = baseDamage(shooter);
  if (result === 'ricochet') {
    ev.result = 'ricochet';
  } else if (result === 'blocked') {
    ev.result = 'blocked';
    if (s.type === 'HE') ev.damage = damage(game, t, base * 0.25, shooter);
  } else {
    ev.result = 'pen';
    const rack = b.part === 'barrel' ? 0 : (hit.face === 0 ? 0.15 : 0.03) * (S.rack || 1);
    if (game.rand() < rack) {
      ev.result = 'ammo'; t.ammoRack = true;
      ev.damage = damage(game, t, t.hp, shooter);
    } else {
      ev.damage = damage(game, t, base * S.dmg * (b.part === 'barrel' ? 0.05 : 0.9 + game.rand() * 0.2), shooter);
      if (t.alive && b.part !== 'barrel' && game.rand() < 0.12 * (S.fire || 1)) { t.fire = 10; ev.fire = true; }
    }
  }
  if (t.alive) hitModules(game, t, b, p, ev, S);
  splash(game, s, p, t.id);
}

// 맞은 위치(상자 안 좌표)로 부품 손상 판정
function hitModules(game, t, b, p, ev, S) {
  const dd = sub(p, b.c), u = V(dot(dd, b.X) / b.half[0], dot(dd, b.Y) / b.half[1], dot(dd, b.Z) / b.half[2]);
  ev.local = u;                                         // 화면에서 구멍·부품 이탈 위치에 사용
  const R = game.rand, res = ev.result, pen = res === 'pen';
  const mods = [];
  const set = (k, lvl) => {
    if (t.mod[k] >= lvl) return;
    t.mod[k] = lvl; t.modT[k] = MODULES[k].repair * (lvl === 2 ? 1 : 0.6);
    mods.push({ k, s: lvl });
  };
  if (b.part === 'barrel') set('gun', res === 'ricochet' ? 1 : 2);
  else if (b.part === 'hull') {
    const trackZone = Math.abs(u.x) > 0.6 && u.y < 0.1;           // 옆면 아래쪽 = 궤도·바퀴
    if (trackZone && res !== 'ricochet' && R() < (pen ? 0.8 : 0.45)) set(u.x > 0 ? 'trackL' : 'trackR', 2);
    if (pen && u.z < -0.3) {                                      // 뒤쪽 = 엔진실
      set('engine', R() < 0.45 ? 2 : 1);
      if (R() < 0.4 * (S.fire || 1)) { t.fire = 10; ev.fire = true; }
    } else if (pen && u.z > 0.55 && u.y < 0.3 && R() < 0.5) set('engine', 1);   // 앞 아래 = 변속기
    else if (!pen && res !== 'ricochet' && u.z < -0.5 && R() < 0.25) set('engine', 1);
  } else if (b.part === 'turret') {
    const mantlet = u.z > 0.5 && Math.abs(u.x) < 0.5;              // 포탑 정면 가운데 = 포방패·포
    if (pen && mantlet) set('gun', R() < 0.5 ? 2 : 1);
    else if (pen && R() < 0.4) set('ring', R() < 0.4 ? 2 : 1);
    else if (res === 'blocked' && mantlet && R() < 0.3) set('gun', 1);
  }
  if (mods.length) ev.mods = mods;
}

// 건물 피해: 맞은 자리 기록(화면에서 구멍), HP가 다하면 붕괴 → 낮은 잔해 더미(포탑 높이 시야는 통과)
function damageBuilding(game, ob, amt, p, dir) {
  if (ob.collapsed) return;
  ob.hp = Math.max(0, ob.hp - amt);
  game.events.push({ type: 'bdmg', i: ob.i, pos: p, dir, hp: ob.hp / ob.maxHp });
  if (ob.hp <= 0) { collapseBuilding(ob); game.events.push({ type: 'collapse', i: ob.i }); }
}
function collapseBuilding(ob) { ob.collapsed = true; ob.hp = 0; ob.h = Math.min(ob.h, 2.2); ob.r *= 0.7; }

function breakObstacle(game, ob, dirYaw) {
  if (ob.fallen) return;
  ob.fallen = true; ob.fallDir = dirYaw;
  game.events.push({ type: 'break', i: ob.i, dir: dirYaw });
}

// ── 사격 ──
function tryFire(game, t) {
  if (!t.alive || t.reload > 0 || game.state !== 'battle' || t.ammo[t.shell] <= 0 || t.mod.gun === 2) return;   // 주포 파괴 시 사격 불가
  const g = gun(t), S = SHELLS[t.shell], v = t.d.gun.vel * S.vel;
  // 이동 중이면 산포 증가
  const spread = Math.tan((0.12 + Math.abs(t.v) * 0.07 + (t.mod.gun === 1 ? 0.5 : 0)) * DEG);
  const dir = norm(add(g.dir, V((game.rand() * 2 - 1) * spread, (game.rand() * 2 - 1) * spread, (game.rand() * 2 - 1) * spread)));
  t.ammo[t.shell]--; t.reload = t.d.reload * (t.mod.gun === 1 ? 1.3 : 1); t.revealed = 3;
  { // 반동: 포탑 방향 반대로 차체가 흔들림 (구경이 크고 전차가 가벼울수록 큼)
    const kick = t.d.gun.cal / t.d.mass * 0.02;
    t.spv -= Math.cos(t.ty) * kick; t.srv += Math.sin(t.ty) * kick;
  }
  t.stats.shots++; t.stats.used[t.shell]++;
  const s = { id: game.nextShell++, owner: t.id, type: t.shell, x: g.muzzle.x, y: g.muzzle.y, z: g.muzzle.z, vx: dir.x * v, vy: dir.y * v, vz: dir.z * v, age: 0, dist: 0 };
  game.shells.push(s);
  game.events.push({ type: 'fire', tank: t.id, shell: t.shell, pos: g.muzzle, dir, id: s.id, v });
  if (t.ammo[t.shell] <= 0) { const next = SHELL_ORDER.find(k => t.ammo[k] > 0); if (next) t.shell = next; }
}

function stepShells(game) {
  for (const s of game.shells) {
    const o = V(s.x, s.y, s.z);
    const vel = shellVel(s.type, V(s.vx, s.vy, s.vz)); s.vx = vel.x; s.vy = vel.y; s.vz = vel.z;
    const sp = len(vel), dir = mul(vel, 1 / sp), L = sp * DT;
    const hit = hitSegment(game, o, dir, L, s.age < 0.1 ? s.owner : -1);
    if (hit) { resolveHit(game, s, add(o, mul(dir, hit.t)), dir, hit); s.dead = true; continue; }
    s.x += s.vx * DT; s.y += s.vy * DT; s.z += s.vz * DT;
    s.age += DT; s.dist += L;
    if (s.age > 6 || Math.abs(s.x) > 500 || Math.abs(s.z) > 500) s.dead = true;
  }
  game.shells = game.shells.filter(s => !s.dead);
}

// 포탄 속도 한 스텝 갱신: 중력 + 공기저항
function shellVel(type, v) {
  const k = 1 - SHELLS[type].drag * DT;
  return V(v.x * k, (v.y - G * DT) * k, v.z * k);
}

// 현재 탄종의 탄착 예상 지점 (조준 HUD용)
function predictImpact(game, t) {
  const g = gun(t), v = t.d.gun.vel * SHELLS[t.shell].vel;
  let p = g.muzzle, vel = mul(g.dir, v);
  for (let i = 0; i < 300; i++) {
    const nv = shellVel(t.shell, vel), sp = len(nv), dir = mul(nv, 1 / sp);
    const h = hitSegment(game, p, dir, sp * DT, t.id);
    if (h) return add(p, mul(dir, h.t));
    p = add(p, mul(nv, DT)); vel = nv;
  }
  return p;
}

// ── 탱크 이동 ──
const LIMIT = 390;
function tankRadius(d) { return d.hull[2] * 0.42; }

function stepTank(game, t) {
  if (!t.alive) return;
  const inp = t.input, d = t.d;
  if (t.fire > 0) { t.fire -= DT; damage(game, t, d.hp * 0.01 * DT, t.lastBy != null ? game.tanks[t.lastBy] : null); if (!t.alive) return; }
  for (const k of MOD_KEYS) if (t.modT[k] > 0 && (t.modT[k] -= DT) <= 0) { t.mod[k] = 0; t.modT[k] = 0; game.events.push({ type: 'repair', tank: t.id, k }); }
  t.track = Math.max(t.mod.trackL === 2 ? t.modT.trackL : 0, t.mod.trackR === 2 ? t.modT.trackR : 0);
  if (t.reload > 0) t.reload -= DT;
  if (t.revealed > 0) t.revealed -= DT;

  if (inp.shell && inp.shell !== t.shell && t.ammo[inp.shell] > 0) { t.shell = inp.shell; t.reload = d.reload; } // 탄종 교체 = 재장전
  inp.shell = null;
  moveTank(game, t);
  if (inp.fire) tryFire(game, t);
  if (game.state === 'battle') stepMG(game, t);
}

// 이동·포탑 회전만 (클라이언트 예측에서도 같은 함수 사용)
// 장애물 질량(t): 들이받을 때 잃는 속도 계산용
const OB_MASS = { tree: 2.5, wall: 4, fence: 0.3, hay: 0.4, crate: 0.2, barrel: 0.3, pole: 0.8, sandbag: 0.8, bush: 0.2 };

function moveTank(game, t) {
  const inp = t.input, d = t.d, M = d.mass;
  const F = frame(t, true);
  const canMove = game.state === 'battle' && !immobile(t);
  const eng = t.mod.engine === 1 ? 0.6 : 1;                    // 엔진 손상
  const maxV = d.speed / 3.6 * (t.hp < d.hp * 0.3 ? 0.8 : 1) * eng, rev = d.reverse / 3.6 * eng;
  const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw), sx = Math.cos(t.yaw), sz = -Math.sin(t.yaw); // 앞, 왼쪽
  let vF = t.vx * fx + t.vz * fz, vS = t.vx * sx + t.vz * sz;
  const v0 = vF;

  // 앞뒤: 엔진(속도가 오를수록 힘이 줄어듦) + 경사 중력 + 브레이크/구름저항
  const slopeA = -G * F.Z.y;                                  // 오르막이면 음수
  let target = 0;
  if (canMove) target = inp.throttle > 0 ? inp.throttle * maxV : inp.throttle < 0 ? inp.throttle * rev : 0;
  let aCmd;
  if (target !== 0 && !inp.brake) {
    const ratio = Math.min(1, Math.abs(vF) / (target > 0 ? maxV : rev));
    // 엔진 가속: 저속에서 강하고 최고 속도 근처에서 약함. 오르막은 등판 한계 각도까지만 이겨냄
    // 출력 한계: 저속에서는 등판 한계 각도만큼의 힘, 속도가 오를수록 감소 → 가파를수록 느려지고 한계를 넘으면 밀려 내려감
    const avail = Math.max(d.accel * 0.55 * (1 - 0.7 * ratio * ratio), G * Math.sin(d.climb * DEG) * (1 - ratio));
    aCmd = clamp((target - vF) / DT - slopeA, -7, avail);
  } else {
    // 브레이크 7 m/s², 손 뗌 3 m/s²(엔진 브레이크), 거의 멈추면 제자리 유지
    const hold = inp.brake || !canMove ? 7 : Math.abs(vF) < 0.6 ? 6 : 3;
    aCmd = clamp(-vF / DT - slopeA, -hold, hold);
  }
  vF += (aCmd + slopeA) * DT;
  // 등판 한계보다 가파르지만 궤도 마찰 한계(38°)보다 완만하면 밀려 내려가지 않고 버팀
  if (Math.abs(slopeA) < G * Math.sin(38 * DEG)) {
    if (target > 0 && slopeA < 0 && vF < 0 && v0 >= 0) vF = 0;
    if (target < 0 && slopeA > 0 && vF > 0 && v0 <= 0) vF = 0;
  }
  // 옆 미끄러짐: 궤도 접지력으로 빠르게 감쇠 (급선회·경사에서 약간 미끄러짐)
  const sideSlope = -G * F.X.y;
  vS += sideSlope * DT * (Math.abs(F.X.y) > Math.sin(25 * DEG) ? 1 : 0.15);
  vS *= Math.exp(-7 * DT);

  // 선회: 각속도에 관성. 빠를수록 선회율 감소, 무거울수록 반응 느림
  const wTarget = canMove ? clamp(inp.turn, -1, 1) * d.turn * DEG * (1 - 0.35 * Math.min(1, Math.abs(vF) / maxV)) : 0;
  t.w = approach(t.w, wTarget, d.turn * DEG * 4 * (35 / M) * DT);
  t.yaw = wrap(t.yaw + t.w * DT);

  // 새 방향 기준으로 속도 재구성 (방향이 바뀌어도 속도 벡터는 남아 미끄러짐이 생김)
  const nfx = Math.sin(t.yaw), nfz = Math.cos(t.yaw), nsx = Math.cos(t.yaw), nsz = -Math.sin(t.yaw);
  t.vx = fx * vF + sx * vS; t.vz = fz * vF + sz * vS;
  const ox = t.x, oz = t.z, r = tankRadius(d);
  let nx = t.x + t.vx * DT, nz = t.z + t.vz * DT;

  forCells(game, nx - r - 6, nz - r - 6, nx + r + 6, nz + r + 6, o => {
    if (o.fallen) return;
    const dx = nx - o.x, dz = nz - o.z, dist = Math.hypot(dx, dz), min = o.r + r;
    if (dist >= min || dist < 1e-3) return;
    const spd = Math.hypot(t.vx, t.vz);
    if (o.breakable && spd > 1.2) {
      breakObstacle(game, o, Math.atan2(t.vx, t.vz));
      const k = M / (M + (OB_MASS[o.kind] || 1) * 3);       // 운동량 보존: 무거운 전차일수록 덜 느려짐
      t.vx *= k; t.vz *= k; t.sp -= 0.04 * (1 - k) * 10;      // 들이받는 충격으로 차체가 끄덕임
      return;
    }
    const nX = dx / dist, nZ = dz / dist;
    nx = o.x + nX * min; nz = o.z + nZ * min;
    const vn = t.vx * nX + t.vz * nZ;
    if (vn < 0) { t.vx -= 1.15 * vn * nX; t.vz -= 1.15 * vn * nZ; t.spv -= Math.min(0.6, -vn * 0.08); } // 단단한 장애물: 튕김 + 충격
  });
  for (const o of game.tanks) {
    if (o === t) continue;
    const dx = nx - o.x, dz = nz - o.z, dist = Math.hypot(dx, dz), min = tankRadius(o.d) + r;
    if (dist >= min || dist < 1e-3) continue;
    const nX = dx / dist, nZ = dz / dist, mo = o.alive ? o.d.mass : o.d.mass * 4, share = mo / (M + mo);
    nx += nX * (min - dist) * share; nz += nZ * (min - dist) * share;   // 가벼운 쪽이 더 밀려남
    const rel = (t.vx - (o.vx || 0)) * nX + (t.vz - (o.vz || 0)) * nZ;
    if (rel < 0) {
      const imp = 1.1 * rel / (1 / M + 1 / mo);
      t.vx -= imp / M * nX; t.vz -= imp / M * nZ;
      if (o.alive) { o.vx = (o.vx || 0) + imp / mo * nX; o.vz = (o.vz || 0) + imp / mo * nZ; }
      // 충돌 흔들림: 두 전차 모두 맞은 방향으로 끄덕이고 기울어짐 (가벼운 쪽이 더 크게)
      const rock = (tk, dx, dz, k) => {
        const fx = Math.sin(tk.yaw), fz = Math.cos(tk.yaw), lz = dx * fx + dz * fz, lx = dx * fz - dz * fx;
        tk.spv += lz * k; tk.srv -= lx * k;
      };
      const hard = Math.min(1.2, -rel * 0.09);
      rock(t, nX, nZ, hard * mo / (M + mo) * 2);
      if (o.alive) rock(o, -nX, -nZ, hard * M / (M + mo) * 2);
      if (-rel > 1.2 && game.tick - (t.bumpT || -99) > 30) { t.bumpT = game.tick; game.events.push({ type: 'bump', a: t.id, b: o.id, pos: V((t.x + o.x) / 2, t.y + 1.2, (t.z + o.z) / 2), s: -rel }); }
    }
  }
  t.x = clamp(nx, -LIMIT, LIMIT); t.z = clamp(nz, -LIMIT, LIMIT);
  if (t.x !== nx) t.vx = 0;
  if (t.z !== nz) t.vz = 0;
  t.vel = V((t.x - ox) / DT, 0, (t.z - oz) / DT);
  t.v = t.vx * nfx + t.vz * nfz;
  t.y = game.height(t.x, t.z);

  // 지면 기울기 (궤도 길이만큼 앞뒤·좌우 높이 차)
  const e = Math.min(3, d.hull[2] / 2.2), h = game.height;
  const n = norm(V(h(t.x - e, t.z) - h(t.x + e, t.z), 2 * e, h(t.x, t.z - e) - h(t.x, t.z + e)));
  const k = 1 - Math.exp(-10 * DT);
  t.up = norm(V(t.up.x + (n.x - t.up.x) * k, t.up.y + (n.y - t.up.y) * k, t.up.z + (n.z - t.up.z) * k));

  // 서스펜션 (스프링-댐퍼): 가속하면 앞이 들리고, 감속하면 숙여지고, 선회하면 바깥으로 기울어짐
  const aLong = (t.v - v0) / DT, aLat = t.v * t.w;
  const K = 70 * (35 / M) + 35, C = 9;
  t.spv += (-K * (t.sp - clamp(aLong * 0.005, -0.035, 0.035)) - C * t.spv) * DT;
  t.srv += (-K * (t.sr - clamp(aLat * 0.01, -0.05, 0.05)) - C * t.srv) * DT;
  t.sp = clamp(t.sp + t.spv * DT, -0.12, 0.12);
  t.sr = clamp(t.sr + t.srv * DT, -0.12, 0.12);

  // 포탑·포신: 조준점을 향해 제한 속도로 회전
  if (inp.aim) {
    const g = gun(t);
    const l = dirLocal(g.F, sub(inp.aim, g.pivot));
    const wantYaw = Math.atan2(l.x, l.z);
    const wantPitch = clamp(Math.atan2(l.y, Math.hypot(l.x, l.z)), -8 * DEG, 20 * DEG);
    const rate = d.turret * DEG * DT * (t.mod.ring === 2 ? 0 : t.mod.ring === 1 ? 0.35 : 1);   // 포탑 구동 손상
    t.ty = wrap(t.ty + clamp(wrap(wantYaw - t.ty), -rate, rate));
    t.gp = approach(t.gp, wantPitch, 20 * DEG * DT);
  }
}

// ── 기관총: 전차장이 사거리 안의 보이는 적에게 자동 점사 ──
function mgPos(t) {
  const F = frame(t), d = t.d;
  return toWorld(F, V(0, 0.5 + d.hull[1] + d.tur[1] + 0.55, d.tur[3]));
}
function stepMG(game, t) {
  if (t.mgDown > 0) { t.mgDown -= DT; return; }                       // 전차장 부상: 잠시 사격 불가
  const mg = t.mg, ms = t.mgs;
  if (game.tick % 10 === t.id % 10) {                                  // 표적 고르기 (6번/초)
    const from = mgPos(t), vis = game.visible[t.team];
    let best = null, bd = mg.range;
    for (const e of game.tanks) {
      if (!e.alive || e.team === t.team || !vis.has(e.id)) continue;
      const dd = Math.hypot(e.x - t.x, e.z - t.z);
      if (dd < bd && los(game, from, center(e))) { bd = dd; best = e; }
    }
    ms.target = best ? best.id : null;
  }
  if (ms.target == null) { ms.burst = 0; return; }
  if (ms.pause > 0) { ms.pause -= DT; return; }
  ms.burst += DT; ms.cd -= DT;
  if (ms.burst > mg.burst) { ms.burst = 0; ms.pause = 0.8 + game.rand() * 0.8; return; }   // 점사 후 잠깐 멈춤
  while (ms.cd <= 0) { ms.cd += 1 / mg.rate; mgRound(game, t, game.tanks[ms.target]); }
}
function mgRound(game, t, e) {
  const from = mgPos(t), aim = center(e), sp = Math.tan(t.mg.spread * DEG);
  const d0 = norm(sub(aim, from)), dir = norm(add(d0, V((game.rand() * 2 - 1) * sp, (game.rand() * 2 - 1) * sp * 0.6, (game.rand() * 2 - 1) * sp)));
  const L = t.mg.range * 1.2, h = hitSegment(game, from, dir, L, t.id);
  const ev = { type: 'mg', tank: t.id, to: add(from, mul(dir, h ? h.t : L)), hit: h ? h.kind : null };
  if (h && h.kind === 'tank' && h.tank.alive && h.tank.team !== t.team) {
    ev.target = h.tank.id;
    h.tank.lastBy = t.id;
    damage(game, h.tank, t.mg.dmg, t);
    if (h.tank.alive && h.tank.mgDown <= 0 && game.rand() < t.mg.wound) { h.tank.mgDown = 10; ev.wound = h.tank.id; }  // 상대 전차장 부상
  }
  game.events.push(ev);
}

// ── 발견 (팀 공유 시야) ──
function updateSpotting(game) {
  for (const team of ['A', 'B']) {
    const vis = new Set();
    for (const e of game.tanks) {
      if (!e.alive || e.team === team) continue;
      for (const a of game.tanks) {
        if (!a.alive || a.team !== team) continue;
        const dist = Math.hypot(a.x - e.x, a.z - e.z);
        if (dist < 40 || ((dist < 500 || (e.revealed > 0 && dist < 800)) && los(game, eye(a), center(e)))) { vis.add(e.id); break; }
      }
    }
    game.visible[team] = vis;
  }
}

// ── AI (계획서 6) ──
function gauss(game) { return (game.rand() + game.rand() + game.rand() - 1.5) / 0.5; }

function chooseShell(t, tgt, dist) {
  const front = tgt.d.armor.front / Math.cos((tgt.d.armor.slope || 0) * DEG);
  const penOf = k => t.d.gun.pen * SHELLS[k].pen * Math.max(0.2, 1 - SHELLS[k].fall * dist / 1000);
  const have = t.loadout.filter(k => t.ammo[k] > 0);
  if (!have.length) return t.shell;
  // 정면을 뚫을 수 있는 탄 중 피해가 큰 것, 없으면 관통력이 가장 높은 것
  const ok = have.filter(k => k !== 'HE' && penOf(k) > front * 1.05).sort((a, b) => SHELLS[b].dmg - SHELLS[a].dmg);
  if (ok.length) return ok[0];
  return have.sort((a, b) => penOf(b) - penOf(a))[0];
}

function chooseTarget(game, t) {
  const ai = t.ai, vis = game.visible[t.team];
  let best = null, bestScore = Infinity;
  for (const e of game.tanks) {
    if (!e.alive || e.team === t.team || !vis.has(e.id)) continue;
    const dist = Math.hypot(e.x - t.x, e.z - t.z);
    if (dist > 600 || !los(game, eye(t), center(e))) continue;
    const focus = game.tanks.filter(a => a.alive && a.ai && a !== t && a.ai.target === e.id).length;
    const score = dist + (focus >= 2 ? 150 : 0) - (e.hp < e.d.hp * 0.3 ? 80 : 0);
    if (score < bestScore) { bestScore = score; best = e; }
  }
  if ((best ? best.id : null) !== ai.target) ai.seen = 0;
  ai.target = best ? best.id : null;
}

const AI_RANGE = { tiger: [200, 450], churchill: [120, 330], panther: [180, 420], sherman: [120, 340], t34: [80, 280], cromwell: [60, 240] };

// 두 점 사이 직선에 지나갈 수 없는 장애물(건물·바위·강 등)이 있는지
function lineBlocked(game, ax, az, bx, bz) {
  let hit = false;
  forCells(game, ax, az, bx, bz, o => { if (!hit && !o.breakable && !o.fallen && o.kind !== 'tree' && distToSeg2(o.x, o.z, ax, az, bx, bz) < o.r + 2.5) hit = true; });
  return hit;
}
// 웨이포인트 그래프 최단 경로 (다익스트라): 시작·끝은 가장 가까운 웨이포인트
function pathTo(game, from, to) {
  const W = game.map.waypoints, near = p => W.reduce((b, w) => Math.hypot(w.x - p.x, w.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? w : b, W[0]);
  const s = near(from).id, e = near(to).id, dist = { [s]: 0 }, prev = {}, open = new Set([s]);
  while (open.size) {
    let u = null; for (const k of open) if (u == null || dist[k] < dist[u]) u = k;
    open.delete(u); if (u === e) break;
    for (const l of game.wp[u].links) { const nd = dist[u] + Math.hypot(game.wp[l].x - game.wp[u].x, game.wp[l].z - game.wp[u].z); if (nd < (dist[l] ?? Infinity)) { dist[l] = nd; prev[l] = u; open.add(l); } }
  }
  const path = [e]; while (path[0] !== s && prev[path[0]] != null) path.unshift(prev[path[0]]);
  return path;
}

function thinkAI(game, t) {
  const ai = t.ai, inp = t.input;
  inp.fire = false; inp.brake = false;
  if (game.state !== 'battle') { inp.throttle = 0; inp.turn = 0; return; }
  if (game.tick % 15 === t.id % 15) chooseTarget(game, t);
  const tgt = ai.target != null ? game.tanks[ai.target] : null;
  if (tgt && !tgt.alive) ai.target = null;

  if (!ai.retreat && t.hp < t.d.hp * 0.3) { ai.retreat = true; ai.wp = Math.max(0, ai.wp - 1); }

  // 이동 목표: 루트 웨이포인트 → 끝나면 가장 가까운 적
  let goal = null;
  if (ai.wp < ai.route.length) goal = game.wp[ai.route[ai.wp]];
  else {
    let bd = Infinity;
    for (const e of game.tanks) if (e.alive && e.team !== t.team) { const dd = Math.hypot(e.x - t.x, e.z - t.z); if (dd < bd) { bd = dd; goal = e; } }
    // 루트를 다 왔는데 적이 막힌 곳(강 건너 등)에 있으면 웨이포인트 그래프로 길을 새로 찾음
    if (goal && bd > 60 && (game.tick + t.id * 7) % 90 === 0 && lineBlocked(game, t.x, t.z, goal.x, goal.z)) {
      const path = pathTo(game, t, goal);
      if (path.length > 1) { ai.route = path; ai.wp = 0; ai.retreat = false; goal = game.wp[path[0]]; }
    }
  }
  if (goal && ai.wp < ai.route.length && Math.hypot(goal.x - t.x, goal.z - t.z) < 15) {
    if (ai.retreat) { ai.retreat = 'hold'; goal = null; } else { ai.wp++; goal = ai.wp < ai.route.length ? game.wp[ai.route[ai.wp]] : goal; }
  }

  // 교전: 멈춰서 쏘고 → 옆으로 자리 옮기고 → 다시 접근 (한자리에 오래 서 있지 않음)
  const range = AI_RANGE[t.type] || [150, 380];
  const tdist = tgt ? Math.hypot(tgt.x - t.x, tgt.z - t.z) : Infinity;
  ai.modeT = (ai.modeT || 0) - DT;
  if (!tgt || tdist > 600) ai.mode = 'advance';
  else if (ai.mode === 'halt' && (ai.modeT <= 0 || ai.fired)) {
    // 쏜 뒤(또는 너무 오래 서 있으면) 자리 이동: 적 방향의 옆으로, 거리 조절 포함
    const a = Math.atan2(tgt.x - t.x, tgt.z - t.z), side = (ai.side = -(ai.side || 1)), back = tdist < range[0] ? -15 : tdist > range[1] ? 20 : 0;
    ai.repos = { x: clamp(t.x + Math.cos(a) * 28 * side + Math.sin(a) * back, -380, 380), z: clamp(t.z - Math.sin(a) * 28 * side + Math.cos(a) * back, -380, 380) };
    ai.mode = 'reposition'; ai.modeT = 3 + game.rand() * 2;
  } else if (ai.mode === 'reposition' && (ai.modeT <= 0 || Math.hypot(ai.repos.x - t.x, ai.repos.z - t.z) < 6)) ai.mode = 'advance';
  else if (ai.mode === 'advance' && tdist < range[0] && ai.retreat !== true) ai.modeT = 0, ai.mode = 'halt';   // 너무 가까움 → 바로 자리 이동 단계로
  else if (ai.mode !== 'halt' && tdist < range[1] && t.reload < 0.6 && ai.seen > ai.diff.react * 0.5 && ai.retreat !== true) { ai.mode = 'halt'; ai.modeT = 2.5; }
  ai.fired = false;

  let dest = null, speed = 1;
  if (ai.retreat === true) { dest = goal; speed = 0.7; }
  else if (ai.mode === 'halt') dest = null;
  else if (ai.mode === 'reposition') { dest = ai.repos; speed = 0.8; }
  else dest = tgt && tdist < 450 && ai.wp >= ai.route.length - 1 ? tgt : goal;   // 루트 끝 근처면 적에게 직접 접근

  if (ai.mode === 'halt' && tgt) {
    // 정지 사격: 정면 장갑을 적에게 향함 (경사 장갑 효과)
    const diff = wrap(Math.atan2(tgt.x - t.x, tgt.z - t.z) - t.yaw);
    inp.throttle = 0; inp.brake = true; inp.turn = Math.abs(diff) > 0.3 ? Math.sign(diff) : 0;
  } else if (dest) {
    const dx = dest.x - t.x, dz = dest.z - t.z;
    let diff = wrap(Math.atan2(dx, dz) - t.yaw);
    // 앞쪽 장애물 회피 (쓰러지는 나무·울타리는 무시)
    const ax = t.x + Math.sin(t.yaw) * 9, az = t.z + Math.cos(t.yaw) * 9;
    let avoid = 0;
    forCells(game, ax - 10, az - 10, ax + 10, az + 10, o => {
      if (o.fallen || o.breakable) return;
      const ox = o.x - t.x, oz = o.z - t.z, od = Math.hypot(ox, oz);
      const rel = wrap(Math.atan2(ox, oz) - t.yaw);
      if (od < 14 + o.r && Math.abs(rel) < 0.7) avoid += rel > 0 ? -1 : 1;
    });
    if (avoid) diff = clamp(diff, -0.3, 0.3) + avoid * 0.8;
    inp.turn = clamp(diff * 2, -1, 1);
    inp.throttle = Math.abs(diff) > 1.2 ? 0.25 : speed;
  } else { inp.throttle = 0; inp.turn = 0; inp.brake = true; }

  // 끼임 탈출
  if (Math.abs(inp.throttle) > 0.5 && Math.abs(t.v) < 0.5 && t.track <= 0) ai.stuck += DT; else ai.stuck = 0;
  if (ai.stuck > 2) { ai.unstick = 1.5; ai.stuck = 0; ai.unstickTurn = game.rand() < 0.5 ? -1 : 1; }
  if (ai.unstick > 0) { ai.unstick -= DT; inp.throttle = -1; inp.turn = ai.unstickTurn; inp.brake = false; }

  // 조준과 사격
  if (tgt && tgt.alive) {
    const dist = len(sub(center(tgt), center(t)));
    const shell = chooseShell(t, tgt, dist);
    if (shell !== t.shell && t.reload <= 0.5) inp.shell = shell;
    const tf = dist / (t.d.gun.vel * SHELLS[t.shell].vel);
    let aim = center(tgt);
    if (ai.diff.lead) aim = add(aim, mul(tgt.vel, tf));
    aim.y += 0.5 * G * tf * tf;
    aim.x += ai.errX * dist; aim.z += ai.errX * dist * 0.3; aim.y += ai.errY * dist;
    inp.aim = aim;
    ai.seen += DT;
    const g = gun(t);
    const block = () => { const h = hitSegment(game, g.muzzle, g.dir, Math.min(dist, 600), t.id); return h && h.kind === 'tank' && h.tank.alive && h.tank.team === t.team; };
    if (ai.seen > ai.diff.react && t.reload <= 0 && dot(norm(sub(aim, g.pivot)), g.dir) > Math.cos(0.6 * DEG) && !block()) { // 사선에 아군이 있으면 쏘지 않음
      inp.fire = true; ai.fired = true;
      ai.errX = gauss(game) * ai.diff.err * DEG; ai.errY = gauss(game) * ai.diff.err * DEG * 0.5;
    }
  } else {
    ai.seen = 0;
    inp.aim = V(t.x + Math.sin(t.yaw) * 200, t.y + 3, t.z + Math.cos(t.yaw) * 200);
  }
}

// ── 경기 진행 ──
function checkEnd(game) {
  const alive = team => game.tanks.filter(t => t.alive && t.team === team);
  const a = alive('A'), b = alive('B');
  let winner, reason;
  if (!a.length || !b.length) { winner = a.length ? 'A' : b.length ? 'B' : null; reason = 'annihilation'; }
  else if (game.clock <= 0) {
    reason = 'time';
    const hp = arr => arr.reduce((s, t) => s + t.hp, 0);
    winner = a.length !== b.length ? (a.length > b.length ? 'A' : 'B') : hp(a) !== hp(b) ? (hp(a) > hp(b) ? 'A' : 'B') : null;
  } else return;
  game.state = 'ended';
  game.result = { winner, reason, time: game.time };
  game.events.push({ type: 'end', result: game.result });
}

function step(game) {
  if (game.state === 'ended') return;
  game.tick++;
  if (game.state === 'countdown') {
    game.clock -= DT;
    if (game.clock <= 0) { game.state = 'battle'; game.clock = game.timeLimit; game.events.push({ type: 'start' }); }
  } else { game.clock -= DT; game.time += DT; }
  if (game.tick % 15 === 0) updateSpotting(game);
  for (const t of game.tanks) if (t.ai && t.alive) thinkAI(game, t);
  for (const t of game.tanks) stepTank(game, t);
  stepShells(game);
  if (game.state === 'battle') checkEnd(game);
}

const Sim = {
  DT, G, PROPS, TANKS, collapseBuilding, damageBuilding, SKINS, skinOf, MG_UPG, MG_UPG_MAX, MG_UPG_COST, cleanMgUp, channelCut, bridgeAxis, SHELLS, MGUNS, MG_DEFAULT, mgStats, MODULES, MOD_KEYS, cleanLoadout, UPGRADES, UPG_MAX, UPG_COST, applyUpgrades, SHELL_ORDER, DIFF, LIMIT,
  createGame, step, moveTank, makeAI, peekShell, shellVel, frame, gun, boxes, raycast, predictImpact, los, eye, center, updateSpotting, tankRadius,
};
if (typeof module !== 'undefined' && module.exports) module.exports = Sim; else root.Sim = Sim;
})(typeof window !== 'undefined' ? window : globalThis);
