// Free for all: four players, four castles round a crossroads, last throne standing. Everything not mentioned here is the two-clan game unchanged.
import { Game, DT, MON, clamp, r2, dist2, WAVE_EVERY } from './game.js';
import { FFA_TEST_UNITS, GENS_FFA, GHOST, ROLL, SIEGE_FFA, UNIT, UNITS } from '../shared/items.js';
import { depthOf, acrossOf, sectorOf, toWorld, useMap, ISLES, points } from '../shared/map.js';

const { WARRIOR, ARCHER, GIANT, HOUND, RAM, CATAPULT, IRON } = UNIT;
const TROOP_LIMIT = 40; // leave space for the next wave, guards and siege in the 255-unit snapshot
/** Every wave: three warriors and one archer for each rival castle. The first wave is the big one. */
export const FFA_WAVE = { warriors: 3, archers: 1, first: { warriors: 5, archers: 2 } };
/** The middle of the map, where the four columns meet: how close counts as there, and how far round it must be clear of enemies before they split up. */
/** Deep winter: from this minute the front gates lose a share of their strength every minute on their own, and the throne room gates after them. */
export const DEEP = { from: 35, share: 0.14 };
export const CENTRE = { r: 16, clear: 27 };

export class FreeForAll extends Game {
  get map() { return 'ffa'; }
  constructor(o) { super(1, o); this.placed = []; }
  nameOf(t) { for (const p of this.players.values()) if (p.team === t) return p.name; return ['Purple', 'Green', 'Orange', 'Yellow'][t]; }
  living(but = -1) { return this.teams.filter((T) => !T.out && T.t !== but); }
  muster(team, x, d) { return toWorld(team, x, d); }
  offField(x, z) { return Math.hypot(88 - Math.abs(x), 88 - Math.abs(z)) < 42; }
  // the isles lie nearer the castles here, so the guns reach less far: the bridge and the road before it, never an isle or the way there
  get cannonRange() { return 46; }
  get cannonSide() { return 46; }

  // four thrones have to fall instead of one, with every army split three ways: winter comes sooner and bites harder
  get winterAt() { return 20; }
  get frost() { const m = Math.max(0, this.time / 60 - this.winterAt); return 1 + 0.5 * m + 0.09 * m * m; }
  get slowPowder() { const m = Math.max(0, this.time / 60 - this.winterAt); return 1 + 0.2 * m + 0.035 * m * m; }

  step() {
    super.step(); if (this.over || this.tick % 30 || this.time < DEEP.from * 60) return;
    if (!this.deep) { this.deep = true; this.emit({ e: 'deep' }); }
    const late = this.time > (DEEP.from + 1 / DEEP.share) * 60;
    for (const T of this.living()) { const g = T.gates[0].hp > 0 ? T.gates[0] : late ? T.gates[1] : null; if (g && g.hp > 0 && (g.hp -= g.max * DEEP.share / 60) <= 0) this.structDown(g, null); }
  }

  // ------------------------------------------------------------ shop
  // Temporary free orders. Game.buy has already checked the match, player and distance to the merchant.
  buyForClan(p, item, to, pay, fail) {
    if (p.bot || !Object.hasOwn(FFA_TEST_UNITS, item)) return super.buyForClan(p, item, to, pay, fail);
    const order = FFA_TEST_UNITS[item];
    if (order.item) {
      // Use the original item so targeting, force limits, guard upgrades and the unseen hound work as usual.
      const error = super.buyForClan(p, order.item, to, () => true, fail);
      if (error) return error;
    } else {
      const dest = this.sendTo(p, to);
      if (dest < 0) return fail('Choose who to send it to.');
      const troops = this.units.filter((u) => u.team === p.team && u.type <= ARCHER);
      if (troops.length >= TROOP_LIMIT) return fail(`Wait until fewer than ${TROOP_LIMIT} troops are in the field.`);
      const u = this.addUnit(order.type, p.team, 0, 10, 0, dest);
      u.meet = true; u.wave = this.waveNo || 1;
      this.emit({ e: 'bought', id: p.id, item });
    }
    const m = order.item === 'pillar' ? 'An archer joined each gate tower.' : `Sent your ${order.name} to ${this.nameOf(to)}.`;
    this.emit({ e: 'toast', to: p.id, m });
    return null;
  }
  get siege() { return SIEGE_FFA; }
  get isleTimes() { return GENS_FFA; }
  /** Both isles of a kind surge together, so neither side of the map is favoured. */
  stepGens() { ISLES.forEach((I, i) => { const k = ISLES.findIndex((J) => J.kind === I.kind); if (k < i) this.gens[i].surgeAt = this.gens[k].surgeAt; }); super.stepGens(); }
  noUpgrade(item) { return item === 'mwave'; } // waves are the same for everyone
  sendTo(p, to) { return Number.isInteger(to) && to !== p.team && this.teams[to] && !this.teams[to].out ? to : -1; }
  summonMsg(p, it, to) { return { ...(it === SIEGE_FFA.hound ? { to: p.id } : {}), // nobody else is told about the hound
    dest: to, name: it.name, m: `${this.nameOf(p.team)} has sent a ${it.name} to ${this.nameOf(to)}!` }; }

  // ------------------------------------------------------------ minions
  wave() {
    const k = this.waveNo++ ? FFA_WAVE : FFA_WAVE.first;
    for (const T of this.living()) {
      if (this.units.filter((u) => u.team === T.t && u.type <= ARCHER).length > TROOP_LIMIT) continue;
      const foes = this.living(T.t), w = k.warriors * 3, n = w + k.archers * 3; if (!foes.length) return;
      for (let i = 0; i < n; i++) {
        const row = Math.floor(i / 6), col = i % 6, j = i < w ? i : i - w; // dealt out in turn, so every rival gets an equal share of each kind
        const u = this.addUnit(i < w ? WARRIOR : ARCHER, T.t, (col - 2.5) * 1.5, 10 + row * 1.7 + (i < w ? 0 : 1), 0, foes[(j + this.waveNo) % foes.length].t); u.meet = true; u.wave = this.waveNo;
      }
    }
    this.emit({ e: 'wave', n: this.waveNo });
  }
  /** Is there still an enemy to beat in the middle? Only those who marched in the same wave or before: the ones coming up behind are the next wave's fight. */
  contested(u) {
    if (this.heldAt !== this.tick) { this.heldAt = this.tick; this.held = this.teams.map(() => 1e9); for (const q of this.units) if (q.hp > 0 && q.wave && q.x * q.x + q.z * q.z < CENTRE.clear ** 2) this.held[q.team] = Math.min(this.held[q.team], q.wave); }
    return this.held.some((w, t) => t !== u.team && w <= u.wave);
  }
  redirect(u) { const L = this.living(u.team); if (L.length) u.dest = L[Math.floor(Math.random() * L.length)].t; }
  goal(u) {
    if (this.teams[u.dest].out) this.redirect(u);
    const s = UNITS[u.type], big = s.r > 1, small = clamp(u.lane * 0.22, -2.4, 2.4) * (big ? 0.2 : 1), t = sectorOf(u.x, u.z), d = depthOf(t, u.x, u.z), lx = acrossOf(t, u.x, u.z);
    if (d > -22.5 && Math.abs(lx) < 45) {
      // out of any castle that is not the one we are after, first our own
      if (t !== u.dest) return Math.abs(lx) > 3.2 && d > 6 ? toWorld(t, clamp(lx, -2.5, 2.5), Math.max(6, d - 6)) : toWorld(t, small, d - 8);
      const E = this.teams[t], stop = s.r + 0.4; u.meet = false;
      if (u.type === CATAPULT) return null;
      if (E.gates[0].hp > 0 && d < 4) return toWorld(t, small, 1.2 - stop);
      if (d < 6) return toWorld(t, small, 9);
      if (E.gates[1].hp > 0) return toWorld(t, small * 1.2, 48 - stop);
      if (u.type === GIANT || u.type === RAM) return null;
      if (d < 48) return toWorld(t, clamp(lx, -2.6, 2.6), Math.max(d + 4, 46));
      return toWorld(t, small, 67);
    }
    // everyone meets in the middle; whoever is left standing splits up, each to the castle it was given
    if (u.meet) { const r = Math.hypot(u.x, u.z); if (r < CENTRE.r && !this.contested(u)) u.meet = false; else return r < 3.5 ? null : toWorld(u.team, u.lane * 0.3 * Math.min(1, r / 20), -88 + Math.min(3, r * 0.5)); }
    // along the roads only: down this one to the crossroads, and there onto the one that leads to the castle we were given
    const de = depthOf(u.dest, u.x, u.z), le = Math.abs(acrossOf(u.dest, u.x, u.z));
    if (t !== u.dest && !(de > -94 && le < 5)) return toWorld(t, small * Math.min(1, (d + 88) / 12), Math.max(-88, d - 8));
    if (u.type === CATAPULT && de > -46 && le < 9) return null;
    return toWorld(u.dest, small, Math.max(-80, de + (le > 4 ? 4 : 8)));
  }
  structTarget(u) {
    if (u.meet || this.teams[u.dest].out || sectorOf(u.x, u.z) !== u.dest) return null;
    const E = this.teams[u.dest], d = depthOf(u.dest, u.x, u.z), ax = Math.abs(acrossOf(u.dest, u.x, u.z)), s = UNITS[u.type];
    if (u.type === CATAPULT) { const g = E.gates.find((g) => g.hp > 0); return d > -47 && ax < 10 && g ? g : null; }
    const inside = d > 5, reach = s.r + (u.type === ARCHER ? 9 : u.type === WARRIOR ? 2.6 : s.range);
    if (E.gates[0].hp > 0 && !inside) return ax < 8 && 1.6 - d < reach && d < 2 ? E.gates[0] : null;
    if (E.gates[1].hp > 0) return inside && ax < 8 && 48.3 - d < reach ? E.gates[1] : null;
    if (u.type === GIANT || u.type === RAM) return null;
    return E.throne.hp > 0 && d > 48 && 70 - d < (u.type === ARCHER ? 14 : 5 + s.r) ? E.throne : null;
  }
  // ------------------------------------------------------------ the Iron Giant and the unseen hound
  ghost(u) { return u.type === HOUND; }
  grown() { return 1 + GHOST.age * Math.max(0, this.time / 60 - 4); }
  addUnit(type, ...a) { const u = super.addUnit(type, ...a); if (type === HOUND) u.hp = u.max = GHOST.hp * this.grown(); return u; }
  hurt(v, dmg, src, o) { if (v.kind === 'u' && this.ghost(v) && src.kind !== 'u') return; super.hurt(v, dmg, src, o); }
  acquire(u) {
    if (u.type === IRON) return null; if (u.type !== HOUND) return super.acquire(u);
    const z = this.zone(u.x, u.z); let best = null, bd = GHOST.sight ** 2;
    for (const v of this.units) if (v.team !== u.team && v.hp > 0 && v.type <= ARCHER && this.zone(v.x, v.z) === z) { const d = dist2(u, v); if (d < bd) { bd = d; best = v; } }
    return best;
  }
  unitAttack(u, t, s) { super.unitAttack(u, t, s); if (u.type === HOUND) u.cd = GHOST.cd; }
  unitHit(u, t) {
    if (u.type === IRON) { if (u.hp > 0 && t.hp > 0) { this.hurt(t, UNITS[IRON].gate * u.sap, u); this.emit({ e: 'slam', ...this.ramSpot(u, t), y: 1, r: 3, k: 'giant' }); } return; }
    if (u.type === HOUND && (t.kind === 'gate' || t.kind === 'throne')) { if (u.hp > 0 && t.hp > 0) this.hurt(t, GHOST.gate * u.sap, u); return; }
    if (u.type !== HOUND || t.kind !== 'u') return super.unitHit(u, t);
    if (u.hp <= 0 || t.hp <= 0 || dist2(u, t) > 25) return; const bite = GHOST.bite * this.grown();
    for (const v of this.units) if (v !== t && v.team !== u.team && v.hp > 0 && v.type <= ARCHER && dist2(v, t) < GHOST.reach ** 2) this.hurt(v, bite * GHOST.cleave, u);
    this.hurt(t, bite, u);
  }
  /** The nearest bit of a gate (or throne) to stand before, keeping within w of its middle. */
  before(u, g, w) { return toWorld(g.team, clamp(acrossOf(g.team, u.x, u.z), -w, w), depthOf(g.team, g.x, g.z)); }
  atStruct(u, g, s) {
    const [x, z] = this.before(u, g, 3); u.face = Math.atan2(u.x - x, u.z - z);
    if (u.cd <= 0) this.unitAttack(u, g, s); else if (u.type === WARRIOR && Math.hypot(x - u.x, z - u.z) > 1.9) this.walk(u, x, z, s);
    this.settle(u, s); return true;
  }
  settle(u, s, k = s.r > 1 ? 4 : 10) { let a = u.face - u.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); u.yaw += a * Math.min(1, DT * k); u.y = this.unitY(u); }
  aimAt(u, t, tp) { return t.box ? this.before(u, t, 2.5) : [tp.x, tp.z]; }
  ramSpot(u, t) { const [x, z] = this.before(u, t, 2); return { x: r2(x), z: r2(z) }; }
  stepRoll(u, s) {
    const t = sectorOf(u.x, u.z), d = depthOf(t, u.x, u.z), lx = acrossOf(t, u.x, u.z), i = ROLL.doors.findIndex(([a, b]) => d > a && d < b), g = this.teams[t].gates[i], way = u.struct && u.struct.hp > 0 ? null : this.goal(u);
    const dir = way ? Math.sign(depthOf(t, way[0], way[1]) - d) : 0, want = !!(dir && g && (t === u.team || g.hp <= 0) && Math.abs(lx) < 9 && (ROLL.doors[i][dir < 0 ? 0 : 1] - d) * dir > 0);
    if (u.rollT > 0) { u.rollT -= DT; return true; }
    if (want !== !!u.roll) { u.roll = want ? 1 : 0; u.rollT = ROLL.fold; u.crushT = 0; u.st = 0; return true; }
    if (!u.roll) return false;
    this.walk(u, ...toWorld(t, Math.abs(lx) > 0.3 ? lx * 0.5 : 0, d + dir * 3), { ...s, speed: ROLL.speed }); this.settle(u, s, 6);
    u.crushT -= DT; if (u.crushT <= 0) { u.crushT = 0.3; this.splash(u, u.x, u.y, u.z, ROLL.r, ROLL.dmg, 'golem'); }
    return true;
  }

  // ------------------------------------------------------------ falling out of the war
  throneDown(v, n) {
    const T = this.teams[v.team], place = this.living().length; T.out = true; this.placed.unshift(T.t);
    this.emit({ e: 'down', k: 'throne', team: T.t, idx: 0, m: `${n}'s throne is destroyed! ${n} is out of the war.` });
    for (const q of [...T.gates, ...T.cannons, T.throne]) { q.hp = 0; q.alive = false; } T.guardRespawn = []; T.forge = { fe: 0, au: 0, pe: 0, ru: 0 };
    for (const o of this.props.filter((o) => o.team === T.t)) this.removeProp(o);
    for (const u of this.units) if (u.team === T.t && u.hp > 0) { u.hp = 0; u.dead = true; this.emit({ e: 'die', id: u.id }); }
    for (const p of this.players.values()) if (p.team === T.t) {
      if (p.pulling) { p.pulling = false; p.pull = 0; this.emit({ e: 'pull', id: p.id, on: 0 }); }
      if (p.alive) { const b = { fe: p.fe, au: p.au, pe: p.pe, ru: p.ru, x: p.body.x, y: p.body.y, z: p.body.z }; p.fe = p.au = p.pe = p.ru = 0; this.dropBag(b); }
      p.alive = false; p.hp = 0; p.respawn = -1; p.out = place; p.swing = null; p.blocking = false; p.dirty = p.info = true; this.emit({ e: 'out', id: p.id, team: T.t, place });
    }
    for (const u of this.units) if (u.dest === T.t) this.redirect(u);
    this.rebuildBoxes();
    const L = this.living(); if (L.length === 1) { this.placed.unshift(L[0].t); this.over = { winner: L[0].t, t: this.time }; this.emit({ e: 'over', winner: L[0].t, time: this.time, placed: this.placed }); }
  }
  stepP(p) { if (p.out) { if (p.queue.length) { p.lastSeq = p.queue.at(-1).q; p.queue.length = 0; } return; } super.stepP(p); }
  full() { return { ...super.full(), ffa: 1, out: this.teams.map((T) => (T.out ? 1 : 0)) }; }
  info() { const o = super.info(); for (const q of o.p) q.out = this.players.get(q.id).out || 0; return o; }
}
