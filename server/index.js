import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Game, DT } from './game.js';
import { FreeForAll } from './ffa.js';
import { MODES, modeId, teamCapacity, autoFill, canStart } from '../shared/modes.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const PORT = process.env.PORT || 3000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

// ---------------------------------------------------------------- static files (read once, gzip once)
const files = new Map();
(function load(dir, base) {
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, f.name), url = base + f.name;
    if (f.isDirectory()) { load(full, url + '/'); continue; }
    const raw = fs.readFileSync(full), ext = path.extname(f.name), text = ['.html', '.js', '.css', '.svg', '.json', '.bin'].includes(ext);
    files.set(url, { raw, gz: text ? zlib.gzipSync(raw, { level: 9 }) : null, type: TYPES[ext] || 'application/octet-stream', etag: '"' + crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16) + '"' });
  }
})(ROOT, '/');

const server = http.createServer((req, res) => {
  const url = decodeURIComponentSafe(req.url.split('?')[0]);
  if (url === '/healthz') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: wss.clients.size })); }
  const f = files.get(url === '/' ? '/index.html' : url);
  if (!f) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end(files.size ? 'Not found' : 'Client not built. Run: npm run build'); }
  const h = { 'content-type': f.type, etag: f.etag, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' };
  if (f.type === 'font/woff2') h['cache-control'] = 'public, max-age=31536000';
  if (req.headers['if-none-match'] === f.etag) { res.writeHead(304, h); return res.end(); }
  if (f.gz && /gzip/.test(req.headers['accept-encoding'] || '')) { h['content-encoding'] = 'gzip'; h.vary = 'accept-encoding'; res.writeHead(200, h); return res.end(req.method === 'HEAD' ? undefined : f.gz); }
  res.writeHead(200, h); res.end(req.method === 'HEAD' ? undefined : f.raw);
});
function decodeURIComponentSafe(s) { try { return decodeURIComponent(s); } catch { return '/'; } }

// ---------------------------------------------------------------- rooms
const rooms = new Map();
const tokens = new Map(); // token -> {room, pid}
const MAX_ROOMS = +process.env.MAX_ROOMS || 24;
const BOT_NAMES = ['Angus', 'Morag', 'Hamish', 'Isla', 'Fergus', 'Ailsa', 'Lachlan', 'Catriona', 'Dougal', 'Eilidh', 'Ruaridh', 'Mairi', 'Torquil', 'Senga', 'Callum', 'Fiona'];
let nextPid = 1;
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f<>&]/g, '').trim().slice(0, n);
const send = (ws, o) => { if (ws && ws.readyState === 1) ws.send(typeof o === 'string' ? o : JSON.stringify(o)); };

class Room {
  constructor(mode, pub) {
    this.mode = mode; this.ffa = MODES[mode].ffa; this.clans = this.ffa ? [0, 1, 2, 3] : [0, 1];
    do this.code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[crypto.randomInt(24)]).join(''); while (rooms.has(this.code));
    this.size = teamCapacity(mode); this.pub = pub; this.slots = []; this.state = 'lobby'; this.game = null; this.emptySince = 0; this.host = null;
    rooms.set(this.code, this);
  }
  get humans() { return this.slots.filter((s) => s.ws); }
  count(t) { return this.slots.filter((s) => s.team === t).length; }
  join(ws, name) {
    const t = this.clans.reduce((a, b) => (this.count(b) < this.count(a) ? b : a)); if (this.count(t) >= this.size) return false;
    const s = { pid: nextPid++, name, team: t, ws, bot: false, token: ws.token };
    this.slots.push(s); ws.room = this; ws.slot = s; this.host ??= s.pid; if (!this.slots.some((q) => q.pid === this.host && q.ws)) this.host = s.pid;
    this.sync(); return true;
  }
  addBot(t) {
    if (this.state !== 'lobby' || this.count(t) >= this.size) return;
    const used = new Set(this.slots.map((s) => s.name)); const free = BOT_NAMES.filter((n) => !used.has(n));
    this.slots.push({ pid: nextPid++, name: free[crypto.randomInt(free.length)], team: t, ws: null, bot: true });
  }
  get open() { return this.pub && this.state === 'lobby' && this.slots.length < this.size * this.clans.length; }
  fill() { for (const t of this.clans) while (this.count(t) < this.size) this.addBot(t); }
  view() { return { t: 'room', code: this.code, mode: this.mode, ffa: this.ffa ? 1 : 0, size: this.size, pub: this.pub, state: this.state, host: this.host, slots: this.slots.map((s) => ({ id: s.pid, name: s.name, team: s.team, bot: s.bot })) }; }
  sync() { const v = this.view(); for (const s of this.humans) send(s.ws, { ...v, you: s.pid }); }
  all(o) { const m = JSON.stringify(o); for (const s of this.humans) send(s.ws, m); }
  start() {
    if (this.state !== 'lobby' || !canStart(this.mode, this.slots)) return;
    if (autoFill(this.mode)) this.fill();
    // Scale both castles, forges and starting waves to the larger team, not the lobby capacity.
    const size = Math.max(...this.clans.map((t) => this.count(t)));
    const rules = { playtest: MODES[this.mode].playtest };
    this.state = 'playing'; this.game = this.ffa ? new FreeForAll(rules) : new Game(size, rules); this.overT = 0;
    for (const s of this.slots) { s.p = this.game.addPlayer(s.pid, s.name, s.team, !s.ws); s.p.lastQueued = 0; if (s.ws) tokens.set(s.token, { room: this, slot: s }); }
    this.sync(); for (const s of this.humans) this.sendFull(s);
  }
  sendFull(s) {
    const g = this.game; send(s.ws, { ...g.full(), you: s.pid }); send(s.ws, g.info()); for (const T of g.teams) if (T.t === s.team) send(s.ws, g.teamMsg(T)); send(s.ws, g.inv(s.p));
  }
  leave(ws, closed) {
    const s = ws.slot; if (!s) return; ws.room = null; ws.slot = null;
    if (this.state === 'playing' && s.p) { // a bot holds the line; the player may come back with their token
      s.ws = null; s.p.bot = true; s.p.info = true; if (!closed) tokens.delete(s.token);
      this.all({ t: 'ev', l: [{ e: 'feed', m: `${s.name} left. A bot takes their place.`, team: s.team }] });
    } else { this.slots.splice(this.slots.indexOf(s), 1); tokens.delete(s.token); }
    const h = this.humans; if (h.length && !h.some((q) => q.pid === this.host)) this.host = h[0].pid;
    if (!h.length) { this.emptySince = Date.now(); if (this.state !== 'playing') this.close(); } else this.sync();
  }
  close() { rooms.delete(this.code); for (const [k, v] of tokens) if (v.room === this) tokens.delete(k); }
  toLobby() { this.state = 'lobby'; this.game = null; this.slots = this.slots.filter((s) => s.ws || s.bot); for (const s of this.slots) s.p = null; for (const s of this.slots) if (s.ws) s.bot = false; this.sync(); }
  tick() {
    const g = this.game; if (!g) return;
    g.step();
    if (g.tick % 2) return;
    const H = this.humans;
    if (H.length) {
      const common = JSON.stringify(g.common()), units = g.unitBuffer();
      const evs = g.ev; let infoDirty = false; for (const p of g.players.values()) if (p.info) { infoDirty = true; p.info = false; }
      if (g.tick % 60 === 0) infoDirty = true;
      const info = infoDirty ? JSON.stringify(g.info()) : null;
      const shared = evs.filter((e) => e.to === undefined && e.e !== 'alert'), sharedStr = shared.length ? JSON.stringify(shared).slice(1, -1) : '';
      for (const s of H) {
        if (s.ws.bufferedAmount > 400000) continue; // slow link: drop frames rather than queue them
        if (s.ws.readyState === 1) s.ws.send(units); send(s.ws, common.slice(0, -1) + ',"me":' + JSON.stringify(g.self(s.p)) + '}');
        const own = evs.filter((e) => e.to === s.pid || (e.e === 'alert' && e.team === s.team)); const ownStr = own.length ? JSON.stringify(own).slice(1, -1) : '';
        if (sharedStr || ownStr) send(s.ws, `{"t":"ev","l":[${sharedStr}${sharedStr && ownStr ? ',' : ''}${ownStr}]}`);
        if (info) send(s.ws, info);
        if (s.p.dirty) { send(s.ws, g.inv(s.p)); s.p.dirty = false; }
      }
      for (const T of g.teams) if (T.dirty) { T.dirty = false; for (const s of H) if (s.team === T.t) send(s.ws, g.teamMsg(T)); }
    } else if (Date.now() - this.emptySince > 60000) return this.close();
    g.ev.length = 0;
    if (g.over && !this.overT) { this.overT = Date.now(); }
    if (this.overT && Date.now() - this.overT > 45000) this.toLobby();
  }
}
const listMsg = () => ({ t: 'rooms', l: [...rooms.values()].filter((r) => r.open).slice(0, 20).map((r) => ({ code: r.code, mode: r.mode, size: r.size, ffa: r.ffa ? 1 : 0, n: r.humans.length, host: r.slots.find((s) => s.pid === r.host)?.name })), online: wss.clients.size });

// ---------------------------------------------------------------- sockets
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192, perMessageDeflate: false });
wss.on('connection', (ws) => {
  ws.alive = true; ws.msgs = 0; ws.name = 'Wanderer';
  ws.on('pong', () => (ws.alive = true)); ws.on('error', () => {});
  ws.on('close', () => ws.room && ws.room.leave(ws, true));
  ws.on('message', (data, bin) => {
    if (bin || ++ws.msgs > 160) return; // per second, reset below
    let m; try { m = JSON.parse(data); } catch { return; } if (!m || typeof m !== 'object') return;
    const r = ws.room, s = ws.slot;
    switch (m.t) {
      case 'in': if (r && r.game && s.p) r.game.input(s.pid, m.l); break;
      case 'ping': send(ws, { t: 'pong', c: m.c }); break;
      case 'hello': {
        ws.name = clean(m.name, 16) || 'Wanderer'; const old = typeof m.token === 'string' && tokens.get(m.token);
        ws.token = crypto.randomUUID();
        if (old && old.room.state === 'playing' && !old.slot.ws && old.slot.p) {
          tokens.delete(m.token); const sl = old.slot; sl.ws = ws; sl.token = ws.token; sl.p.bot = false; sl.p.queue.length = 0; sl.p.lastQueued = 0; sl.p.lastSeq = 0; ws.room = old.room; ws.slot = sl; tokens.set(ws.token, old);
          send(ws, { t: 'welcome', token: ws.token }); old.room.sync(); old.room.sendFull(sl); break;
        }
        send(ws, { t: 'welcome', token: ws.token }); send(ws, listMsg()); break;
      }
      case 'name': ws.name = clean(m.name, 16) || 'Wanderer'; if (s && r.state === 'lobby') { s.name = ws.name; r.sync(); } break;
      case 'list': send(ws, listMsg()); break;
      case 'create': case 'quick': {
        if (r || !ws.token) break; const mode = modeId(m.mode, m.ffa);
        if (m.t === 'quick') { const q = [...rooms.values()].find((q) => q.open && q.mode === mode); if (q && q.join(ws, ws.name)) break; }
        if (rooms.size >= MAX_ROOMS) { send(ws, { t: 'err', m: 'The server is full right now. Try again in a few minutes.' }); break; }
        new Room(mode, m.t === 'quick' || !!m.pub).join(ws, ws.name); break;
      }
      case 'join': {
        if (r || !ws.token) break; const q = rooms.get(clean(m.code, 4).toUpperCase());
        if (!q) send(ws, { t: 'err', m: 'No match has that code.' }); else if (q.state !== 'lobby') send(ws, { t: 'err', m: 'That match has already started.' }); else if (!q.join(ws, ws.name)) send(ws, { t: 'err', m: 'That match is full.' }); break;
      }
      case 'leave': if (r) { r.leave(ws, false); send(ws, { t: 'left' }); send(ws, listMsg()); } break;
      case 'team': if (r && r.state === 'lobby' && r.clans.includes(m.team) && r.count(m.team) < r.size) { s.team = m.team; r.sync(); } break;
      case 'bot': if (r && r.host === s.pid && r.state === 'lobby') { if (m.fill) r.fill(); else if (m.rm) { const i = r.slots.findIndex((q) => q.pid === m.rm && q.bot); if (i >= 0) r.slots.splice(i, 1); } else if (r.clans.includes(m.team)) r.addBot(m.team); r.sync(); } break;
      case 'start': if (r && r.host === s.pid) r.start(); break;
      case 'lobby': if (r && r.state === 'playing' && r.game.over) r.toLobby(); break;
      case 'chest': if (r && r.game && s.p) { if (m.c) r.game.moveChest(s.pid, m.c, m.n); else r.game.useChest(s.pid, m.open); } break;
      case 'buy': if (r && r.game && s.p) r.game.buy(s.pid, String(m.id), Number.isInteger(m.to) ? m.to : undefined); break;
      case 'chat': { const x = clean(m.m, 120); if (r && x && (ws.lastChat || 0) < Date.now() - 600) { ws.lastChat = Date.now(); for (const q of r.humans) if (!m.team || q.team === s.team) send(q.ws, { t: 'chat', n: s.name, team: s.team, only: m.team ? 1 : 0, m: x }); } break; }
    }
  });
});
setInterval(() => { for (const ws of wss.clients) { ws.msgs = 0; } }, 1000);
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 20000);

// ---------------------------------------------------------------- fixed-step loop
let last = performance.now(), acc = 0;
setInterval(() => {
  const now = performance.now(); acc = Math.min(0.25, acc + (now - last) / 1000); last = now;
  while (acc >= DT) { acc -= DT; for (const r of rooms.values()) if (r.state === 'playing') { try { r.tick(); } catch (e) { console.error('room', r.code, e); r.toLobby(); } } }
}, 8);
server.listen(PORT, () => console.log(`Clans of the Glen listening on :${PORT}`));
