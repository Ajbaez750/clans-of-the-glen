import { SWORDS, swordBox, CANNON, ROT, TEAM_SIGN, toZ, toD, turn, toWorld, depthOf, acrossOf, sectorOf, faceOut, terrain, points, zoneOf, ISLES, STAIRS, midStatics, useMap } from '../shared/map.js';
import { stepPlayer, newBody, solidAt, floorAt, K, HEIGHT } from '../shared/physics.js';
import { DUCK, GIANT_GATE, MINION_VS_PLAYER, CANNON_HP, MIN_PICK_HITS, WEAPONS, SHIELDS, ARMORS, RANGED, PICKS, CONSUM, TEAMUP, SIEGE, FFA_TEST_UNITS, VERSUS_TEST_UNITS, TEST_TROOP_LIMIT, UNIT, UNITS, PLAYER_HP, GENS, SURGE, FORGE, CRUSH, ROLL, SWORD, WINTER, GHOST, TROLL_RAGE } from '../shared/items.js';
import { botThink } from './bot.js';

export const DT = 1 / 30;
const { WARRIOR, ARCHER, GIANT, TROLL, HOUND, RAM, CATAPULT, GUARD, GOLEM, IRON } = UNIT;
export const MON = (t) => t === GIANT || t === TROLL || t === HOUND || t === GOLEM;
const SIEGE_T = (t) => t === RAM || t === CATAPULT || t === IRON;
export const ROAD = 2.8; // half the width of the trodden roads, on both maps
export const r2 = (v) => Math.round(v * 100) / 100;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const CURS = ['fe', 'au', 'pe', 'ru'], between = ([a, b]) => a + Math.random() * (b - a);
export const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
export const WAVE_EVERY = 30, RESPAWN = 5, INVULN = 3;

/** One match. Two clans here; server/ffa.js builds the four-castle free-for-all on top of it. */
export class Game {
  get map() { return 'duel'; }
  nameOf(t) { return ['Red', 'Blue'][t]; }
  /** Every clan but t. */
  foes(t) { return this.teams.filter((T) => T.t !== t); }
  constructor(size, { seed = Math.random(), playtest = false } = {}) {
    useMap(this.map);
    this.size = size; this.playtest = playtest; this.time = -5; this.tick = 0; this.over = null;
    this.players = new Map(); this.units = []; this.proj = []; this.lobs = []; this.pickups = []; this.bags = [];
    this.props = []; this.nextId = 1000; this.ev = []; this.nextWave = 0; this.waveNo = 0;
    this.gens = ISLES.map((I) => this.isleTimes[I.kind]).map((e) => ({ next: e.from, surgeAt: e.from + between(SURGE.first), left: 0, drip: 0, on: false }));
    this.sword = { st: 0, x: 0, z: 0 }; // 0 asleep, 1 foretold, 2 in the stone, 3 taken
    this.teams = ROT.map((_, t) => {
      const gh = 2000 + 350 * size;
      return {
        t, up: { armor: 0, damage: 0, hearth: 0, pillar: 0, forge: 0, mdmg: 0, mhp: 0, mwave: 0 },
        forge: { fe: 10, au: 0, pe: 0, ru: 0 }, chest: { fe: 0, au: 0, pe: 0, ru: 0 }, lid: false, dirty: true,
        gates: [this.struct('gate', t, gh, points[t].gates[0], 0), this.struct('gate', t, Math.round(gh * 0.8), points[t].gates[1], 1)],
        throne: this.struct('throne', t, 1000 + 350 * size, points[t].throne),
        cannons: points[t].cannons.map((c, i) => Object.assign(this.struct('cannon', t, CANNON_HP, c, i), { cd: 1 + i * 0.6, yaw: faceOut(t), pitch: 0, lastHit: -99 })),
        guardRespawn: [], lastAlert: -99,
      };
    });
    this.boxes = this.teams.map(() => []); this.rebuildBoxes();
  }
  struct(kind, team, hp, p, idx = 0) { return { kind, team, hp, max: hp, x: p.x, y: p.y ?? p.y0 ?? 0, z: p.z, idx, box: p.x0 !== undefined ? p : null, alive: true }; }
  emit(e) { this.ev.push(e); }

  // ------------------------------------------------------------ players
  addPlayer(id, name, team, bot = false) {
    useMap(this.map);
    const p = {
      kind: 'p', id, name, team, bot, body: newBody(0, 0, 0), yaw: 0, pitch: 0, hp: PLAYER_HP, max: PLAYER_HP, alive: true,
      fe: 0, au: 0, pe: 0, ru: 0, wep: 0, sh: 0, arm: 0, rng: 0, pick: 0, con: { arrows: 0, bolts: 0, bomb: 0, wall: 0, ladder: 0, haggis: 0 },
      slot: 1, cd: 0, swing: null, anim: 0, animT: 0, invuln: 0, respawn: 0, queue: [], lastSeq: 0, budget: 0, keys: 0, blockT: 0, combo: 0,
      k: 0, d: 0, mk: 0, gd: 0, orbs: 0, lastHitBy: null, lastHitT: -99, dirty: true, info: true, ai: {}, inp: { mx: 0, mz: 0, yaw: 0, pitch: 0, k: 0, s: 1 },
    };
    this.players.set(id, p); this.spawn(p, true); return p;
  }
  spawn(p, first) {
    const pt = points[p.team].spawn, mates = [...this.players.values()].filter((q) => q.team === p.team), i = mates.indexOf(p);
    Object.assign(p.body, newBody(pt.x + (i - (mates.length - 1) / 2) * 2.6, 0.02, pt.z));
    p.yaw = faceOut(p.team); p.hp = p.max; p.alive = true; p.invuln = INVULN; p.cd = 0; p.swing = null; p.queue.length = 0;
    this.emit({ e: 'spawn', id: p.id, yaw: p.yaw, first: first ? 1 : 0 });
  }
  ctxFor(p) {
    return {
      boxes: this.boxes[p.team], ladders: this.ladders, canBlock: p.wep !== 4 && p.slot === 1, leap: p.wep === 4 && p.slot === 1,
      speed: p.wep === 4 && p.slot === 1 ? 1.18 : 1,
    };
  }
  rebuildBoxes() {
    this.ladders = this.props.filter((p) => p.type === 'ladder');
    const walls = this.props.filter((p) => p.type === 'wall').map((p) => p.box); if (this.sword.st === 2) walls.push(swordBox(this.sword.x, this.sword.z));
    for (const { t } of this.teams) this.boxes[t] = [...walls, ...this.foes(t).flatMap((en) => en.gates.filter((g) => g.hp > 0).map((g) => g.box))];
  }
  input(id, list) {
    const p = this.players.get(id); if (!p || p.bot || !Array.isArray(list)) return;
    for (const i of list.slice(0, 12)) {
      if (!i || typeof i.q !== 'number' || i.q <= p.lastQueued) continue;
      p.lastQueued = i.q;
      const n = (v, a, b) => (Number.isFinite(v) ? clamp(v, a, b) : 0);
      p.queue.push({ q: i.q, mx: n(i.mx, -1, 1), mz: n(i.mz, -1, 1), yaw: n(i.yaw, -1e4, 1e4), pitch: n(i.pitch, -1.55, 1.55), ay: n(i.ay ?? i.yaw, -1e4, 1e4), ap: n(i.ap ?? i.pitch, -1.55, 1.55), k: i.k & 63, s: clamp(i.s | 0, 1, 7) });
    }
    if (p.queue.length > 20) p.queue.splice(0, p.queue.length - 20);
  }
  stepP(p) {
    p.invuln = Math.max(0, p.invuln - DT);
    if (p.atChest && (p.bot || !this.nearChest(p))) { p.atChest = false; this.syncLid(p.team); this.emit({ e: 'chestend', to: p.id }); }
    if (!p.alive) {
      p.respawn -= DT; if (p.queue.length) { p.lastSeq = p.queue.at(-1).q; p.queue.length = 0; }
      if (p.respawn <= 0) this.spawn(p);
      return;
    }
    // regen: a slow trickle everywhere, better at home with the Hearth Blessing
    const T = this.teams[p.team], home = depthOf(p.team, p.body.x, p.body.z) > 0 && Math.abs(acrossOf(p.team, p.body.x, p.body.z)) < 33;
    p.hp = Math.min(p.max, p.hp + (0.7 + (home ? 4 * T.up.hearth : 0)) * DT);
    if (p.bot) { p.inp = botThink(this, p); this.applyInput(p, p.inp); }
    else {
      // consume 1 input per tick, or 2 to drain a backlog, under a time budget so speeding up the client gains nothing
      p.budget = Math.min(8, p.budget + 1.06);
      let n = p.queue.length > 4 ? 2 : 1;
      while (n-- > 0 && p.queue.length && p.budget >= 1 && p.alive) { const i = p.queue.shift(); p.budget--; p.lastSeq = i.q; p.inp = i; this.applyInput(p, i); }
    }
    if (p.cd > 0) p.cd -= DT;
    if (p.animT > 0) p.animT -= DT; else p.anim = 0;
    if (p.swing) { p.swing.t -= DT; if (p.swing.t <= 0) { const s = p.swing; p.swing = null; this.meleeHit(p, s.heavy); } }
    if (p.body.z > 175) p.body.z = 170;
    // raid or collect a forge: whoever stands there takes what has dropped
    for (const { t } of this.teams) {
      const f = points[t].forge;
      if (p.body.y < 2 && (p.body.x - f.x) ** 2 + (p.body.z - f.z) ** 2 < 3.1 ** 2) {
        const F = this.teams[t].forge, near = [...this.players.values()].filter((q) => q.alive && (q.body.x - f.x) ** 2 + (q.body.z - f.z) ** 2 < 3.1 ** 2).length;
        for (const c of CURS) { const n = Math.ceil(Math.floor(F[c] + 1e-6) / near); if (n > 0) { F[c] -= n; p[c] += n; p.dirty = true; this.emit({ e: 'got', id: p.id, c, n }); } }
      }
    }
  }
  applyInput(p, i) {
    const b = p.body;
    p.yaw = i.yaw; p.pitch = i.pitch;
    const was = p.keys; p.keys = i.k;
    if (i.s !== p.slot && !p.swing && this.hasSlot(p, i.s)) { p.slot = i.s; p.cd = Math.max(p.cd, 0.15); }
    stepPlayer(b, i, DT, this.ctxFor(p));
    if (b.landed) { this.splash(p, b.x, b.y, b.z, 4.6, 65 * this.dmgMul(p), 'excalibur', 40); this.emit({ e: 'slam', x: r2(b.x), y: r2(b.y), z: r2(b.z), r: 4.6, k: 'ex' }); }
    const blocking = (i.k & K.BLOCK) && p.slot === 1 && p.wep !== 4;
    if (blocking && !(was & K.BLOCK)) p.blockT = this.time;
    p.blocking = blocking && b.stam > 1 && !p.swing;
    if (this.time < 0 || p.blocking || b.stun > 0) return;
    if ((i.k & (K.ATTACK | K.HEAVY)) && p.cd <= 0 && !p.swing) this.attack(p, i, (i.k & K.HEAVY) && p.slot === 1 && p.wep !== 4, !(was & K.ATTACK));
  }
  hasSlot(p, s) {
    return s === 1 || (s === 2 && p.rng) || (s === 3 && p.pick) || (s === 4 && p.con.bomb) || (s === 5 && p.con.wall) || (s === 6 && p.con.ladder) || (s === 7 && p.con.haggis);
  }
  setAnim(p, a, t) { p.anim = a; p.animT = t; p.animN = ((p.animN || 0) + 1) % 100; }
  dmgMul(p) { return 1 + 0.12 * this.teams[p.team].up.damage; }
  attack(p, i, heavy, fresh) {
    const s = p.slot;
    if (p.invuln > 0) p.invuln = Math.min(p.invuln, 0.01); // attacking ends spawn protection
    if (s === 1) {
      const w = WEAPONS[p.wep];
      if (heavy) { if (p.body.stam < 25) return; p.body.stam -= 25; }
      p.cd = w.cd * (heavy ? 1.9 : 1); p.swing = { t: w.cd * (heavy ? 0.85 : 0.32), heavy }; p.combo = (p.combo + 1) % 3;
      this.setAnim(p, heavy ? 4 : 1 + p.combo, p.cd);
    } else if (s === 3) { p.cd = 0.72; p.swing = { t: 0.3 }; this.setAnim(p, 5, 0.7); }
    else if (s === 2) {
      const w = RANGED[p.rng], am = p.rng === 3 ? 'bolts' : 'arrows';
      if (p.con[am] <= 0) { if (fresh) this.emit({ e: 'toast', to: p.id, m: 'No ' + am + ' left. The merchant sells more.' }); return; }
      p.con[am]--; p.dirty = true; p.cd = w.cd; this.setAnim(p, 6, 0.5);
      this.shoot(p, i, p.rng === 3 ? 'bolt' : 'arrow', w.speed, 1.5);
    } else if (s === 4 && fresh) { p.con.bomb--; p.dirty = true; p.cd = 0.8; this.setAnim(p, 7, 0.5); this.shoot(p, { ...i, ap: i.ap + 0.2 }, 'bomb', 19, 1.6); }
    else if (s === 5 && fresh) this.placeWall(p);
    else if (s === 6 && fresh) this.placeLadder(p);
    else if (s === 7 && fresh) {
      if (p.hp >= p.max - 1) return this.emit({ e: 'toast', to: p.id, m: 'You are already at full health.' });
      p.con.haggis--; p.dirty = true; p.cd = 1; p.hp = Math.min(p.max, p.hp + 60); this.setAnim(p, 8, 0.8); this.emit({ e: 'heal', id: p.id });
    }
    if (!this.hasSlot(p, p.slot)) p.slot = 1;
  }
  shoot(p, i, k, speed, h) {
    const cp = Math.cos(i.ap ?? i.pitch), yaw = i.ay ?? i.yaw, pit = i.ap ?? i.pitch;
    const dx = -Math.sin(yaw) * cp, dz = -Math.cos(yaw) * cp, dy = Math.sin(pit);
    const pr = { id: this.nextId++, k, owner: p, team: p.team, x: p.body.x + dx * 0.5, y: p.body.y + h + dy * 0.5, z: p.body.z + dz * 0.5, vx: dx * speed, vy: dy * speed, vz: dz * speed, g: k === 'bomb' ? 17 : 9, life: 4, w: p.rng };
    this.proj.push(pr);
    this.emit({ e: 'pr', id: pr.id, k, o: p.id, p: [r2(pr.x), r2(pr.y), r2(pr.z)], v: [r2(pr.vx), r2(pr.vy), r2(pr.vz)], g: pr.g });
  }
  placeWall(p) {
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), x = p.body.x + fx * 2.1, z = p.body.z + fz * 2.1;
    const y = floorAt(x, z, p.body.y + 0.6, this.ctxFor(p));
    if (Math.abs(y - p.body.y) > 1.2 || solidAt(x, y + 1, z, this.ctxFor(p)) || y < -0.7) return this.emit({ e: 'toast', to: p.id, m: 'No room for a barricade there.' });
    const along = Math.abs(fx) > Math.abs(fz), hw = along ? 0.28 : 1.35, hd = along ? 1.35 : 0.28;
    const mine = this.props.filter((q) => q.type === 'wall' && q.team === p.team); if (mine.length >= 12) this.removeProp(mine[0]);
    p.con.wall--; p.dirty = true; p.cd = 0.5; this.setAnim(p, 7, 0.4);
    this.addProp({ type: 'wall', team: p.team, hp: 260, max: 260, x, y, z, along, box: { x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, y0: y - 0.5, y1: y + 2.1 } });
  }
  placeLadder(p) {
    const b = p.body; let l = null, et = 0;
    if (b.y < 2) for (const { t } of this.foes(p.team)) {
      const d = depthOf(t, b.x, b.z), lx = acrossOf(t, b.x, b.z); if (!(d < 0.2 && d > -4.2 && Math.abs(lx) > 12.6 && Math.abs(lx) < 27.2)) continue;
      const [x, z] = toWorld(t, Math.sign(lx) * Math.max(14.6, Math.abs(lx)), -0.06), [nx, nz] = turn(t, 0, -1); l = { x, z, nx, nz, front: 1 }; et = t;
    }
    if (!l) return this.emit({ e: 'toast', to: p.id, m: "Stand at the foot of the enemy's front wall to raise a ladder." });
    const mine = this.ladders.filter((q) => q.team === p.team); if (mine.length >= 4) this.removeProp(mine[0]);
    p.con.ladder--; p.dirty = true; p.cd = 0.8; this.setAnim(p, 7, 0.4);
    this.addProp({ type: 'ladder', team: p.team, hp: 320, max: 320, y: 0, ...l });
    this.emit({ e: 'alert', team: et, k: 'ladder', m: 'A siege ladder is against your wall!' });
  }
  addProp(o) { o.id = this.nextId++; o.kind = 'prop'; this.props.push(o); this.rebuildBoxes(); this.emit({ e: 'prop+', o: this.propMsg(o) }); return o; }
  propMsg(o) { return { id: o.id, type: o.type, team: o.team, x: r2(o.x), y: r2(o.y), z: r2(o.z), along: o.along ? 1 : 0, nx: o.nx, nz: o.nz, box: o.box }; }
  removeProp(o) { const i = this.props.indexOf(o); if (i >= 0) { this.props.splice(i, 1); this.rebuildBoxes(); this.emit({ e: 'prop-', id: o.id }); } }

  // ------------------------------------------------------------ combat
  inArc(p, x, z, y, r, range, arc) {
    const dx = x - p.body.x, dz = z - p.body.z, d = Math.hypot(dx, dz);
    if (d - r > range || Math.abs(y - p.body.y) > 2.6) return false;
    if (d < r + 0.6) return true;
    return (dx * -Math.sin(p.yaw) + dz * -Math.cos(p.yaw)) / d > arc;
  }
  meleeHit(p, heavy) {
    if (!p.alive) return;
    const pick = p.slot === 3, w = pick ? { dmg: 14, range: 3.1, arc: 0.4 } : WEAPONS[p.wep], pk = PICKS[p.pick];
    const foes = this.foes(p.team), base = w.dmg * this.dmgMul(p) * (heavy ? 1.75 : 1);
    let hits = 0; const maxHits = p.wep === 4 ? 99 : heavy ? 5 : 3;
    for (const q of this.players.values()) if (q.team !== p.team && q.alive && this.inArc(p, q.body.x, q.body.z, q.body.y, 0.45, w.range, w.arc)) { if (hits++ < maxHits) this.hurt(q, base, p, { melee: 1, heavy }); }
    const us = this.units.filter((u) => u.team !== p.team && u.hp > 0 && !this.ghost(u) && this.inArc(p, u.x, u.z, Math.abs(u.y - p.body.y) < UNITS[u.type].h ? p.body.y : u.y, UNITS[u.type].r, w.range, w.arc)).sort((a, b) => dist2(a, p.body) - dist2(b, p.body));
    for (const u of us) if (hits++ < maxHits) this.hurt(u, base, p, { melee: 1 });
    // structures
    let structure = null;
    for (const E of foes) {
      const g = E.gates.find((g) => g.hp > 0 && p.body.y < 6 && this.boxDist(p, g.box) < w.range - 0.4 && this.facing(p, 0, g.box));
      if (g) structure = [g, pick ? pk.gate : base * 0.2];
      if (!structure && E.throne.hp > 0 && this.inArc(p, E.throne.x, E.throne.z, 0.9, 1.4, w.range, 0.1) && p.body.y < 4) structure = [E.throne, pick ? pk.gate : base];
      if (!structure) for (const c of E.cannons) if (c.hp > 0 && this.inArc(p, c.x, c.z, c.y - 1, 1.5, w.range, 0.1)) { structure = [c, pick ? pk.cannon : base * 0.15]; break; }
      if (structure) break;
    }
    if (!structure) for (const o of this.props) if (o.team !== p.team && this.inArc(p, o.x, o.z, p.body.y, 1, w.range, 0.2)) { structure = [o, pick ? 90 : base * 1.3]; break; }
    if (structure) { this.hurt(structure[0], structure[1], p, { melee: 1, pick }); hits++; }
    this.emit({ e: 'swing', id: p.id, hit: hits, s: structure ? 1 : 0 });
  }
  /** Cailleach's Winter: from the 25th minute the old stones grow brittle, so sieges always end. */
  /** Frozen powder: how many times longer cannons take to reload, ever slower as winter deepens. */
  get winterAt() { return WINTER; }
  get slowPowder() { const m = Math.max(0, this.time / 60 - this.winterAt); return 1 + 0.08 * m + 0.01 * m * m; }
  get frost() { const m = Math.max(0, this.time / 60 - this.winterAt); return 1 + 0.3 * m + 0.035 * m * m; }
  boxDist(p, b) { const x = clamp(p.body.x, b.x0, b.x1), z = clamp(p.body.z, b.z0, b.z1); return Math.hypot(p.body.x - x, p.body.z - z); }
  facing(p, min, b) { const x = clamp(p.body.x, b.x0, b.x1) - p.body.x, z = clamp(p.body.z, b.z0, b.z1) - p.body.z, l = Math.hypot(x, z) || 1; return (x * -Math.sin(p.yaw) + z * -Math.cos(p.yaw)) / l > min; }
  splash(src, x, y, z, r, dmg, k, structDmg = 0, skip = null) {
    const team = src.team;
    for (const q of this.players.values()) if (q.team !== team && q.alive && q !== skip) { const d = Math.hypot(q.body.x - x, q.body.y + 0.8 - y, q.body.z - z); if (d < r) this.hurt(q, dmg * (1 - 0.5 * d / r), src, { k, from: { x, z } }); }
    for (const u of this.units) if (u.team !== team && u.hp > 0 && u !== skip) { const d = Math.hypot(u.x - x, (u.y + 0.8 - y) * 0.7, u.z - z) - UNITS[u.type].r; if (d < r) this.hurt(u, dmg * (1 - 0.5 * Math.max(0, d) / r), src, { k }); }
    if (structDmg) {
      for (const E of this.foes(team)) {
      for (const g of E.gates) if (g.hp > 0 && y < 8) { const b = g.box, dd = Math.hypot(x - clamp(x, b.x0, b.x1), z - clamp(z, b.z0, b.z1)); if (dd < r) this.hurt(g, structDmg, src, {}); }
      for (const c of E.cannons) if (c.hp > 0 && Math.hypot(c.x - x, c.y - y, c.z - z) < r + 0.8) this.hurt(c, structDmg * 0.7, src, {});
      if (E.throne.hp > 0 && y < 5 && Math.hypot(E.throne.x - x, E.throne.z - z) < r) this.hurt(E.throne, structDmg * 0.6, src, {});
      }
      for (const o of [...this.props]) if (o.team !== team && Math.hypot(o.x - x, o.z - z) < r + 0.5) this.hurt(o, structDmg * 1.5, src, {});
    }
  }
  /** src: a player, a unit, or {team} */
  hurt(v, dmg, src, o = {}) {
    if (this.over || v.hp <= 0) return;
    if (v.kind === 'u' && this.ghost(v) && (!src || src.kind !== 'u')) return; // only troops can hurt the Cù-Sìth
    const byP = src && src.kind === 'p' ? src : null;
    if (v.kind === 'p') {
      if (!v.alive || v.invuln > 0) { if (byP) this.emit({ e: 'hit', to: byP.id, n: 0, x: r2(v.body.x), y: r2(v.body.y + 2), z: r2(v.body.z), k: 'immune' }); return; }
      const sp = o.from || (src.kind === 'p' ? src.body : src);
      if (v.blocking && sp && sp.x !== undefined) {
        const dx = sp.x - v.body.x, dz = sp.z - v.body.z, l = Math.hypot(dx, dz) || 1;
        if ((dx * -Math.sin(v.yaw) + dz * -Math.cos(v.yaw)) / l > 0.15) {
          const parry = o.melee && this.time - v.blockT < 0.28;
          if (parry) { if (byP) { byP.body.stun = 0.9; byP.swing = null; byP.cd = Math.max(byP.cd, 0.9); } v.body.stam = Math.min(100, v.body.stam + 20); this.emit({ e: 'block', id: v.id, parry: 1 }); return; }
          dmg *= 1 - SHIELDS[v.sh].block * (o.heavy ? 0.55 : 1); v.body.stam = Math.max(0, v.body.stam - (o.heavy ? 38 : 14)); this.emit({ e: 'block', id: v.id });
        }
      }
      dmg *= (1 - ARMORS[v.arm].red) * (1 - 0.08 * this.teams[v.team].up.armor);
      v.hp -= dmg; if (v.pull > 0 && dmg > 0) { v.pull = 0; v.pulling = false; this.emit({ e: 'pull', id: v.id, on: 0 }); this.emit({ e: 'toast', to: v.id, m: 'You were hit. The sword slips back into the stone.', bad: 1 }); }
      if (byP) { v.lastHitBy = byP; v.lastHitT = this.time; if (dmg > 0) this.avenge(v, byP); }
      if (o.melee && sp && !(src.kind === 'u' && src.type <= ARCHER)) { const dx = v.body.x - sp.x, dz = v.body.z - sp.z, l = Math.hypot(dx, dz) || 1, f = o.heavy ? 9 : 4.5; v.body.vx += dx / l * f; v.body.vz += dz / l * f; }
      this.emit({ e: 'hurt', id: v.id, n: Math.round(dmg), by: byP ? byP.id : 0 });
      if (src.kind === 'u' && src.type === TROLL && v.hp > 0) { v.body.stun = Math.max(v.body.stun, TROLL_RAGE.stun); v.swing = null; v.cd = Math.max(v.cd, TROLL_RAGE.stun); }
      if (v.hp <= 0) this.killPlayer(v, src, o);
    } else if (v.kind === 'u') {
      // timber shrugs off arrows
      if (SIEGE_T(v.type) && (o.k === 'arrow' || (src.kind === 'u' && (src.type === ARCHER || src.type === GUARD)))) dmg *= 0.3;
      v.hp -= dmg;
      if (src.kind === 'u' && src.type === TROLL && v.type <= ARCHER) { v.stun = Math.max(v.stun || 0, TROLL_RAGE.stun); v.wind = null; }
      if (byP) { v.foe = byP; v.foeT = this.time; }
      if (v.hp <= 0) {
        v.dead = true;
        if (byP) {
          byP.mk++; const big = MON(v.type) || SIEGE_T(v.type); // last hits pay, as in any lane war
          const fe = big ? 40 : 3, au = big ? 12 : v.type === ARCHER || Math.random() < 0.34 ? 1 : 0; byP.fe += fe; byP.au += au; byP.dirty = true;
          this.emit({ e: 'got', id: byP.id, c: 'fe', n: fe }); if (au) this.emit({ e: 'got', id: byP.id, c: 'au', n: au });
        }
        if (MON(v.type)) this.emit({ e: 'feed', m: `${byP ? byP.name : this.nameOf(src.team)} slew ${this.nameOf(v.team)}'s ${SIEGE[['', '', 'giant', 'troll', 'hound', '', '', '', 'golem'][v.type]].name}`, team: src.team });
        this.emit({ e: 'die', id: v.id });
      }
    } else if (v.kind === 'prop') { v.hp -= dmg; if (v.hp <= 0) this.removeProp(v); }
    else {
      if (v.kind === 'throne' && this.teams[v.team].gates[1].hp > 0) return;
      if (v.kind === 'cannon') {
        if (o.pick) dmg = Math.min(dmg, v.max / MIN_PICK_HITS);
      } else if (!(src.kind === 'u' && src.type <= ARCHER)) dmg *= this.frost;
      v.hp -= dmg; v.lastHit = this.time; if (byP) byP.gd += dmg;
      const T = this.teams[v.team];
      if (v.kind === 'cannon') { // each cannon raises its own alarm, never drowned out by the gates
        if (v.hp > 0 && this.time - (v.lastAlert ?? -99) > 10) { v.lastAlert = this.time; this.emit({ e: 'alert', team: v.team, k: 'cannon', c: v.idx, m: `Your ${v.idx > 1 ? 'back' : 'front'} ${v.idx % 2 ? 'right' : 'left'} cannon is under attack!` }); }
      } else if (this.time - T.lastAlert > 20 && v.hp > 0) { T.lastAlert = this.time; this.emit({ e: 'alert', team: v.team, k: 'attack', m: v.kind === 'throne' ? 'Your throne is under attack!' : v.idx ? 'The throne room gate is under attack!' : 'Your front gate is under attack!' }); }
      if (v.hp <= 0) this.structDown(v, byP);
    }
    if (byP && dmg >= 0.5) this.emit({ e: 'hit', to: byP.id, n: Math.round(dmg), x: r2(v.body ? v.body.x : v.box ? clamp(byP.body.x, v.box.x0, v.box.x1) : v.x), y: r2((v.body ? v.body.y : v.box ? byP.body.y : v.y) + (v.kind === 'u' ? UNITS[v.type].h : 1.9)), z: r2(v.body ? v.body.z : v.z), k: v.kind, kill: v.hp <= 0 ? 1 : 0 });
  }
  structDown(v, byP) {
    v.hp = 0; v.alive = false; const n = this.nameOf(v.team);
    if (v.kind === 'gate') { this.rebuildBoxes(); this.emit({ e: 'down', k: 'gate', team: v.team, idx: v.idx, m: v.idx ? `${n}'s throne room stands open!` : `${n}'s front gate has fallen!` }); }
    else if (v.kind === 'cannon') this.emit({ e: 'down', k: 'cannon', team: v.team, idx: v.idx, m: `${n} lost a cannon turret` });
    else if (v.kind === 'throne') this.throneDown(v, n);
    if (byP && v.kind !== 'throne') { byP.au += 10; byP.dirty = true; this.emit({ e: 'got', id: byP.id, c: 'au', n: 10 }); }
  }
  throneDown(v, n) { this.over = { winner: 1 - v.team, t: this.time }; this.emit({ e: 'down', k: 'throne', team: v.team, idx: 0, m: `${n}'s throne is destroyed!` }); this.emit({ e: 'over', winner: 1 - v.team, time: this.time }); }
  killPlayer(v, src, o) {
    v.hp = 0; v.alive = false; v.d++; v.respawn = RESPAWN + Math.min(13, Math.max(0, this.time - 240) / 75); // deaths cost more as the war goes on
    v.swing = null; v.blocking = false;
    const killer = src.kind === 'p' ? src : v.lastHitBy && this.time - v.lastHitT < 8 ? v.lastHitBy : null;
    let name = src.kind === 'u' ? ['a warrior', 'an archer', 'a giant', 'a troll', 'the Cù-Sìth', 'a ram', 'a catapult', 'a tower archer', 'a golem', 'an iron giant'][src.type] : src.kind === 'cannon' ? 'a cannon' : 'the glen';
    if (killer) { killer.k++; name = killer.name; killer.info = true; killer.fe += 10; killer.au += 1; killer.dirty = true; this.emit({ e: 'got', id: killer.id, c: 'fe', n: 10 }); this.emit({ e: 'got', id: killer.id, c: 'au', n: 1 }); } // bounty
    // Gear and supplies are gone for good (the pickaxe stays). Only currency changes hands: to the player who landed the killing blow, else onto the ground.
    const bag = { fe: v.fe, au: v.au, pe: v.pe, ru: v.ru, x: v.body.x, y: v.body.y, z: v.body.z };
    v.fe = v.au = v.pe = v.ru = 0; v.wep = v.sh = v.arm = v.rng = 0; for (const c in v.con) v.con[c] = 0; v.slot = 1; v.dirty = true; v.info = true;
    if (src.kind === 'p' && src.alive) this.takeLoot(src, bag);
    this.dropBag(bag);
    this.emit({ e: 'pdie', id: v.id, by: name, kt: killer ? killer.team : src.team });
  }

  // ------------------------------------------------------------ loot
  bagEmpty(b) { return !CURS.some((c) => b[c] > 0); }
  takeLoot(p, b) { for (const c of CURS) if (b[c] > 0) { p[c] += b[c]; this.emit({ e: 'got', id: p.id, c, n: b[c] }); b[c] = 0; } p.dirty = true; }
  dropBag(b) {
    if (this.bagEmpty(b)) return; if (this.bags.length >= 40) this.endBag(this.bags[0], 0);
    b.id = this.nextId++; b.y = Math.max(-0.7, floorAt(b.x, b.z, b.y + 0.3, null)) + 0.45; b.until = this.time + 90; b.from = this.time;
    this.bags.push(b); this.emit({ e: 'pk+', id: b.id, c: 'bag', x: r2(b.x), y: r2(b.y), z: r2(b.z) });
  }
  endBag(b, by) { this.bags.splice(this.bags.indexOf(b), 1); this.emit({ e: 'pk-', id: b.id, by }); }
  stepBags() {
    for (const b of [...this.bags]) {
      if (this.time > b.until) { this.endBag(b, 0); continue; }
      for (const p of this.players.values()) if (p.alive && (p.body.x - b.x) ** 2 + (p.body.z - b.z) ** 2 < 2.6 && Math.abs(p.body.y + 0.4 - b.y) < 2.4) { this.takeLoot(p, b); this.endBag(b, p.id); break; }
    }
  }

  // ------------------------------------------------------------ shop
  nearChest(p) { const c = points[p.team].chest; return p.alive && p.body.y < 2.5 && (p.body.x - c.x) ** 2 + (p.body.z - c.z) ** 2 < 3.6 ** 2; }
  /** Open or shut the clan chest for one player. The lid stays up while anyone on the clan is using it. */
  useChest(id, open) {
    useMap(this.map);
    const p = this.players.get(id); if (!p) return;
    p.atChest = !!open && this.nearChest(p); this.syncLid(p.team);
  }
  syncLid(team) {
    const T = this.teams[team], up = [...this.players.values()].some((p) => p.team === team && p.atChest);
    if (up !== T.lid) { T.lid = up; this.emit({ e: 'lid', team, on: up ? 1 : 0 }); }
  }
  /** Move n of a currency into the chest (n > 0) or out of it (n < 0). */
  moveChest(id, c, n) {
    useMap(this.map);
    const p = this.players.get(id); if (!p || this.over || !CURS.includes(c) || !Number.isFinite(n)) return false;
    if (!this.nearChest(p)) { this.emit({ e: 'toast', to: id, m: 'Stand by your clan chest.', bad: 1 }); return false; }
    const T = this.teams[p.team]; n = Math.trunc(n);
    n = n > 0 ? Math.min(n, p[c]) : -Math.min(-n, T.chest[c]); if (!n) return false;
    p[c] -= n; T.chest[c] += n; p.dirty = T.dirty = true; return true;
  }
  /** to: in a free-for-all, the clan a siege engine or monster is sent against. */
  buy(id, item, to) {
    useMap(this.map); const p = this.players.get(id); if (!p) return 'No player';
    const T = this.teams[p.team], m = points[p.team].shop, fail = (w) => { this.emit({ e: 'toast', to: id, m: w, bad: 1 }); return w; };
    if (!p.alive || this.over) return fail('You cannot buy right now.');
    if ((p.body.x - m.x) ** 2 + (p.body.z - m.z) ** 2 > 49 || p.body.y > 3) return fail('Stand near your merchant to trade.');
    // the clan chest is good at the merchant too; what you carry goes first, since that is what a death would cost you
    const pay = (cost) => {
      for (const c in cost) if (p[c] + T.chest[c] < cost[c]) return false;
      for (const c in cost) { const own = Math.min(p[c], cost[c]); p[c] -= own; if (cost[c] > own) { T.chest[c] -= cost[c] - own; T.dirty = true; } }
      p.dirty = true; return true;
    };
    const gear = [['wep', WEAPONS], ['sh', SHIELDS], ['arm', ARMORS], ['rng', RANGED], ['pick', PICKS]];
    for (const [f, L] of gear) {
      const i = L.findIndex((x) => x && x.id === item); if (i < 0) continue;
      const it = L[i]; if (!it.cost) return fail('Not for sale.');
      if (p[f] === i) return fail('You already carry that.');
      if (f === 'pick' && i !== p.pick + 1) return fail(i <= p.pick ? 'You already have better.' : 'Upgrade the pickaxe one step at a time.');
      if ((f === 'sh' || f === 'arm') && i < p[f]) return fail('You already have better.');
      if (!pay(it.cost)) return fail('Not enough ' + this.short(it.cost) + '.');
      p[f] = i; p.info = true;
      if (f === 'rng') { if (i === 3) { p.con.bolts += it.ammo; } else p.con.arrows += it.ammo; }
     
      this.emit({ e: 'bought', id, item }); return null;
    }
    if (CONSUM[item]) {
      const it = CONSUM[item]; if (it.max && p.con[item] >= it.max) return fail('You cannot carry more of those.');
      if (!pay(it.cost)) return fail('Not enough ' + this.short(it.cost) + '.');
      p.con[item] += it.give; this.emit({ e: 'bought', id, item }); return null;
    }
    if (this.playtest && !p.bot) {
      const orders = this.map === 'ffa' ? FFA_TEST_UNITS : VERSUS_TEST_UNITS;
      if (Object.hasOwn(orders, item)) return this.buyTestUnit(p, item, orders[item], to, fail);
    }
    return this.buyForClan(p, item, to, pay, fail);
  }
  buyTestUnit(p, item, order, to, fail) {
    const guard = order.item === 'pillar', dest = guard ? p.team : this.sendTo(p, to);
    if (dest < 0) return fail('Choose who to send it to.');
    if (order.item) {
      // Use the normal targeting, siege limits, summons and tower upgrades. Only payment changes.
      const error = this.buyForClan(p, order.item, dest, () => true, fail);
      if (error) return error;
    } else {
      const troops = this.units.filter((u) => u.team === p.team && u.type <= ARCHER);
      if (troops.length >= TEST_TROOP_LIMIT) return fail(`Wait until fewer than ${TEST_TROOP_LIMIT} troops are in the field.`);
      const u = this.addUnit(order.type, p.team, 0, 10, 0, dest);
      if (this.map === 'ffa') { u.meet = true; u.wave = this.waveNo || 1; }
      this.emit({ e: 'bought', id: p.id, item });
    }
    const m = guard ? 'An archer joined each gate tower.' : `Sent your ${order.name} to ${this.nameOf(dest)}.`;
    this.emit({ e: 'toast', to: p.id, m });
    return null;
  }
  buyForClan(p, item, to, pay, fail) {
    const id = p.id, T = this.teams[p.team];
    if (TEAMUP[item]) {
      if (this.noUpgrade(item)) return fail('Not for sale in this mode.');
      const it = TEAMUP[item], l = T.up[item]; if (l >= it.cost.length) return fail('Fully upgraded.');
      if (!pay({ [it.cur]: it.cost[l] })) return fail('Not enough ' + this.short({ [it.cur]: 1 }) + '.');
      T.up[item]++; T.dirty = true; if (item === 'pillar') this.syncGuards(T);
      this.emit({ e: 'bought', id, item }); this.emit({ e: 'teamup', team: p.team, m: `${p.name} bought ${it.name} ${['I', 'II', 'III', 'IV'][l]}` }); return null;
    }
    if (this.siege[item]) {
      const it = this.siege[item];
      const dest = this.sendTo(p, to); if (dest < 0) return fail('Choose who to send it to.');
      if (item === 'giant' && this.teams[dest].gates.every((g) => g.hp <= 0)) return fail('No gates are left for a giant to break.');
      if (this.units.filter((u) => u.team === p.team && u.type >= 2 && u.type !== GUARD).length >= 5) return fail('Your siege force is at its limit of 5.');
      if (!pay(it.cost)) return fail('Not enough ' + this.short(it.cost) + '.');
      const type = { ram: RAM, catapult: CATAPULT, hound: HOUND, troll: TROLL, giant: GIANT, golem: GOLEM, irongiant: IRON }[item];
      this.addUnit(type, p.team, 0, 20).dest = dest;
      this.emit({ e: 'bought', id, item });
      this.emit({ e: 'summon', team: p.team, type, monster: it.monster ? 1 : 0, ...this.summonMsg(p, it, dest) }); return null;
    }
    return fail('Unknown item.');
  }
  get siege() { return SIEGE; }
  get isleTimes() { return GENS; }
  /** A unit that players and cannons can neither see nor hurt: the Cù-Sìth, in every mode. */
  ghost(u) { return u.type === HOUND; }
  noUpgrade() { return false; }
  sendTo(p) { return 1 - p.team; }
  summonMsg(p, it) { return { ...(it === this.siege.hound ? { to: p.id } : {}), // nobody else is told about the hound
    m: it.monster ? `${this.nameOf(p.team)} has summoned a ${it.name}!` : `${this.nameOf(p.team)} has built a ${it.name}` }; }
  short(cost) { return Object.keys(cost).map((c) => ({ fe: 'iron', au: 'gold', pe: 'Kelpie Pearls', ru: 'Cailleach Runes' })[c]).join(' and '); }

  // ------------------------------------------------------------ minions
  /** Where a unit mustered at (x, d) of its castle stands in the world. */
  muster(team, x, d) { return [x, toZ(team, d)]; }
  addUnit(type, team, x, d, y = 0, dest = 1 - team) {
    const s = UNITS[type], T = this.teams[team];
    const at = this.muster(team, x, d);
    const hp = type === HOUND ? GHOST.hp : s.hp * (type <= ARCHER || type === GUARD ? 1 + 0.2 * T.up.mhp : 1);
    const u = { kind: 'u', id: this.nextId++, type, team, dest, x: at[0], y, z: at[1], yaw: faceOut(team), hp, max: hp, cd: Math.random(), tgt: null, think: Math.random() * 0.3, lane: (Math.random() - 0.5) * 22, foe: null, foeT: -99, st: 0, stT: 0, wind: null, moving: false, path: null };
    this.units.push(u); return u;
  }
  wave() {
    const first = this.waveNo === 0; this.waveNo++;
    for (const T of this.teams) {
      if (this.units.filter((u) => u.team === T.t && u.type <= ARCHER).length > 44) continue;
      const l = T.up.mwave, late = Math.min(4, Math.floor(this.time / 300)); let w = first ? 12 + 3 * Math.floor(this.size) : 6 + 2 * l + late, a = first ? Math.round(w / 3) : 2 + (l >= 2 ? 1 : 0) + (l >= 3 ? 1 : 0) + (late >= 2 ? 1 : 0);
      const n = w + a;
      for (let i = 0; i < n; i++) { const row = Math.floor(i / 6), col = i % 6; this.addUnit(i < w ? WARRIOR : ARCHER, T.t, (col - 2.5) * 1.5, 10 + row * 1.7 + (i < w ? 0 : 1)); }
    }
    this.emit({ e: 'wave', n: this.waveNo });
  }
  syncGuards(T) {
    const want = T.up.pillar;
    points[T.t].pillars.forEach((p, k) => {
      for (let i = this.units.filter((u) => u.type === GUARD && u.team === T.t && u.post === k).length + T.guardRespawn.filter((g) => g.k === k).length; i < want; i++) {
        const u = this.addUnit(GUARD, T.t, 0, 0, 14); const a = this.units.filter((q) => q.type === GUARD && q.team === T.t && q.post === k).length * 2.1; u.x = p.x + Math.cos(a) * 1.5; u.z = p.z + Math.sin(a) * 1.5; u.post = k;
      }
    });
  }
  offField(x, z, ax) { return ax > 50; }
  /** Where may minions not stand? Cheap analytic version of the castle plan. */
  blocked(u, x, z) {
    const t = sectorOf(x, z), d = depthOf(t, x, z), lx = acrossOf(t, x, z), ax = Math.abs(lx), r = Math.min(0.9, UNITS[u.type].r);
    if (d < -21.5) { if (this.offField(x, z, ax)) return true; for (const c of midStatics) if (c.tag === 'rock' && (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + r) ** 2) return true; return false; }
    const T = this.teams[t];
    if (d < -8.5) return ax > 4.2 - Math.min(r, 0.6);
    if (d < 0) { if (ax > 39 || (ax > 11 && ax < 14 && d > -1.4)) return true; if ((ax - 8) ** 2 + (d + 1) ** 2 < (3.5 + r * 0.6) ** 2) return true; if ((ax - 34) ** 2 + (d + 2) ** 2 < 42) return true; return false; }
    if (d < 5) return ax > 4 - r * 0.7 || (u.team !== t && T.gates[0].hp > 0 && d > 1.4 - r && d < 3);
    if (d < 44.8 - r * 0.3) {
      if (ax > 26.4) return true;
      for (const [sx, sd] of STAIRS) if ((lx - sx) ** 2 + (d - sd) ** 2 < 23) return true;
      if (lx > 11.4 && lx < 17.6 && d > 28.4 && d < 35) return true;
      if (lx < -11.9 && lx > -15.1 && d > 40.8) return true;
      if (lx < -12.6 && lx > -20 && d > 28.4 && d < 33) return true;
      return (lx - 13) ** 2 + (d - 10.5) ** 2 < 4;
    }
    if (d < 49.8) return ax > 3.5 - r * 0.5 || (u.team !== t && T.gates[1].hp > 0 && d > 48 - r);
    return ax > 12.8 || d > 72.5;
  }
  goal(u) {
    const d0 = toD(u.team, u.z), et = 1 - u.team, de = toD(et, u.z), E = this.teams[et], s = UNITS[u.type];
    const small = clamp(u.lane * 0.22, -2.4, 2.4) * (s.r > 1 ? 0.2 : 1);
    if (d0 > -22.5) return Math.abs(u.x) > 3.2 && d0 > 6 ? [clamp(u.x, -2.5, 2.5), toZ(u.team, Math.max(6, d0 - 6))] : [small, toZ(u.team, d0 - 8)];
    const stop = s.r + 0.4;
    if (de < -25) {
      if (u.type === CATAPULT && E.gates[0].hp > 0 && de > -46) return null;
      // warriors and archers march down the road between the castles; off it (after a fight) they head straight back to it
      if (u.type <= ARCHER) return [small, u.z + TEAM_SIGN[et] * (Math.abs(u.x) > ROAD ? 3 : 8)];
      return [de < -36 ? clamp(u.lane, -11, 11) * (s.r > 1 ? 0.4 : 1) : small, u.z + TEAM_SIGN[et] * 8];
    }
    if (E.gates[0].hp > 0 && de < 4) return [small, toZ(et, 1.2 - stop)];
    if (de < 6) return [small, toZ(et, 9)];
    if (E.gates[1].hp > 0) return [small * 1.2, toZ(et, 48 - stop)];
    if (de < 48) return [clamp(u.x, -2.6, 2.6), toZ(et, Math.max(de + 4, 46))];
    return [small, toZ(et, 67)];
  }
  /** Is this a warrior or archer marching down the open road with nothing to fight? Then it stays on the road. */
  keepRoad(u) { return u.type <= ARCHER && !u.tgt && !(u.struct && u.struct.hp > 0) && depthOf(sectorOf(u.x, u.z), u.x, u.z) < -21.5; }
  /** How far a spot is from the middle of the road between the castles. */
  offRoad(x) { return Math.abs(x); }
  catapultTarget(enemy, depth) {
    // Let the whole cart clear each doorway before it stops to fire.
    const [front, inner] = enemy.gates;
    if (front.hp > 0) return depth > -47 ? front : null;
    if (inner.hp > 0) return depth >= 7 ? inner : null;
    return depth >= 55 && enemy.throne.hp > 0 ? enemy.throne : null;
  }
  structTarget(u) {
    const et = 1 - u.team, E = this.teams[et], de = toD(et, u.z), s = UNITS[u.type];
    if (u.type === CATAPULT) return this.catapultTarget(E, de);
    const inside = de > 5;
    const reach = s.r + (u.type === ARCHER ? 9 : u.type === WARRIOR ? 2.6 : s.range);
    if (E.gates[0].hp > 0 && !inside) return Math.abs(u.x) < 8 && 1.6 - de < reach && de < 2 ? E.gates[0] : null;
    if (E.gates[1].hp > 0) return inside && Math.abs(u.x) < 8 && 48.3 - de < reach ? E.gates[1] : null;
    return E.throne.hp > 0 && de > 48 && 70 - de < (u.type === ARCHER ? 14 : 5 + s.r) ? E.throne : null;
  }
  zone(x, z, y) {
    const k = zoneOf(x, z); if (!k) return 0;
    const N = this.teams.length, t = (k - 1) % N, T = this.teams[t];
    if (k > N) return T.gates[1].hp > 0 ? k : T.gates[0].hp > 0 ? k - N : 0;
    return T.gates[0].hp > 0 ? k : 0;
  }
  canAttackUnit(u, v) { return u.team !== v.team; }
  acquire(u) {
    if (u.type === HOUND) { // it hunts warriors and archers, never players; with none near it goes for the gates
      const z = this.zone(u.x, u.z); let best = null, bd = GHOST.sight ** 2;
      for (const v of this.units) if (v.team !== u.team && v.hp > 0 && v.type <= ARCHER && this.canAttackUnit(u, v) && this.zone(v.x, v.z) === z) { const d = dist2(u, v); if (d < bd) { bd = d; best = v; } }
      return best;
    }
    const s = UNITS[u.type], uz = this.zone(u.x, u.z), ranged = u.type === ARCHER || u.type === GUARD, now = this.time;
    const guard = u.type === GUARD;
    const seeU = (v) => v.hp > 0 && (guard || v.type === GUARD ? v.type !== GUARD && depthOf(u.team, v.x, v.z) < 0 && guard : this.zone(v.x, v.z) === uz && (Math.abs(v.y - u.y) < 3 || ranged));
    if (u.type === GIANT || u.type === RAM || u.type === CATAPULT || u.type === GOLEM || u.type === IRON) return null;
    // 1. locked on a high-health mob until it falls
    if (u.tgt && u.tgt.kind === 'u' && u.tgt.hp > 0 && this.canAttackUnit(u, u.tgt) && MON(u.tgt.type) && dist2(u, u.tgt) < 900) return u.tgt;
    // 2. a player who struck us
    if (u.foe && u.foe.alive && now - u.foeT < 6 && this.seePlayer(u, u.foe, uz, ranged) && dist2(u, u.foe.body) < (ranged ? 400 : 169)) return u.foe;
    let best = null, bd = 1e9, mon = null, md = 1e9, anyNear = false;
    if (u.type === TROLL) { // the troll charges any rival player who comes within its sight, ahead of minions
      for (const q of this.players.values()) if (q.team !== u.team && q.alive && this.seePlayer(u, q, uz, false)) { const d = dist2(u, q.body); if (d < TROLL_RAGE.sight ** 2 && d < bd) { bd = d; best = q; } }
      if (best) return best;
    }
    const R = guard ? s.range : u.type === HOUND ? 24 : u.type === ARCHER ? 21 : 17;
    for (const v of this.units) {
      if (v.team === u.team || v.hp <= 0) continue;
      const d = dist2(u, v); if (d > 1225) continue;
      if (!this.canAttackUnit(u, v) || !seeU(v)) continue;
      if (v.type <= ARCHER) anyNear = true;
      const m = v.type === GIANT || v.type === TROLL || v.type === GOLEM;
      if (m && u.type <= ARCHER && d < 18 * 18 && d < md) { md = d; mon = v; }
      if (d < R * R && d < bd) { bd = d; best = v; }
    }
    if (mon) return mon;
    if (best) return best;
    if (u.type === TROLL) return null;
    // 3. tunnel vision: players only matter once no enemy minions remain around, and only very close
    if (!anyNear) {
      const pr = guard ? s.range : u.type === ARCHER ? 6 : 3;
      for (const q of this.players.values()) {
        if (q.team === u.team || !q.alive || !this.seePlayer(u, q, uz, ranged)) continue;
        if (guard && !(depthOf(u.team, q.body.x, q.body.z) > -22 && depthOf(u.team, q.body.x, q.body.z) < 0)) continue;
        const d = dist2(u, q.body); if (d < pr * pr && d < bd) { bd = d; best = q; }
      }
      if (best) return best;
      for (const o of this.props) if (o.team !== u.team && o.type === 'wall' && !guard && dist2(u, o) < 6) return o;
    }
    return null;
  }
  seePlayer(u, q, uz, ranged) { if (q.invuln > 0) return false; if (u.type === GUARD) return true; return this.zone(q.body.x, q.body.z) === uz && (Math.abs(q.body.y - u.y) < 2.6 || (ranged && Math.abs(q.body.y - u.y) < 16)); }

  stepUnit(u) {
    const s = UNITS[u.type]; u.cd -= DT; u.moving = false;
    if (u.stT > 0) u.stT -= DT; else u.st = 0;
    if (u.stun > 0) { u.stun -= DT; return; } // dazed by a troll's blow
    if (u.wind) { if (u.type === GOLEM && u.wind.t > 0.45) this.faceFoe(u, u.wind.v); u.wind.t -= DT; if (u.wind.t <= 0) { const w = u.wind; u.wind = null; this.unitHit(u, w.v); } if (u.type >= GIANT) return; }
    u.think -= DT;
    if (u.think <= 0) { u.think = 0.3; u.tgt = this.acquire(u); u.struct = null; if (!u.tgt && u.type !== GUARD) { u.struct = this.structTarget(u); } else if (u.tgt && u.tgt.kind !== 'p' && u.type === TROLL && dist2(u, u.tgt) > 144) u.struct = this.structTarget(u); }
    if (u.type === GIANT) u.roll = this.inDoor(u) ? 1 : 0;
    if (u.type === GOLEM) {
      // nobody in reach is left standing: it stops, turns to them and keeps striking, and only then walks on. At a gate or throne every blow crushes those around it as well.
      const f = u.roll || u.rollT > 0 || (u.struct && u.struct.hp > 0) ? null : this.crushable(u);
      if (f) { this.faceFoe(u, f); if (u.cd <= 0) { this.unitAttack(u, f, s); u.cd = CRUSH.cd; } return; }
      if (this.stepRoll(u, s)) return;
    }
    let t = u.tgt;
    if (t && (t.hp <= 0 || t.alive === false)) { t = u.tgt = null; u.think = 0; }
    if (t) {
      const tp = t.body || t, tr = t.kind === 'u' ? UNITS[t.type].r : 0.45, dx = tp.x - u.x, dz = tp.z - u.z, d = Math.hypot(dx, dz);
      u.face = Math.atan2(-dx, -dz);
      if (d - tr - s.r < s.range - 0.5) { if (u.cd <= 0) this.unitAttack(u, t, s); }
      else if (s.speed) this.walk(u, tp.x, tp.z, s);
    } else if (u.struct && u.struct.hp > 0) {
      const g = u.struct, dx = clamp(u.x, g.x - 3, g.x + 3) - u.x, dz = g.z - u.z; u.face = Math.atan2(-dx * 0.5, -dz); if (this.atStruct(u, g, s)) return;
      if (u.cd <= 0) this.unitAttack(u, g, s);
      else if (u.type === WARRIOR && Math.abs(dz) > 1.9) this.walk(u, clamp(u.x, -3, 3), g.z, s);
    } else if (s.speed) { const g = this.goal(u); if (g) this.walk(u, g[0], g[1], s); }
    if (u.face !== undefined) { let a = u.face - u.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); u.yaw += a * Math.min(1, DT * (s.r > 1 ? 4 : 10)); }
    if (s.speed) u.y = this.unitY(u);
  }
  atStruct() { return false; }
  /** The Fomorian giant is taller than a doorway: inside an open one (its own clan's, or a broken one) it ducks. Only the look changes; the flag rides on the roll bit. */
  inDoor(u) { const t = u.z > 0 ? 0 : 1, d = toD(t, u.z), i = DUCK.findIndex(([a, b]) => d > a && d < b), g = this.teams[t].gates[i]; return !!(g && (t === u.team || g.hp <= 0) && Math.abs(u.x) < 9); }
  /** Too big for a doorway, the golem curls into a boulder before an open one, rolls through and stands up again. True while it is busy with that. */
  stepRoll(u, s) {
    const t = u.z > 0 ? 0 : 1, d = toD(t, u.z), i = ROLL.doors.findIndex(([a, b]) => d > a && d < b), g = this.teams[t].gates[i], way = u.struct && u.struct.hp > 0 ? null : this.goal(u);
    const want = !!(way && g && (t === u.team || g.hp <= 0) && Math.abs(u.x) < 9 && (Math.sign(way[1] - u.z) === Math.sign(toZ(t, ROLL.doors[i][u.team === t ? 0 : 1]) - u.z)));
    if (u.rollT > 0) { u.rollT -= DT; return true; }
    if (want !== !!u.roll) { u.roll = want ? 1 : 0; u.rollT = ROLL.fold; u.crushT = 0; u.st = 0; return true; }
    if (!u.roll) return false;
    this.walk(u, Math.abs(u.x) > 0.3 ? u.x * 0.5 : 0, u.z + Math.sign(way[1] - u.z) * 3, { ...s, speed: ROLL.speed }); u.y = this.unitY(u);
    { let a = u.face - u.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); u.yaw += a * Math.min(1, DT * 6); }
    u.crushT -= DT; if (u.crushT <= 0) { u.crushT = 0.3; this.splash(u, u.x, u.y, u.z, ROLL.r, ROLL.dmg, 'golem'); }
    return true;
  }
  faceFoe(u, f) { const q = f.body || f; if (!f.box) u.face = Math.atan2(u.x - q.x, u.z - q.z); let a = u.face - u.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); u.yaw += a * Math.min(1, DT * 4); }
  /** The closest enemy within the golem's reach. */
  crushable(u) {
    const z = this.zone(u.x, u.z); let best = null, bd = CRUSH.reach ** 2;
    for (const v of this.units) if (this.canAttackUnit(u, v) && v.hp > 0 && v.type !== GUARD && this.zone(v.x, v.z) === z) { const d = dist2(u, v); if (d < bd) { bd = d; best = v; } }
    for (const q of this.players.values()) if (q.team !== u.team && q.alive && !(q.invuln > 0) && q.body.y < u.y + 5 && this.zone(q.body.x, q.body.z) === z) { const d = dist2(u, q.body); if (d < bd) { bd = d; best = q; } }
    return best;
  }
  unitY(u) {
    const t = sectorOf(u.x, u.z), d = depthOf(t, u.x, u.z);
    if (d > -21.2 && d < -8.8) return 0.12;
    if (d > 65.5 && Math.abs(acrossOf(t, u.x, u.z)) < 5) return d > 67.7 ? 0.9 : d > 66.6 ? 0.6 : 0.3;
    return terrain(u.x, u.z);
  }
  walk(u, tx, tz, s) {
    let dx = tx - u.x, dz = tz - u.z; const d = Math.hypot(dx, dz); if (d < 0.15) return;
    const sp = s.speed * DT; dx = dx / d * sp; dz = dz / d * sp; u.moving = true;
    u.face = Math.atan2(-dx, -dz);
    if (this.blocked(u, u.x, u.z)) { u.x += dx; u.z += dz; return; }
    if (!this.blocked(u, u.x + dx, u.z + dz)) { u.x += dx; u.z += dz; }
    else if (Math.abs(dx) > sp * 0.12 && !this.blocked(u, u.x + Math.sign(dx) * sp, u.z)) u.x += Math.sign(dx) * sp * 0.85;
    else if (Math.abs(dz) > sp * 0.12 && !this.blocked(u, u.x, u.z + Math.sign(dz) * sp)) u.z += Math.sign(dz) * sp * 0.85;
    else { const side = u.id % 2 ? 1 : -1, px = -dz * side, pz = dx * side; if (!this.blocked(u, u.x + px, u.z + pz)) { u.x += px; u.z += pz; } else if (!this.blocked(u, u.x - px, u.z - pz)) { u.x -= px; u.z -= pz; } }
  }
  /** The Cù-Sìth's bite: a set amount on gate or throne, and on troops a bite that also cuts into those packed round its prey. */
  bite(u, t) {
    if (u.hp <= 0 || t.hp <= 0) return;
    if (t.kind === 'gate' || t.kind === 'throne') return this.hurt(t, GHOST.gate, u);
    if (t.kind !== 'u' || dist2(u, t) > 25) return; const b = GHOST.bite;
    for (const v of this.units) if (v !== t && v.team !== u.team && v.hp > 0 && v.type <= ARCHER && this.canAttackUnit(u, v) && dist2(v, t) < GHOST.reach ** 2) this.hurt(v, b * GHOST.cleave, u);
    this.hurt(t, b, u);
  }
  unitAttack(u, t, s) {
    u.cd = s.cd * (0.92 + Math.random() * 0.16); u.st = 1; u.stT = Math.min(0.8, s.cd * 0.7);
    if (u.type === ARCHER || u.type === GUARD) { u.wind = { t: 0.35, v: t }; u.stT = 0.6; }
    else if (u.type >= GIANT) { const w = { [GOLEM]: 1.65, [GIANT]: 1.1, [TROLL]: 1.05, [HOUND]: 0.25, [RAM]: 0.9, [CATAPULT]: 0.5, [IRON]: 1.1 }[u.type]; u.wind = { t: w, v: t }; u.stT = w + 0.5; }
    else u.wind = { t: 0.3, v: t };
    if (u.type === HOUND) u.cd = GHOST.cd;
  }
  unitHit(u, t) {
    if (u.type === HOUND) return this.bite(u, t);
    if (u.hp <= 0 || ((t.hp <= 0 || t.alive === false) && u.type !== GOLEM)) return;
    const s = UNITS[u.type], mul = u.type <= ARCHER || u.type === GUARD ? (1 + 0.2 * this.teams[u.team].up.mdmg) : 1, tp = t.body || t;
    const st = t.kind === 'gate' || t.kind === 'throne' || t.kind === 'cannon';
    const small = u.type <= ARCHER || u.type === GUARD;
    const dmg = u.type === GIANT && t.kind === 'gate' ? t.max * GIANT_GATE : t.kind === 'p' && small ? MINION_VS_PLAYER : (st ? s.gate : t.kind === 'prop' ? Math.max(10, s.gate) : s.dmg) * mul;
    const d = Math.hypot(tp.x - u.x, tp.z - u.z);
    if (u.type === ARCHER || u.type === GUARD) {
      const T = d / 30 + 0.12; const [jx, jz] = this.aimAt(u, t, tp), ty = st ? 2.5 : tp.y + 1.2;
      this.lobs.push({ t: T, dmg, v: t, src: u, x: jx, z: jz, k: 'arrow' });
      return this.emit({ e: 'lob', k: 'arrow', a: [r2(u.x), r2(u.y + 1.5), r2(u.z)], b: [r2(jx), r2(ty), r2(jz)], T: r2(T) });
    }
    if (u.type === CATAPULT) {
      this.lobs.push({ t: 2.2, dmg, v: t, src: u, x: t.x, y: 2, z: t.z, r: 4, splash: 50, k: 'boulder' });
      return this.emit({ e: 'lob', k: 'boulder', a: [r2(u.x), r2(u.y + 3), r2(u.z)], b: [r2(t.x), 2.5, r2(t.z)], T: 2.2 });
    }
    if (u.type === TROLL) {
      const fx = -Math.sin(u.yaw), fz = -Math.cos(u.yaw), x = u.x + fx * 1.4, z = u.z + fz * 1.4; // centred close in front, so its 7 m slam also catches anyone circling round its back
      this.splash(u, x, u.y, z, s.splash, s.dmg, 'troll'); if (st) this.hurt(t, dmg, u);
      return this.emit({ e: 'slam', x: r2(x), y: r2(u.y), z: r2(z), r: s.splash, k: 'troll' });
    }
    if (u.type === GOLEM) {
      const x = u.x - Math.sin(u.yaw) * 4.2, z = u.z - Math.cos(u.yaw) * 4.2;
      this.splash(u, x, u.y, z, s.splash, s.dmg, 'golem'); if (st && t.hp > 0) this.hurt(t, dmg, u);
      return this.emit({ e: 'slam', x: r2(x), y: r2(u.y), z: r2(z), r: s.splash, k: 'golem' });
    }
    if (u.type === GIANT || u.type === RAM || u.type === IRON) { if (st) { this.hurt(t, dmg, u); this.emit({ e: 'slam', ...this.ramSpot(u, t), y: 1, r: 3, k: u.type === RAM ? 'ram' : 'giant' }); } return; }
    if (!st && d > s.range + s.r + 1.6 + (t.kind === 'u' ? UNITS[t.type].r : 0.4)) return;
    this.hurt(t, dmg, u, { melee: 1 });
  }
  /** Where on a target an archer's arrow lands: spread along a gate, dead centre on anything else. */
  aimAt(u, t, tp) { return [t.box ? clamp(u.x, -2.5, 2.5) : tp.x, tp.z]; }
  ramSpot(u, t) { return { x: r2(u.x * 0.5), z: r2(t.z) }; }
  separate() {
    const U = this.units, n = U.length, odd = this.tick & 1;
    for (let i = odd; i < n; i += 2) {
      const a = U[i]; if (a.type === GUARD || a.hp <= 0) continue; const ra = UNITS[a.type].r; let px = 0, pz = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) continue; const b = U[j]; const dz = a.z - b.z; if (dz > 2.6 || dz < -2.6) continue; const dx = a.x - b.x; if (dx > 2.6 || dx < -2.6) continue;
        if (b.type === GUARD || Math.abs(a.y - b.y) > 2) continue;
        const rr = (ra + UNITS[b.type].r) * 0.95, d2 = dx * dx + dz * dz; if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2) || 0.01, m = (rr - d) * (ra < UNITS[b.type].r ? 0.6 : ra > UNITS[b.type].r ? 0.03 : 0.35);
        px += (d2 ? dx / d : (i - j > 0 ? 1 : -1)) * m; pz += dz / d * m;
      }
      if ((px || pz) && this.keepRoad(a)) { // jostling never shoves a marching minion off the road, only along it
        const o = this.offRoad(a.x, a.z), off = (x, z) => { const q = this.offRoad(x, z); return q > ROAD && q > o; };
        if (off(a.x + px, a.z + pz)) { if (!off(a.x + px, a.z)) pz = 0; else if (!off(a.x, a.z + pz)) px = 0; else px = pz = 0; }
      }
      if (px || pz) { const l = Math.hypot(px, pz); if (l > 0.16) { px *= 0.16 / l; pz *= 0.16 / l; } if (!this.blocked(a, a.x + px, a.z + pz)) { a.x += px; a.z += pz; } else if (!this.blocked(a, a.x + px, a.z)) a.x += px; else if (!this.blocked(a, a.x, a.z + pz)) a.z += pz; }
    }
  }

  // ------------------------------------------------------------ cannons, projectiles, objectives
  /** Can this cannon shoot at a spot? Only ever in the half-circle it faces, never behind it. Front pair: anyone outside the walls, right up to the front gate. Back pair: the courtyard. */
  cannonReach(T, c, x, y, z, isPlayer) {
    const d = depthOf(T.t, x, z), lx = acrossOf(T.t, x, z), ax = Math.abs(lx);
    const lean = this.cannonLean(T, c); if ((depthOf(T.t, c.x, c.z) - d) * Math.cos(lean) - (lx - acrossOf(T.t, c.x, c.z)) * Math.sin(lean) <= 0) return false; // it cannot turn round
    if (c.idx >= 2) return d > 2 && d < 48.5 && ax < 28 && y < 6;
    if (((ax < 32.5 && d > 0 && d < 50) || (ax < 15.5 && d < 76 && d > 0)) && !(ax < 4 && d < 2.6 && y < 6)) return false; // past the gate, or up on the walls
    if (isPlayer && !(d > -20 && ax < this.cannonSide)) return false; // players only once they are over the moat bridge (or wading the moat)
    return d < 90 && (x - c.x) ** 2 + (z - c.z) ** 2 < this.cannonRange ** 2;
  }
  get cannonRange() { return 62; }
  get cannonSide() { return 52; }
  /** How far a cannon's forward direction leans toward the gate: front pair only. */
  cannonLean(T, c) { return c.idx < 2 ? Math.sign(acrossOf(T.t, c.x, c.z)) * CANNON.tilt : 0; }
  /** Can this cannon fire on that player right now? */
  inSights(T, c, p) { return p.alive && !(p.invuln > 0) && this.players.get(p.id) === p && this.cannonReach(T, c, p.body.x, p.body.y, p.body.z, true); }
  /** Whoever hurts a player in range of that clan's cannons draws their fire, whatever they were shooting at. */
  avenge(victim, by) {
    const T = this.teams[victim.team]; if (by.team === victim.team) return;
    for (const c of T.cannons) if (c.hp > 0 && (c.idx < 2 || T.gates[0].hp <= 0) && this.inSights(T, c, by)) c.focus = by;
  }
  stepCannons() {
    for (const T of this.teams) for (const c of T.cannons) {
      if (c.hp <= 0) continue;
      if (c.hp < c.max && this.time - c.lastHit > 6) c.hp = Math.min(c.max, c.hp + 8 * DT);
      const inner = c.idx >= 2; c.active = !inner || T.gates[0].hp <= 0;
      c.cd -= DT; if (!c.active || c.cd > 0) continue;
      c.cd = 0.25;
      // once on a player, stay on them until they die or get away; otherwise warriors first, and players only when no minion is in reach
      let best = null, bd = 1e9;
      if (c.focus && !this.inSights(T, c, c.focus)) c.focus = null;
      if (c.focus) { best = c.focus; bd = dist2(best.body, c); }
      else for (const u of this.units) if (u.team !== T.t && u.hp > 0 && !this.ghost(u) && this.cannonReach(T, c, u.x, u.y, u.z, false)) { const d = dist2(u, c); if (d < bd) { bd = d; best = u; } }
      if (!best) for (const p of this.players.values()) if (p.team !== T.t && p.alive && !(p.invuln > 0) && this.cannonReach(T, c, p.body.x, p.body.y, p.body.z, true)) { const d = dist2(p.body, c); if (d < bd) { bd = d; best = p; } }
      if (!best) continue; if (best.kind === 'p') c.focus = best;
      // the ball follows whoever it was fired at; only the back pair also bursts
      const tp = best.body || best, d = Math.sqrt(bd), TT = 0.35 + d / 42, isP = best.kind === 'p';
      const ahead = faceOut(T.t) + this.cannonLean(T, c), turn = Math.atan2(-(tp.x - c.x), -(tp.z - c.z)) - ahead;
      c.yaw = ahead + clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -1.55, 1.55); c.cd = (inner ? 2.2 : 2.4) * this.slowPowder; // powder freezes in the late winter, so the cannons slow down
      this.lobs.push({ t: TT, dmg: isP ? 36 : 75, v: best, src: c, x: tp.x, y: tp.y, z: tp.z, k: 'ball', area: inner ? (isP ? 22 : 40) : 0 });
      this.emit({ e: 'lob', k: 'ball', a: [r2(c.x - Math.sin(c.yaw) * 2.4), r2(c.y + 1.3), r2(c.z - Math.cos(c.yaw) * 2.4)], b: [r2(tp.x), r2(tp.y + 1), r2(tp.z)], T: r2(TT), s: inner ? 1 : 0, c: [T.t, c.idx, r2(c.yaw)], v: isP ? [1, best.id] : [0, best.id & 0xffff] });
    }
  }
  stepLobs() {
    for (let i = this.lobs.length - 1; i >= 0; i--) {
      const l = this.lobs[i]; l.t -= DT; if (l.area && l.v.kind === 'p' && l.v.alive) { l.x = l.v.body.x; l.y = l.v.body.y; l.z = l.v.body.z; } if (l.t > 0) continue; this.lobs.splice(i, 1);
      if (l.v && l.v.hp > 0 && l.v.alive !== false) { const tp = l.v.body || l.v; if (l.k !== 'arrow' || l.v.box || (tp.x - l.x) ** 2 + (tp.z - l.z) ** 2 < 2.6) this.hurt(l.v, l.dmg, l.src); }
      if (l.area) { // back cannons: the target takes the full hit, anyone close to them a lesser one
        const at = l.v.kind === 'p' && !l.v.alive ? l : l.v.body || l.v; this.splash(l.src, at.x, at.y + 0.5, at.z, 3, l.area, l.k, 0, l.v);
      }
      if (l.splash) this.splash(l.src, l.x, l.y, l.z, l.r, l.splash, l.k);
    }
  }
  stepProj() {
    for (let i = this.proj.length - 1; i >= 0; i--) {
      const p = this.proj[i]; p.life -= DT; let hit = null, dead = p.life <= 0; const foes = this.foes(p.team);
      const n = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vy, p.vz) * DT / 0.45));
      for (let k = 0; k < n && !dead; k++) {
        p.x += p.vx * DT / n; p.y += p.vy * DT / n; p.z += p.vz * DT / n;
        for (const q of this.players.values()) if (q.team !== p.team && q.alive && p.y > q.body.y - 0.1 && p.y < q.body.y + 2 && (p.x - q.body.x) ** 2 + (p.z - q.body.z) ** 2 < 0.36) { hit = q; break; }
        if (!hit) for (const u of this.units) if (u.team !== p.team && u.hp > 0 && !this.ghost(u)) { const s = UNITS[u.type]; if (p.y > u.y - 0.1 && p.y < u.y + s.h && (p.x - u.x) ** 2 + (p.z - u.z) ** 2 < (s.r + 0.12) ** 2) { hit = u; break; } }
        for (const E of foes) { if (hit) break;
        for (const c of E.cannons) if (c.hp > 0 && (p.x - c.x) ** 2 + (p.y - c.y - 0.8) ** 2 + (p.z - c.z) ** 2 < 2.6) { hit = c; break; }
        if (!hit && E.gates[1].hp <= 0 && E.throne.hp > 0 && (p.x - E.throne.x) ** 2 + (p.z - E.throne.z) ** 2 < 2 && p.y < 5) hit = E.throne;
        if (!hit) for (const g of E.gates) if (g.hp > 0 && p.x > g.box.x0 && p.x < g.box.x1 && p.z > g.box.z0 && p.z < g.box.z1 && p.y < g.box.y1) { hit = g; break; }
        }
        if (!hit) for (const o of this.props) if (o.type === 'wall' && p.x > o.box.x0 && p.x < o.box.x1 && p.z > o.box.z0 && p.z < o.box.z1 && p.y > o.box.y0 && p.y < o.box.y1) { hit = o; break; }
        if (hit || solidAt(p.x, p.y, p.z)) dead = true;
      }
      p.vy -= p.g * DT;
      if (!dead) continue;
      this.proj.splice(i, 1);
      if (p.k === 'bomb') { this.splash(p.owner, p.x, p.y, p.z, 4.6, 88 * this.dmgMul(p.owner), 'bomb', 230); this.emit({ e: 'boom', id: p.id, p: [r2(p.x), r2(p.y), r2(p.z)] }); }
      else {
        this.emit({ e: 'pr-', id: p.id, p: [r2(p.x), r2(p.y), r2(p.z)], h: hit ? 1 : 0 });
        if (hit) { const w = RANGED[p.k === 'bolt' ? 3 : p.w === 2 ? 2 : 1]; let d = w.dmg * this.dmgMul(p.owner); if (hit.kind === 'cannon') d = w.cannon || d * 0.1; else if (hit.kind === 'gate') d *= 0.15; else if (hit.kind === 'prop') d *= hit.team === p.team ? 0 : 0.4; this.hurt(hit, d, p.owner, { k: p.k, from: { x: p.x - p.vx, z: p.z - p.vz } }); }
      }
    }
  }
  spawnOrb(ev, I) {
    const a = Math.random() * Math.PI * 2, R = 4 + Math.random() * 9, x = I.x + Math.cos(a) * R, z = I.z + Math.sin(a) * R;
    const o = { id: this.nextId++, c: ev.cur, x, y: terrain(x, z) + 0.9, z, until: this.time + 180 };
    this.pickups.push(o); this.emit({ e: 'pk+', id: o.id, c: o.c, x: r2(x), y: r2(o.y), z: r2(z) });
  }
  /** Excalibur: foretold at 29:30, rises in its stone at 30:00. Hold the hilt for ten seconds without taking a scratch and it is yours. */
  stepSword() {
    const S = this.sword, t = this.time;
    if (S.st === 0 && t >= SWORD.at - SWORD.warn) { S.st = 1; this.emit({ e: 'sword', st: 1, x: 0, z: 0 }); }
    if (S.st === 1 && t >= SWORD.at) { S.st = 2; [S.x, S.z] = SWORDS[Math.floor(Math.random() * SWORDS.length)]; this.rebuildBoxes(); this.emit({ e: 'sword', st: 2, x: S.x, z: S.z }); }
    if (S.st !== 2) return;
    for (const p of this.players.values()) {
      const b = p.body, ok = p.alive && (p.keys & K.USE) && !(p.keys & (K.ATTACK | K.BLOCK | K.HEAVY)) && !(b.stun > 0) && Math.hypot(b.x - S.x, b.z - S.z) < SWORD.reach && Math.abs(b.y - terrain(S.x, S.z)) < 2;
      if (!ok) { if (p.pulling) { p.pulling = false; p.pull = 0; this.emit({ e: 'pull', id: p.id, on: 0 }); } continue; }
      if (!p.pulling) { p.pulling = true; p.pull = 0; const say = t - (p.pullSaid ?? -99) > 12; if (say) p.pullSaid = t; this.emit({ e: 'pull', id: p.id, on: 1, say: say ? 1 : 0 }); }
      p.pull += DT; if (p.pull < SWORD.pull) continue;
      for (const q of this.players.values()) if (q.pulling) { q.pulling = false; q.pull = 0; this.emit({ e: 'pull', id: q.id, on: 0 }); }
      S.st = 3; this.rebuildBoxes(); p.wep = 4; p.slot = 1; p.dirty = p.info = true;
      this.emit({ e: 'sword', st: 3, x: S.x, z: S.z }); this.emit({ e: 'excalibur', id: p.id, team: p.team, m: `${p.name} has pulled Excalibur from the stone!` }); return;
    }
  }
  /** A pearl every 30 s from the start, a rune every 45 s from 10:00, and now and then a surge nobody sees coming. */
  stepGens() {
    const t = this.time;
    ISLES.forEach((I, i) => {
      const ev = this.isleTimes[I.kind], S = this.gens[i];
      if (t >= S.next) { S.next += ev.every; this.spawnOrb(ev, I); }
      if (t >= S.surgeAt) { S.surgeAt = t + between(SURGE.gap); S.left = SURGE.count; S.drip = t; S.on = true; this.emit({ e: 'surge', i, on: 1 }); }
      if (S.left > 0 && t >= S.drip) { S.left--; S.drip += SURGE.over / SURGE.count; this.spawnOrb(ev, I); }
      if (S.on && !S.left && t > S.drip + 8) { S.on = false; this.emit({ e: 'surge', i, on: 0 }); }
    });
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const o = this.pickups[i]; let by = null;
      for (const p of this.players.values()) if (p.alive && (p.body.x - o.x) ** 2 + (p.body.z - o.z) ** 2 < 2.2 && Math.abs(p.body.y + 0.9 - o.y) < 2) { by = p; break; }
      if (by) { by[o.c]++; by.dirty = true; by.orbs++; this.emit({ e: 'got', id: by.id, c: o.c, n: 1 }); }
      if (by || this.time > o.until) { this.pickups.splice(i, 1); this.emit({ e: 'pk-', id: o.id, by: by ? by.id : 0 }); }
    }
  }
  step() {
    useMap(this.map); this.tick++; this.time += DT;
    if (this.over) { for (const p of this.players.values()) p.queue.length = 0; return; }
    for (const p of this.players.values()) this.stepP(p);
    if (this.time < 0) return;
    if (this.time >= this.nextWave) { this.nextWave += WAVE_EVERY; this.wave(); }
    if (!this.winter && this.time > this.winterAt * 60) { this.winter = true; this.emit({ e: 'winter', m: "The Cailleach's winter sets in. Gates and thrones grow more brittle every minute." }); }
    for (const u of this.units) if (u.hp > 0) this.stepUnit(u);
    this.separate(); this.stepCannons(); this.stepProj(); this.stepLobs(); this.stepGens(); this.stepSword(); this.stepBags();
    for (const u of this.units) if (u.dead && u.type === GUARD) this.teams[u.team].guardRespawn.push({ k: u.post, t: this.time + 40 });
    if (this.units.some((u) => u.dead)) this.units = this.units.filter((u) => !u.dead);
    for (const T of this.teams) {
      if (T.out) continue;
      const l = T.up.forge, make = (c, n) => (T.forge[c] = Math.min(FORGE.cap[c], T.forge[c] + n * DT));
      make('fe', (0.85 + 0.35 * this.size) * FORGE.iron[l]); make('au', (0.1 + 0.055 * this.size) * FORGE.gold[l]);
      if (FORGE.pearl[l]) make('pe', 1 / FORGE.pearl[l]); if (FORGE.rune[l]) make('ru', 1 / FORGE.rune[l]);
      const due = T.guardRespawn.filter((g) => g.t <= this.time); if (due.length) { T.guardRespawn = T.guardRespawn.filter((g) => g.t > this.time); this.syncGuards(T); }
    }
  }

  // ------------------------------------------------------------ network views
  unitBuffer() {
    const U = this.units, b = Buffer.allocUnsafe(6 + U.length * 14);
    b.writeUInt8(1, 0); b.writeUInt32LE(this.tick, 1); b.writeUInt8(U.length, 5); let o = 6;
    for (const u of U) {
      b.writeUInt16LE(u.id & 0xffff, o); b.writeUInt8((u.type & 7) | (u.type > 7 ? 64 : 0) | ((u.team & 1) << 3) | (u.st << 4) | ((u.moving ? 1 : 0) << 5) | (u.roll ? 128 : 0), o + 2);
      b.writeInt16LE(Math.round(u.x * 100), o + 3); b.writeInt16LE(Math.round(u.y * 100), o + 5); b.writeInt16LE(Math.round(u.z * 100), o + 7);
      b.writeUInt8(Math.round((((u.yaw / (Math.PI * 2)) % 1) + 1) % 1 * 255), o + 9);
      // Whole HP, rounded up like player health. The second team bit shares the max HP word (see readUnit).
      b.writeUInt16LE(clamp(Math.ceil(u.hp), 0, 0x7fff), o + 10);
      b.writeUInt16LE(Math.min(Math.ceil(u.max), 0x7fff) | ((u.team >> 1) << 15), o + 12); o += 14;
    }
    return b;
  }
  common() {
    return {
      t: 's', k: this.tick, T: r2(this.time),
      p: [...this.players.values()].map((p) => [p.id, r2(p.body.x), r2(p.body.y), r2(p.body.z), r2(Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw))), r2(p.pitch), Math.ceil(p.hp), (p.alive ? 1 : 0) | (p.invuln > 0 ? 2 : 0) | (p.blocking ? 4 : 0) | (p.body.onGround ? 8 : 0) | (p.body.leaping ? 16 : 0) | (p.body.sprinting ? 32 : 0) | (p.body.climb ? 64 : 0) | (p.body.stun > 0 ? 128 : 0), p.slot, p.anim, p.animN || 0, p.alive ? 0 : Math.ceil(p.respawn)]),
      g: this.teams.map((T) => [Math.ceil(T.gates[0].hp), Math.ceil(T.gates[1].hp), Math.ceil(T.throne.hp), ...T.cannons.map((c) => Math.ceil(c.hp))]),
      f: this.teams.map((T) => CURS.map((c) => Math.floor(T.forge[c] + 1e-6))),
    };
  }
  self(p) { const b = p.body; return { q: p.lastSeq, b: [b.x, b.y, b.z, b.vx, b.vy, b.vz, b.onGround ? 1 : 0, b.stam, b.tired, b.leapCd, b.leaping, b.stun].map((v) => Math.round(v * 1000) / 1000) }; }
  inv(p) { return { t: 'inv', fe: p.fe, au: p.au, pe: p.pe, ru: p.ru, wep: p.wep, sh: p.sh, arm: p.arm, rng: p.rng, pick: p.pick, con: p.con }; }
  teamMsg(T) { return { t: 'team', team: T.t, up: T.up, chest: T.chest }; }
  info() { return { t: 'info', p: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, team: p.team, bot: p.bot, k: p.k, d: p.d, mk: p.mk, gd: Math.round(p.gd), orbs: p.orbs, wep: p.wep, sh: p.sh, arm: p.arm, rng: p.rng, pick: p.pick })) }; }
  full() {
    return { t: 'full', size: this.size, playtest: this.playtest, lid: this.teams.map((T) => (T.lid ? 1 : 0)), time: this.time, max: this.teams.map((T) => [T.gates[0].max, T.gates[1].max, T.throne.max, ...T.cannons.map((c) => c.max)]), props: this.props.map((o) => this.propMsg(o)), pickups: [...this.pickups, ...this.bags].map((o) => ({ id: o.id, c: o.c || 'bag', x: o.x, y: o.y, z: o.z })), sword: [this.sword.st, this.sword.x, this.sword.z], surge: this.gens.map((s) => (s.on ? 1 : 0)) };
  }
}
