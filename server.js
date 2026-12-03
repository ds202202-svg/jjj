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

// ── 방 (단계 7: 방 1개. 방 코드·팀 선택은 단계 8) ──
const room = { players: [], game: null, slotOf: new Map(), hostId: null, nextPid: 1, tick: 0, diff: 'normal', map: 'normandy' };

const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f<>&"'`\\]/g, '').trim().slice(0, 16) || '플레이어';
// 업그레이드 단계 검증 (0~5 정수만). SHORTCUT: 단계를 실제로 벌었는지는 확인 못 함(계정 없음). 계정이 생기면 서버 저장으로 바꿈
const cleanUpg = u => Object.fromEntries(Object.keys(Sim.UPGRADES).map(k => [k, Math.max(0, Math.min(Sim.UPG_MAX, Math.floor(Number(u && u[k]) || 0)))]));
const num = (v, lo, hi, def = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def);

function onConnect(c) {
  c.pid = room.nextPid++;
  c.name = '플레이어' + c.pid;
  c.tank = 'sherman';
  c.inputs = []; c.lastSeq = 0; c.lastInput = null;
  c.send({ t: 'hello', pid: c.pid });
}

function onMessage(c, m) {
  if (m.t === 'join' && !c.joined) {
    if (room.game) return c.send({ t: 'error', msg: '경기가 진행 중입니다. 끝난 뒤 접속하세요.' });
    if (room.players.length >= TEAM_SIZE * 2) return c.send({ t: 'error', msg: '방이 가득 찼습니다 (최대 10명).' });
    c.joined = true; c.name = cleanName(m.name); c.tank = Sim.TANKS[m.tank] ? m.tank : 'sherman'; c.upg = cleanUpg(m.upg); c.shells = Sim.cleanLoadout(m.shells); c.mg = Sim.MGUNS[m.mg] ? m.mg : null;
    room.players.push(c);
    if (!room.hostId) room.hostId = c.pid;
    assignTeams(); broadcastLobby();
  } else if (m.t === 'tank' && c.joined && !room.game && Sim.TANKS[m.tank]) {
    c.tank = m.tank; c.upg = cleanUpg(m.upg); c.shells = Sim.cleanLoadout(m.shells); c.mg = Sim.MGUNS[m.mg] ? m.mg : null; broadcastLobby();
  } else if (m.t === 'start' && c.pid === room.hostId && !room.game) {
    if (Sim.DIFF[m.diff]) room.diff = m.diff;
    if (MAPS[m.map]) room.map = m.map;   // 방장이 고른 맵
    startMatch();
  } else if (m.t === 'in' && room.game && Array.isArray(m.inputs)) {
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

function assignTeams() { room.players.forEach((p, i) => { p.team = i % 2 ? 'B' : 'A'; }); }
function broadcastLobby() {
  const msg = { t: 'lobby', host: room.hostId, diff: room.diff, players: room.players.map(p => ({ pid: p.pid, name: p.name, tank: p.tank, team: p.team })) };
  for (const p of room.players) p.send(msg);
}

function closeClient(c) {
  if (!c.open) return;
  c.open = false;
  const i = room.players.indexOf(c);
  if (i < 0) return;
  room.players.splice(i, 1);
  if (room.game) {
    // 경기 중 연결 끊김: 그 탱크를 AI가 이어받음
    const t = room.game.tanks[room.slotOf.get(c.pid)];
    if (t) { t.name += ' (AI)'; Sim.makeAI(room.game, t, room.diff); room.game.events.push({ type: 'left', tank: t.id }); }
    if (!room.players.length) endRoom();
  }
  if (room.hostId === c.pid) room.hostId = room.players[0]?.pid ?? null;
  if (!room.game) { assignTeams(); broadcastLobby(); }
}

// ── 경기 ──
function startMatch() {
  const types = Object.keys(Sim.TANKS), slots = [];
  room.slotOf.clear();
  for (const team of ['A', 'B']) {
    const humans = room.players.filter(p => p.team === team);
    for (let i = 0; i < TEAM_SIZE; i++) {
      const p = humans[i];
      if (p) room.slotOf.set(p.pid, slots.length);
      slots.push(p ? { name: p.name, team, tank: p.tank, ai: false, upg: p.upg, shells: p.shells, mg: p.mg }
        : { name: `${team === 'A' ? '알파' : '브라보'} AI ${i + 1}`, team, tank: types[Math.floor(Math.random() * types.length)], ai: true, difficulty: room.diff });
    }
  }
  const seed = Math.floor(Math.random() * 1e6);
  room.game = Sim.createGame({ map: MAPS[room.map], slots, seed });
  room.tick = 0;
  for (const p of room.players) { p.inputs = []; p.lastSeq = 0; p.lastInput = null; p.send({ t: 'start', map: room.map, seed, slots, you: room.slotOf.get(p.pid), diff: room.diff }); }
  console.log(`경기 시작: 사람 ${room.players.length}명`);
}

const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
function packTank(t) {
  return [t.id, r2(t.x), r2(t.y), r2(t.z), r3(t.yaw), r2(t.v), r3(t.ty), r3(t.gp), r3(t.up.x), r3(t.up.y), r3(t.up.z),
    Math.ceil(t.hp), t.alive ? 1 : 0, r2(Math.max(0, t.reload)), Sim.SHELL_ORDER.indexOf(t.shell), r2(Math.max(0, t.fire)), r2(Math.max(0, t.track)), r2(t.vel.x), r2(t.vel.z),
    r3(t.vx), r3(t.vz), r3(t.w), r3(t.sp), r3(t.spv), r3(t.sr), r3(t.srv),
    Sim.MOD_KEYS.reduce((m, k, i) => m + t.mod[k] * 3 ** i, 0), t.mgDown > 0 ? 1 : 0];  // [27] 전차장 부상  // [26] 부품 상태 (3진수)  // [19~25] 물리 상태 (클라이언트 예측 재조정용)
}

function serverStep() {
  const g = room.game;
  for (const p of room.players) {
    const t = g.tanks[room.slotOf.get(p.pid)];
    if (!t || t.ai) continue;
    const inp = p.inputs.shift() || p.lastInput;   // 이번 스텝 입력이 없으면 직전 입력 유지
    if (!inp) continue;
    p.lastInput = inp; p.ackSeq = inp.seq;
    Object.assign(t.input, { throttle: inp.throttle, turn: inp.turn, brake: inp.brake, fire: inp.fire, aim: inp.aim || t.input.aim, shell: inp.shell });
    if (inp.shell) inp.shell = null; // 탄종 교체는 한 번만
  }
  Sim.step(g);
  room.tick++;
  if (!room.events) room.events = [];
  room.events.push(...g.events.splice(0));
  if (room.tick % SNAP_EVERY === 0 || g.state === 'ended') {
    const tanks = g.tanks.map(packTank), events = room.events.splice(0);
    for (const p of room.players) {
      const me = g.tanks[room.slotOf.get(p.pid)];
      // SHORTCUT: 발견되지 않은 적 위치도 전송함(월핵 방지 없음). 필요하면 vis 기준으로 걸러서 전송
      p.send({ t: 'snap', tick: room.tick, ack: p.ackSeq || 0, state: g.state, clock: r2(g.clock), tanks, events,
        vis: [...g.visible[me.team]], ammo: me.ammo, mt: me.modT });
    }
  }
  if (g.state === 'ended') {
    const stats = g.tanks.map(t => ({ ...t.stats, name: t.name }));
    for (const p of room.players) p.send({ t: 'end', result: g.result, stats });
    console.log('경기 종료:', g.result);
    endRoom();
  }
}
function endRoom() {
  room.game = null; room.events = [];
  assignTeams(); broadcastLobby();
}

// 60Hz 고정 스텝 (setInterval 오차를 누적 시간으로 보정)
let last = process.hrtime.bigint(), acc = 0;
setInterval(() => {
  const now = process.hrtime.bigint();
  acc += Number(now - last) / 1e9; last = now;
  if (!room.game) { acc = 0; return; }
  let n = 0;
  while (acc >= Sim.DT && n < 10 && room.game) { serverStep(); acc -= Sim.DT; n++; }
  if (n === 10) acc = 0;
}, 4);

server.listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(require('os').networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
  console.log(`탱크 배틀 서버 실행 중 (포트 ${PORT})`);
  console.log(`  이 PC:      http://localhost:${PORT}`);
  for (const ip of ips) console.log(`  같은 네트워크: http://${ip}:${PORT}`);
});
