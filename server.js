// 멀티플레이 서버 (npm 패키지 없이 Node 내장 모듈만 사용)
// 실행: node server.js   → 브라우저에서 http://<이 PC 주소>:8080 접속
// 역할: 게임 파일 제공(HTTP) + WebSocket + 서버 권위 시뮬레이션(shared/sim.js)
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Sim = require('./shared/sim.js');
const MAPS = Object.fromEntries(['normandy', 'ardennes', 'desert'].map(id => [id, require(`./maps/${id}.js`)]));

const PORT = Number(process.env.PORT) || 8080;
const ROOT = __dirname;
const MAX_FRAME = 64 * 1024;     // 수신 메시지 최대 크기
const SNAP_EVERY = 3;            // 60Hz 시뮬레이션 중 3스텝마다 스냅샷 = 20Hz
const TEAM_SIZE = 5;
const LAG_MS = Number(process.env.LAG_MS) || 0; // 테스트용: 송수신에 인위적 지연 추가

// ── HTTP: 정적 파일 ──
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(ROOT, rel));
  // 게임 폴더 밖, 숨김 파일, server.js 자체는 제공하지 않음
  if (!file.startsWith(ROOT + path.sep) || rel.split('/').some(p => p.startsWith('.')) || file === __filename) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

// ── WebSocket (RFC 6455 최소 구현: 텍스트·close·ping/pong) ──
server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (req.url !== '/ws' || !key || req.headers.upgrade?.toLowerCase() !== 'websocket') { socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  socket.setNoDelay(true);
  const client = { socket, buf: Buffer.alloc(0), frag: [], open: true, send(obj) {
    const data = Buffer.from(JSON.stringify(obj));
    if (LAG_MS) setTimeout(() => sendFrame(socket, 0x1, data), LAG_MS / 2); else sendFrame(socket, 0x1, data);
  } };
  socket.on('data', chunk => { client.buf = Buffer.concat([client.buf, chunk]); readFrames(client); });
  socket.on('close', () => closeClient(client));
  socket.on('error', () => closeClient(client));
  onConnect(client);
});

function sendFrame(socket, opcode, payload) {
  if (socket.destroyed) return;
  const n = payload.length;
  const head = n < 126 ? Buffer.from([0x80 | opcode, n])
    : n < 65536 ? Buffer.from([0x80 | opcode, 126, n >> 8, n & 255])
    : (() => { const b = Buffer.alloc(10); b[0] = 0x80 | opcode; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b; })();
  socket.write(Buffer.concat([head, payload]));
}

function readFrames(c) {
  while (c.buf.length >= 2) {
    const b0 = c.buf[0], b1 = c.buf[1], fin = b0 & 0x80, op = b0 & 0x0f, masked = b1 & 0x80;
    let len = b1 & 0x7f, off = 2;
    if (len === 126) { if (c.buf.length < 4) return; len = c.buf.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (c.buf.length < 10) return; const big = c.buf.readBigUInt64BE(2); if (big > BigInt(MAX_FRAME)) return kill(c); len = Number(big); off = 10; }
    if (!masked || len > MAX_FRAME) return kill(c); // 클라이언트 프레임은 반드시 마스킹
    if (c.buf.length < off + 4 + len) return;
    const mask = c.buf.subarray(off, off + 4), data = Buffer.from(c.buf.subarray(off + 4, off + 4 + len));
    for (let i = 0; i < len; i++) data[i] ^= mask[i & 3];
    c.buf = c.buf.subarray(off + 4 + len);
    if (op === 0x8) { sendFrame(c.socket, 0x8, Buffer.alloc(0)); return kill(c); }
    if (op === 0x9) { sendFrame(c.socket, 0xA, data); continue; }
    if (op === 0xA) continue;
    if (op === 0x1 || op === 0x0) {
      c.frag.push(data);
      if (c.frag.reduce((s, d) => s + d.length, 0) > MAX_FRAME) return kill(c);
      if (!fin) continue;
      const text = Buffer.concat(c.frag).toString('utf8'); c.frag = [];
      let msg; try { msg = JSON.parse(text); } catch { return kill(c); }
      if (msg && typeof msg === 'object') { if (LAG_MS) setTimeout(() => c.open && onMessage(c, msg), LAG_MS / 2); else onMessage(c, msg); }
    }
  }
}
function kill(c) { c.socket.destroy(); closeClient(c); }

// ── 방 여러 개: 접속하면 방 목록을 실시간으로 받고, 방을 만들거나 골라서 들어감. 모두 '출격 준비'를 누르면 시작 ──
const rooms = new Map(), clients = new Set();
let nextRoom = 1, nextPid = 1;

const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f<>&"'`\\]/g, '').trim().slice(0, 16) || '플레이어';
// 업그레이드 단계 검증 (0~5 정수만). SHORTCUT: 단계를 실제로 벌었는지는 확인 못 함(계정 없음). 계정이 생기면 서버 저장으로 바꿈
const cleanUpg = u => Object.fromEntries(Object.keys(Sim.UPGRADES).map(k => [k, Math.max(0, Math.min(Sim.UPG_MAX, Math.floor(Number(u && u[k]) || 0)))]));
const num = (v, lo, hi, def = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def);

function setProfile(c, m) {
  if (m.name != null) c.name = cleanName(m.name);
  c.tank = Sim.TANKS[m.tank] ? m.tank : c.tank || 'sherman';
  c.upg = cleanUpg(m.upg); c.shells = Sim.cleanLoadout(m.shells); c.mg = Sim.MGUNS[m.mg] ? m.mg : null;
  c.mgUp = Sim.cleanMgUp(m.mgUp); c.skin = Sim.skinOf(c.tank, m.skin).id;
}

function onConnect(c) {
  c.pid = nextPid++; c.name = '플레이어' + c.pid; c.tank = 'sherman'; c.room = null; c.ready = false;
  c.inputs = []; c.lastSeq = 0; c.lastInput = null;
  clients.add(c);
  c.send({ t: 'hello', pid: c.pid });
  c.send({ t: 'rooms', rooms: roomList() });
}

function roomList() {
  return [...rooms.values()].map(r => ({ id: r.id, name: r.name, map: r.map, diff: r.diff, n: r.players.length, max: TEAM_SIZE * 2, state: r.game ? 'battle' : 'lobby',
    host: (r.players.find(p => p.pid === r.hostId) || {}).name || '' }));
}
let roomsDirty = false;
const pushRooms = () => { roomsDirty = true; };
setInterval(() => {   // 방 목록은 바뀌었을 때 최대 4번/초 모아서 보냄 (방 밖에 있는 사람에게)
  if (!roomsDirty) return; roomsDirty = false;
  const msg = { t: 'rooms', rooms: roomList() };
  for (const c of clients) if (!c.room) c.send(msg);
}, 250);

function joinRoom(c, r) {
  if (r.game) return c.send({ t: 'error', msg: '그 방은 전투 중입니다. 끝나면 들어갈 수 있습니다.' });
  if (r.players.length >= TEAM_SIZE * 2) return c.send({ t: 'error', msg: '방이 가득 찼습니다 (최대 10명).' });
  c.room = r; c.ready = false; r.players.push(c);
  if (!r.hostId) r.hostId = c.pid;
  assignTeams(r); broadcastLobby(r); pushRooms();
}
function leaveRoom(c) {
  const r = c.room; if (!r) return;
  c.room = null; c.ready = false;
  const i = r.players.indexOf(c); if (i >= 0) r.players.splice(i, 1);
  if (r.game) {
    // 경기 중 연결 끊김·나감: 그 탱크를 AI가 이어받음
    const t = r.game.tanks[r.slotOf.get(c.pid)];
    if (t && !t.ai) { t.name += ' (AI)'; Sim.makeAI(r.game, t, r.diff); r.game.events.push({ type: 'left', tank: t.id }); }
  }
  if (!r.players.length) { rooms.delete(r.id); pushRooms(); return; }
  if (r.hostId === c.pid) r.hostId = r.players[0].pid;
  if (!r.game) { assignTeams(r); broadcastLobby(r); checkStart(r); }
  pushRooms();
  c.send({ t: 'rooms', rooms: roomList() });
}

function onMessage(c, m) {
  const r = c.room;
  if (m.t === 'create' && !r) {
    setProfile(c, m);
    const room = { id: nextRoom++, name: cleanName(m.title || `${c.name}의 전장`), players: [], game: null, slotOf: new Map(), hostId: null, tick: 0, diff: 'normal', map: MAPS[m.map] ? m.map : 'normandy', events: [] };
    rooms.set(room.id, room);
    joinRoom(c, room);
  } else if (m.t === 'join' && !r) {
    setProfile(c, m);
    const room = rooms.get(Number(m.room)) || (m.room == null ? [...rooms.values()].find(x => !x.game && x.players.length < TEAM_SIZE * 2) : null);
    if (!room) return c.send({ t: 'error', msg: '방이 없어졌습니다. 목록에서 다시 고르세요.' });
    joinRoom(c, room);
  } else if (m.t === 'leave' && r) {
    leaveRoom(c);
  } else if (m.t === 'tank' && r && !r.game && Sim.TANKS[m.tank]) {
    setProfile(c, m); broadcastLobby(r);
  } else if (m.t === 'ready' && r && !r.game) {
    c.ready = !!m.on; broadcastLobby(r); checkStart(r);
  } else if (m.t === 'settings' && r && c.pid === r.hostId && !r.game) {   // 방장만 맵·난이도 변경 → 모두의 준비 해제
    if (Sim.DIFF[m.diff]) r.diff = m.diff;
    if (MAPS[m.map]) r.map = m.map;
    for (const p of r.players) p.ready = false;
    broadcastLobby(r); pushRooms();
  } else if (m.t === 'in' && r && r.game && Array.isArray(m.inputs)) {
    for (const i of m.inputs.slice(0, 20)) {
      if (!i || typeof i !== 'object' || !(i.seq > c.lastSeq)) continue;
      c.lastSeq = Math.floor(i.seq);
      c.inputs.push({
        seq: c.lastSeq, throttle: num(i.th, -1, 1), turn: num(i.tu, -1, 1), brake: !!i.br, fire: !!i.f,
        aim: Number.isFinite(i.ax) && Number.isFinite(i.ay) && Number.isFinite(i.az) ? { x: num(i.ax, -2000, 2000), y: num(i.ay, -500, 2000), z: num(i.az, -2000, 2000) } : null,
        shell: Sim.SHELL_ORDER.includes(i.sh) ? i.sh : null,
      });
    }
    if (c.inputs.length > 12) c.inputs.splice(0, c.inputs.length - 12); // 밀린 입력은 버림
  }
}

function assignTeams(r) { r.players.forEach((p, i) => { p.team = i % 2 ? 'B' : 'A'; }); }
function broadcastLobby(r) {
  const msg = { t: 'lobby', id: r.id, name: r.name, host: r.hostId, diff: r.diff, map: r.map,
    players: r.players.map(p => ({ pid: p.pid, name: p.name, tank: p.tank, team: p.team, ready: p.ready, skin: p.skin, mg: p.mg })) };
  for (const p of r.players) p.send(msg);
}
function checkStart(r) {
  if (!r.game && r.players.length && r.players.every(p => p.ready)) startMatch(r);
}

function closeClient(c) {
  if (!c.open) return;
  c.open = false; clients.delete(c);
  leaveRoom(c);
}

// ── 경기 ──
function startMatch(r) {
  const types = Object.keys(Sim.TANKS), slots = [];
  r.slotOf.clear();
  for (const team of ['A', 'B']) {
    const humans = r.players.filter(p => p.team === team);
    for (let i = 0; i < TEAM_SIZE; i++) {
      const p = humans[i];
      if (p) r.slotOf.set(p.pid, slots.length);
      slots.push(p ? { name: p.name, team, tank: p.tank, ai: false, upg: p.upg, shells: p.shells, mg: p.mg, mgUp: p.mgUp, skin: p.skin }
        : { name: `${team === 'A' ? '알파' : '브라보'} AI ${i + 1}`, team, tank: types[Math.floor(Math.random() * types.length)], ai: true, difficulty: r.diff });
    }
  }
  const seed = Math.floor(Math.random() * 1e6);
  r.game = Sim.createGame({ map: MAPS[r.map], slots, seed });
  r.tick = 0; r.events = [];
  for (const p of r.players) { p.inputs = []; p.lastSeq = 0; p.lastInput = null; p.send({ t: 'start', map: r.map, seed, slots, you: r.slotOf.get(p.pid), diff: r.diff }); }
  console.log(`[방 ${r.id}] 경기 시작: 사람 ${r.players.length}명, 맵 ${r.map}`);
  pushRooms();
}

const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
function packTank(t) {
  return [t.id, r2(t.x), r2(t.y), r2(t.z), r3(t.yaw), r2(t.v), r3(t.ty), r3(t.gp), r3(t.up.x), r3(t.up.y), r3(t.up.z),
    Math.ceil(t.hp), t.alive ? 1 : 0, r2(Math.max(0, t.reload)), Sim.SHELL_ORDER.indexOf(t.shell), r2(Math.max(0, t.fire)), r2(Math.max(0, t.track)), r2(t.vel.x), r2(t.vel.z),
    r3(t.vx), r3(t.vz), r3(t.w), r3(t.sp), r3(t.spv), r3(t.sr), r3(t.srv),
    Sim.MOD_KEYS.reduce((m, k, i) => m + t.mod[k] * 3 ** i, 0), t.mgDown > 0 ? 1 : 0];  // [27] 전차장 부상  // [26] 부품 상태 (3진수)  // [19~25] 물리 상태 (클라이언트 예측 재조정용)
}

function serverStep(r) {
  const g = r.game;
  for (const p of r.players) {
    const t = g.tanks[r.slotOf.get(p.pid)];
    if (!t || t.ai) continue;
    const inp = p.inputs.shift() || p.lastInput;   // 이번 스텝 입력이 없으면 직전 입력 유지
    if (!inp) continue;
    p.lastInput = inp; p.ackSeq = inp.seq;
    Object.assign(t.input, { throttle: inp.throttle, turn: inp.turn, brake: inp.brake, fire: inp.fire, aim: inp.aim || t.input.aim, shell: inp.shell });
    if (inp.shell) inp.shell = null; // 탄종 교체는 한 번만
  }
  Sim.step(g);
  r.tick++;
  r.events.push(...g.events.splice(0));
  if (r.tick % SNAP_EVERY === 0 || g.state === 'ended') {
    const tanks = g.tanks.map(packTank), events = r.events.splice(0);
    for (const p of r.players) {
      const me = g.tanks[r.slotOf.get(p.pid)];
      if (!me) continue;
      // SHORTCUT: 발견되지 않은 적 위치도 전송함 (적 위치 항상 표시 기능에 필요)
      p.send({ t: 'snap', tick: r.tick, ack: p.ackSeq || 0, state: g.state, clock: r2(g.clock), tanks, events,
        vis: [...g.visible[me.team]], ammo: me.ammo, mt: me.modT });
    }
  }
  if (g.state === 'ended') {
    const stats = g.tanks.map(t => ({ ...t.stats, name: t.name }));
    for (const p of r.players) p.send({ t: 'end', result: g.result, stats });
    console.log(`[방 ${r.id}] 경기 종료:`, g.result);
    r.game = null; r.events = [];
    for (const p of r.players) p.ready = false;
    assignTeams(r); broadcastLobby(r); pushRooms();
  }
}

// 60Hz 고정 스텝 (setInterval 오차를 누적 시간으로 보정)
let last = process.hrtime.bigint(), acc = 0;
setInterval(() => {
  const now = process.hrtime.bigint();
  acc += Number(now - last) / 1e9; last = now;
  const live = [...rooms.values()].filter(r => r.game);
  if (!live.length) { acc = 0; return; }
  let n = 0;
  while (acc >= Sim.DT && n < 10) { for (const r of live) if (r.game) serverStep(r); acc -= Sim.DT; n++; }
  if (n === 10) acc = 0;
}, 4);

server.listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(require('os').networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
  console.log(`탱크 배틀 서버 실행 중 (포트 ${PORT})`);
  console.log(`  이 PC:      http://localhost:${PORT}`);
  for (const ip of ips) console.log(`  같은 네트워크: http://${ip}:${PORT}`);
});
