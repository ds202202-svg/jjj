// Node에서 시뮬레이션만 실행하는 검증 도구 (렌더링 없음). 사용법: node tools/sim-test.js [판 수]
// 1) 맵 체크리스트 (계획서 7.5): 스폰 간 시선 차단, 웨이포인트 연결성
// 2) AI 대 AI 전체 경기를 끝까지 돌려 승률·소요 시간 확인
const Sim = require('../shared/sim.js');
const map = require(`../maps/${process.argv[3] || 'normandy'}.js`);

const N = Number(process.argv[2] || 10);   // 사용법: node tools/sim-test.js [판 수] [맵 id]
let ok = true;
const check = (name, pass, info = '') => { console.log(`${pass ? '✔' : '✘'} ${name} ${info}`); if (!pass) ok = false; };

// ── 맵 체크 ──
{
  const g = Sim.createGame({ map, slots: [], seed: 1 });
  let seen = 0;
  for (const a of map.spawns.A) for (const b of map.spawns.B) {
    if (Sim.los(g, { x: a[0], y: g.height(a[0], a[1]) + 3, z: a[1] }, { x: b[0], y: g.height(b[0], b[1]) + 1.5, z: b[1] })) seen++;
  }
  check('스폰 간 직선 시선 없음', seen === 0, `(보이는 쌍 ${seen})`);

  const wp = Object.fromEntries(map.waypoints.map(w => [w.id, w]));
  const reach = new Set([0]), q = [0];
  while (q.length) for (const l of wp[q.shift()].links) if (!reach.has(l)) { reach.add(l); q.push(l); }
  check('모든 웨이포인트 연결', reach.size === map.waypoints.length, `(${reach.size}/${map.waypoints.length})`);
  const oneWay = map.waypoints.flatMap(w => w.links.filter(l => !wp[l].links.includes(w.id)).map(l => `${w.id}→${l}`));
  check('링크 양방향', oneWay.length === 0, oneWay.join(' '));

  const blocked = [];
  for (const w of map.waypoints) for (const o of g.obstacles) {
    if (!o.breakable && Math.hypot(o.x - w.x, o.z - w.z) < o.r + 4) blocked.push(w.id);
  }
  check('웨이포인트가 건물·바위에 막히지 않음', blocked.length === 0, blocked.join(','));
  const segHit = [];
  const d2 = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(px - ax - dx * t, pz - az - dz * t); };
  for (const w of map.waypoints) for (const l of w.links) if (l > w.id) for (const o of g.obstacles)
    if (!o.breakable && d2(o.x, o.z, w.x, w.z, wp[l].x, wp[l].z) < o.r + 4) segHit.push(`${w.id}-${l}:${o.kind}(${Math.round(o.x)},${Math.round(o.z)})`);
  check('이동 경로가 단단한 장애물에 막히지 않음', segHit.length === 0, segHit.join(' '));
  const kinds = {}; for (const o of g.obstacles) kinds[o.kind] = (kinds[o.kind] || 0) + 1;
  console.log('  ' + JSON.stringify(kinds));
  console.log(`  장애물 ${g.obstacles.length}개 (나무 ${g.obstacles.filter(o => o.kind === 'tree').length}, 울타리 ${g.obstacles.filter(o => o.kind === 'bush').length})`);
}

// ── AI 대전 ──
const types = Object.keys(Sim.TANKS);
const wins = { A: 0, B: 0, draw: 0 };
let totalTime = 0, totalShots = 0, totalHits = 0;
const kills = Object.fromEntries(types.map(t => [t, 0])), deaths = Object.fromEntries(types.map(t => [t, 0])), count = Object.fromEntries(types.map(t => [t, 0]));
const t0 = Date.now();
for (let n = 0; n < N; n++) {
  const slots = [];
  for (const team of ['A', 'B']) for (let i = 0; i < 5; i++) slots.push({ name: team + i, team, tank: types[(n + i * 7 + (team === 'B' ? 3 : 0)) % types.length], ai: true, difficulty: 'normal' });
  const g = Sim.createGame({ map, slots, seed: 1000 + n });
  let steps = 0;
  while (g.state !== 'ended' && steps < 60 * 600) { Sim.step(g); g.events.length = 0; steps++; }
  const r = g.result || { winner: null, reason: 'timeout', time: g.time };
  wins[r.winner || 'draw']++;
  totalTime += r.time;
  for (const t of g.tanks) {
    totalShots += t.stats.shots; totalHits += t.stats.hits;
    kills[t.type] += t.stats.kills; count[t.type]++; if (!t.alive) deaths[t.type]++;
  }
  const alive = team => g.tanks.filter(t => t.alive && t.team === team).length;
  console.log(`  판 ${n + 1}: 승자 ${r.winner || '무'} (${r.reason}) ${Math.round(r.time)}초, 생존 A${alive('A')} B${alive('B')}`);
}
console.log(`\nA 승 ${wins.A} / B 승 ${wins.B} / 무 ${wins.draw}, 평균 ${Math.round(totalTime / N)}초, 명중률 ${Math.round(totalHits / Math.max(1, totalShots) * 100)}%, 실행 ${((Date.now() - t0) / 1000).toFixed(1)}초`);
for (const t of types) console.log(`  ${Sim.TANKS[t].name.padEnd(10)} 출전 ${count[t]}  킬 ${kills[t]}  파괴됨 ${deaths[t]}`);
const aRate = wins.A / Math.max(1, wins.A + wins.B);
check('팀 승률 균형 (A 30~70%)', N < 10 || (aRate >= 0.3 && aRate <= 0.7), `(A ${Math.round(aRate * 100)}%)`);
process.exit(ok ? 0 : 1);
