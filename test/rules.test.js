// Checks the game rules against the real simulation. Run with: npm test
import assert from 'node:assert/strict';
import { FreeForAll } from '../server/ffa.js';
import { Scene } from 'three';
import { Crowd } from '../client/src/chars.js';
import { Game, DT } from '../server/game.js';
import { depthOf, toZ, toD, points, terrain, zoneOf, BACK, STAIRS, BARRIER_D } from '../shared/map.js';
import { MODES, modeId, teamCapacity, canStart } from '../shared/modes.js';
import { VERSUS_TEST_UNITS, UNIT, UNITS, PLAYER_HP, SIEGE, WEAPONS, PICKS, RANGED } from '../shared/items.js';
import { K } from '../shared/physics.js';
import { readUnit } from '../client/src/net.js';

let n = 0; const t = (name, f) => { f(); n++; console.log('  ok', name); };
const setup = (size = 1) => { const g = new Game(size); const a = g.addPlayer(1, 'A', 0), b = g.addPlayer(2, 'B', 1); a.lastQueued = b.lastQueued = 0; g.time = 1; g.nextWave = 1e9; g.gens.forEach((s) => (s.next = s.surgeAt = 1e9)); a.invuln = b.invuln = 0; return { g, a, b }; };
const run = (g, s, each) => { for (let i = 0; i < s * 30; i++) { each?.(); g.step(); } };
const put = (p, x, z, y = 0) => { Object.assign(p.body, { x, y, z, vx: 0, vy: 0, vz: 0 }); };
const hold = (g, p, k, extra = {}) => { p.lastQueued++; p.queue.push({ q: p.lastQueued, mx: 0, mz: 0, yaw: p.yaw, pitch: 0, k, s: p.slot, ...extra }); };
const face = (p, x, z) => (p.yaw = Math.atan2(-(x - p.body.x), -(z - p.body.z)));

t('teams of one to four start equal, with sword and shield', () => { for (const s of [1, 2, 3, 4]) { const g = new Game(s); for (let i = 0; i < s * 2; i++) g.addPlayer(i + 1, 'p', i % 2); assert.equal(g.players.size, s * 2); for (const p of g.players.values()) { assert.equal(p.wep, 0); assert.equal(p.sh, 0); } } });
t('opening wave is large, later waves smaller, every 30 s, 3 warriors per archer', () => { const g = new Game(2); g.addPlayer(1, 'a', 0); g.addPlayer(2, 'b', 1); g.time = 0; const c = () => [0, 1].map((k) => g.units.filter((u) => u.team === 0 && u.type === k).length); g.step(); const f = c(); assert.equal(f[0] / f[1], 3); let w = 0, add = []; const o = g.addUnit.bind(g); g.addUnit = (...a) => (a[1] === 0 && add.push(a[0]), o(...a)); g.wave(); assert.equal(add.filter((x) => !x).length / add.filter((x) => x === 1).length, 3); assert.ok(add.length < f[0] + f[1]); assert.ok(Math.abs(g.nextWave - 30) < 0.1); });
t('cannon shoots minions before players, then players past the bridge', () => {
  const { g, b } = setup(); put(b, 0, toZ(0, -8)); const u = g.addUnit(0, 1, 2, 0); u.x = 2; u.z = toZ(0, -14); u.hp = 1e6; let hp = b.hp; const lobs = []; const e = g.emit.bind(g); g.emit = (x) => { if (x.e === 'lob' && x.k === 'ball') lobs.push(x.b); e(x); };
  run(g, 2, () => { u.x = 2; u.z = toZ(0, -14); }); assert.ok(lobs.length && lobs.every((l) => Math.abs(l[2] - u.z) < 2), 'aimed at the minion'); u.hp = 0; u.dead = true; lobs.length = 0; b.hp = 1e5; run(g, 4); assert.ok(lobs.length && lobs.every((l) => Math.abs(l[2] - b.body.z) < 2), 'then the player'); });
t('cannon ignores players who have not crossed the bridge', () => { const { g, b } = setup(); put(b, 0, toZ(0, -26)); run(g, 5); assert.equal(Math.round(b.hp), PLAYER_HP); });
t('front cannons never fire behind the gate; second layer sleeps until the gate falls', () => { const { g, b } = setup(); put(b, 0, toZ(0, 25)); run(g, 5); assert.equal(Math.round(b.hp), PLAYER_HP); g.hurt(g.teams[0].gates[0], 1e6, b); b.hp = b.max; let who = new Set(); const e = g.emit.bind(g); g.emit = (x) => { if (x.e === 'lob' && x.k === 'ball') who.add(x.c[1]); e(x); }; b.max = b.hp = 1e5; run(g, 6); assert.ok(b.hp < 1e5 - 20); assert.ok([...who].every((i) => i >= 2) && who.size); });
t('cannons mend slowly and stay gone once destroyed', () => { const { g, b } = setup(); const c = g.teams[0].cannons[0]; g.hurt(c, 500, b, {}); const h = c.hp; run(g, 10); assert.ok(c.hp > h && c.hp < h + 80); g.hurt(c, 1e6, b, {}); run(g, 20); assert.equal(c.hp, 0); });
t('throne cannot be hurt until its gate is open; destroying it wins', () => { const { g, b } = setup(); const T = g.teams[0]; g.hurt(T.throne, 500, b); assert.equal(T.throne.hp, T.throne.max); g.hurt(T.gates[0], 1e6, b); g.hurt(T.gates[1], 1e6, b); g.hurt(T.throne, 1e6, b); assert.equal(g.over.winner, 1); });
t('health returns slowly', () => { const { g, a } = setup(); a.hp = 50; run(g, 10); assert.ok(a.hp > 55 && a.hp < 60); });
t('death: respawn in own throne room, 3 s invulnerable, pickaxe kept, other gear lost', () => { const { g, a, b } = setup(); Object.assign(a, { wep: 3, sh: 2, arm: 3, rng: 2, pick: 2 }); put(a, 0, 0); g.hurt(a, 1e6, b); assert.equal(a.alive, false); run(g, 5.2); assert.equal(a.alive, true); assert.equal(zoneOf(a.body.x, a.body.z), 3); assert.ok(a.invuln > 2.5); g.hurt(a, 50, b); assert.equal(a.hp, a.max); assert.deepEqual([a.wep, a.sh, a.arm, a.rng, a.pick], [0, 0, 0, 0, 2]); run(g, 3); g.hurt(a, 50, b); assert.ok(a.hp < a.max); });
t('minions have tunnel vision: 3 m warriors, 6 m archers, or when struck', () => {
  for (const [type, r] of [[0, 3], [1, 6]]) { const { g, b } = setup(); const u = g.addUnit(type, 0, 0, 0); u.x = 0; u.z = 0; const foe = g.addUnit(0, 1, 0, 0); foe.x = 12; foe.z = 0; put(b, 1.5, 0); assert.equal(g.acquire(u), foe, 'minion first'); u.tgt = null; g.hurt(u, 1, b); assert.equal(g.acquire(u), b, 'struck'); u.foe = null; g.units = [u]; put(b, r - 0.2, 0); assert.equal(g.acquire(u), b, 'inside radius'); put(b, r + 0.3, 0); assert.equal(g.acquire(u), null, 'outside radius'); } });
t('minions lock onto giants and trolls until they fall', () => { const { g } = setup(); const u = g.addUnit(0, 0, 0, 0); u.x = u.z = 0; const w = g.addUnit(0, 1, 0, 0); w.x = 3; w.z = 0; const T = g.addUnit(UNIT.TROLL, 1, 0, 0); T.x = 12; T.z = 0; assert.equal(g.acquire(u), T); u.tgt = T; T.x = 25; assert.equal(g.acquire(u), T); T.hp = 0; assert.equal(g.acquire(u), w); });
t('giant only strikes gates; troll has less health and splashes minions first', () => { const { g } = setup(); const G = g.addUnit(UNIT.GIANT, 0, 0, 0), T = g.addUnit(UNIT.TROLL, 0, 0, 0); assert.ok(T.max < G.max); const w = [0, 1].map((i) => { const v = g.addUnit(0, 1, 0, 0); v.x = i; v.z = -3; return v; }); G.x = T.x = 0; G.z = T.z = 0; assert.equal(g.acquire(G), null); T.tgt = g.acquire(T); assert.ok(w.includes(T.tgt)); T.yaw = 0; g.unitHit(T, w[0]); assert.ok(w.every((v) => v.hp < v.max)); G.z = toZ(1, -1); run(g, 10, () => (G.hp = G.max)); assert.ok(g.teams[1].gates[0].hp < g.teams[1].gates[0].max); });
t('pickaxe out-damages swords on gates, and beats the ballista per second on cannons', () => { const { g, a } = setup(); const E = g.teams[1]; a.pick = 1; a.slot = 3; put(a, 0, toZ(1, 0)); a.yaw = 0; const h = E.gates[0].hp; g.meleeHit(a); const p = h - E.gates[0].hp; a.slot = 1; const h2 = E.gates[0].hp; g.meleeHit(a); assert.ok(p > 5 * (h2 - E.gates[0].hp)); assert.ok(PICKS[1].cannon / 0.72 > RANGED[3].cannon / 2.6); });
t('merchant: needs nearness and money; runes buy siege; monsters alert everyone', () => { const { g, a } = setup(); assert.ok(g.buy(1, 'sword1')); const m = points[0].shop; put(a, m.x, m.z); assert.match(g.buy(1, 'sword1'), /Not enough iron/); a.fe = 100; assert.equal(g.buy(1, 'sword1'), null); assert.equal(a.wep, 1); assert.equal(a.fe, 55); a.ru = 60; g.ev.length = 0; assert.equal(g.buy(1, 'giant'), null); assert.ok(g.ev.some((e) => e.e === 'summon' && e.monster)); assert.match(g.buy(1, 'excalibur'), /Not for sale/); assert.equal(a.ru, 36); assert.equal(g.buy(1, 'golem'), null); assert.equal(a.ru, 0); assert.ok(g.units.some((u) => u.type === UNIT.GOLEM)); });
t('gate-tower archers appear on both pillars', () => { const { g, a } = setup(); put(a, points[0].shop.x, points[0].shop.z); a.pe = 20; g.buy(1, 'pillar'); g.buy(1, 'pillar'); const G = g.units.filter((u) => u.type === UNIT.GUARD); assert.equal(G.length, 4); assert.deepEqual([...new Set(G.map((u) => Math.sign(u.x)))].sort(), [-1, 1]); });
t('isles: a pearl every 30 s from the start, a rune every 45 s from 10:00, random surges announced only as they begin', () => { const gaps = new Set(); for (let r = 0; r < 4; r++) { const g = new Game(1); g.addPlayer(1, 'a', 0); g.nextWave = 1e9; const n = { pe: [], ru: [] }, su = [[], []]; const e = g.emit.bind(g); g.emit = (x) => { if (x.e === 'pk+' && x.c !== 'bag') n[x.c].push(g.time); if (x.e === 'surge' && x.on) su[x.i].push(g.time); e(x); }; while (g.time < 1500) { g.step(); g.ev.length = 0; } assert.ok(!n.ru.some((t) => t < 599.9) && n.ru[0] < 600.1 && !su[1].some((t) => t < 660)); assert.ok(su[0].length >= 3 && su[1].length >= 2, su.join('|')); for (const [c, i, from, ev] of [['pe', 0, 0, 30], ['ru', 1, 600, 45]]) { const extra = su[i].filter((t) => t < 1480).length * 10; assert.ok(Math.abs(n[c].length - extra - (1500 - from) / ev) <= 11, `${c} ${n[c].length} ${extra}`); for (let t = from; t < 1500; t += ev) assert.ok(n[c].some((q) => Math.abs(q - t) < 0.1), `${c} at ${t}`); } su[0].forEach((t) => gaps.add(Math.round(t))); } assert.ok(gaps.size > 8); });
t('the glen troll charges rival players within 17 m, even past minions, and its blows stun for a second', () => {
  const { g, a, b } = setup(); const T = g.addUnit(UNIT.TROLL, 0, 0, 0); T.x = 0; T.z = 0; const w = g.addUnit(0, 1, 0, 0); w.x = 0; w.z = -4; put(b, 0, -12); T.y = w.y = b.body.y; put(a, 0, 0);
  assert.equal(UNITS[UNIT.TROLL].hp, 3500); assert.equal(UNITS[UNIT.TROLL].dmg, 128);
  assert.equal(g.acquire(T), b, 'the player within reach'); put(b, 0, -20); assert.equal(g.acquire(T), w, 'minions once the player is out of reach');
  put(b, 0, -2.6); b.body.y = T.y; w.z = -2.2; w.hp = w.max = 1000; T.yaw = 0; g.unitHit(T, w); assert.ok(b.hp < b.max && w.hp < w.max); assert.ok(b.body.stun >= 0.99, 'player stunned'); assert.ok(w.stun >= 0.99, 'minion stunned'); b.hp = b.max; put(b, 0, 4); b.body.y = T.y; g.unitHit(T, w); assert.ok(b.hp < b.max, 'its slam reaches a player behind it');
  w.cd = 0; let acted = false; run(g, 0.9, () => { T.cd = 9; T.wind = null; T.hp = T.max; b.hp = b.max; acted ||= w.moving || !!w.wind; }); assert.ok(!acted, 'a stunned minion neither walks nor strikes'); run(g, 0.3, () => { T.cd = 9; T.wind = null; T.hp = T.max; }); assert.ok(!(w.stun > 0), 'the stun wears off after a second ' + w.stun + ' ' + w.hp + ' ' + g.units.includes(w));
});
t('pearls and runes are carried: a killer takes them, a mob makes you drop them for anyone, the chest keeps them', () => { for (const how of ['p', 'troll', 'minion', 'cannon']) { const { g, a, b } = setup(); a.pe = 6; a.ru = 4; g.teams[0].chest.pe = 3; put(a, 0, 0); put(b, 20, 0); const src = how === 'p' ? b : how === 'cannon' ? g.teams[1].cannons[0] : g.addUnit(how === 'troll' ? UNIT.TROLL : 0, 1, 0, 0); g.hurt(a, 1e6, src); g.units = []; assert.deepEqual([a.pe, a.ru, g.teams[0].chest.pe], [0, 0, 3]); if (how !== 'p') { assert.deepEqual([b.pe, b.ru], [0, 0]); assert.deepEqual([g.bags[0].pe, g.bags[0].ru], [6, 4]); put(b, 0.4, 0); g.step(); } assert.deepEqual([b.pe, b.ru], [6, 4], how); assert.equal(g.bags.length, 0); } });
t('you can stand behind a front cannon and break it without being shot by it', () => { for (const tm of [0, 1]) for (const i of [0, 1]) { const g = new Game(1), a = g.addPlayer(1, 'A', 1 - tm); a.lastQueued = 0; g.nextWave = 1e9; g.time = 1; a.pick = 4; a.slot = 3; a.invuln = 0; const c = g.teams[tm].cannons[i]; g.teams[tm].cannons.forEach((k) => k !== c && (k.hp = 0)); put(a, c.x, toZ(tm, toD(tm, c.z) + 2.25), 12.6); face(a, c.x, c.z); let hits = 0; const yaw = a.yaw; run(g, 45, () => { a.yaw = yaw; hold(g, a, K.ATTACK, { yaw, s: 3 }); hits = c.max - c.hp; }); assert.equal(a.hp, PLAYER_HP, 'shot at'); assert.ok(a.body.y > 12, 'fell to ' + a.body.y); assert.ok(c.hp <= 0, `cannon ${tm}/${i} left ${c.hp}`); } });
t('the merchant spends what you carry first, then the clan chest, and never the enemy chest', () => { const g = new Game(2); for (let i = 1; i < 5; i++) g.addPlayer(i, 'p' + i, i > 2 ? 1 : 0); g.time = 1; const [a, m, e] = [1, 2, 3].map((i) => g.players.get(i)), T = g.teams[0], s = points[0].shop; for (const q of [a, m]) put(q, s.x, s.z); put(e, points[1].shop.x, points[1].shop.z); T.chest.fe = 100; T.chest.ru = 24; T.chest.pe = 3; a.fe = 20; assert.equal(g.buy(1, 'sword1'), null); assert.deepEqual([a.fe, T.chest.fe, a.wep], [0, 75, 1]); assert.equal(g.buy(2, 'giant'), null); assert.equal(T.chest.ru, 0); assert.equal(g.buy(1, 'hearth'), null); assert.equal(T.chest.pe, 0); assert.match(g.buy(1, 'armor2'), /Not enough iron/); assert.equal(T.chest.fe, 75); assert.match(g.buy(3, 'sword1'), /Not enough/); a.fe = 500; assert.equal(g.buy(1, 'armor2'), null); assert.equal(T.chest.fe, 75); });
t('cannons turn on whoever hurts their players, and stay on a player until they die or leave range', () => { const mk = () => { const g = new Game(2); for (let i = 1; i < 5; i++) g.addPlayer(i, 'p' + i, i > 2 ? 1 : 0); g.time = 1; g.nextWave = 1e9; g.gens.forEach((s) => (s.next = s.surgeAt = 1e9)); g.stepUnit = () => {}; for (const p of g.players.values()) { p.invuln = 0; p.max = p.hp = 1e6; } const [me, mate, foe, foe2] = [1, 2, 3, 4].map((i) => g.players.get(i)); put(me, 0, toZ(0, 20)); put(mate, 0, toZ(0, 22)); put(foe, 3, toZ(0, -12)); put(foe2, 0, toZ(1, 30)); const last = {}; const e = g.emit.bind(g); g.emit = (x) => { if (x.e === 'lob' && x.k === 'ball') last[x.c[1]] = x.v; e(x); }; const minion = (d) => { const u = g.addUnit(0, 1, 0, 0); u.x = -3; u.z = toZ(0, d); u.hp = u.max = 1e6; return u; }; const at = () => { last[0] = last[1] = null; run(g, 3.2); return [0, 1].map((i) => (last[i] ? (last[i][0] ? last[i][1] : 'm') : '-')); }; return { g, me, mate, foe, foe2, minion, at }; };
  { const { g, mate, foe, foe2, minion, at } = mk(); minion(-12); assert.deepEqual(at(), ['m', 'm']); g.hurt(mate, 5, foe); assert.deepEqual(at(), [foe.id, foe.id], 'swaps to the attacker'); assert.deepEqual(at(), [foe.id, foe.id], 'and stays'); put(foe, 0, toZ(0, -40)); assert.deepEqual(at(), ['m', 'm'], 'until they leave range'); g.hurt(mate, 5, foe); assert.deepEqual(at(), ['m', 'm'], 'attacker out of range'); put(foe, 3, toZ(0, -12)); assert.deepEqual(at(), ['m', 'm'], 'walking back in is not an attack'); put(foe2, -3, toZ(0, -12)); g.hurt(mate, 5, foe); assert.deepEqual(at(), [foe.id, foe.id]); g.hurt(g.players.get(1), 5, foe2, { k: 'arrow' }); assert.deepEqual(at(), [foe2.id, foe2.id], 'latest attacker'); foe2.hp = 1; g.hurt(foe2, 10, mate); foe2.respawn = 1e9; assert.deepEqual(at(), ['m', 'm'], 'until they die'); }
  { const { foe, minion, at } = mk(); assert.deepEqual(at(), [foe.id, foe.id]); minion(-10); minion(-14); assert.deepEqual(at(), [foe.id, foe.id], 'minions do not draw it off a player'); } });
t('no cannon ever turns to the half-circle behind it, even on someone breaking it', () => { for (const tm of [0, 1]) for (const i of [0, 1, 2, 3]) { const g = new Game(1); const a = g.addPlayer(1, 'A', 1 - tm); g.nextWave = 1e9; g.time = 1; g.teams[tm].gates[0].hp = 0; const c = g.teams[tm].cannons[i]; g.teams[tm].cannons.forEach((k) => k !== c && (k.hp = 0)); const dc = toD(tm, c.z), ahead = (tm ? Math.PI : 0) + g.cannonLean(g.teams[tm], c); let shots = 0; const e = g.emit.bind(g); g.emit = (x) => { if (x.e === 'lob' && x.k === 'ball') { shots++; assert.ok(Math.cos(x.c[2] - ahead) > 0, 'yaw ' + x.c[2]); } e(x); }; for (const dd of [0.2, 1.4, 3]) for (const dx of [-2, 0, 2]) { c.cd = 0; a.hp = 150; a.alive = true; a.invuln = 0; put(a, c.x + dx * Math.cos(ahead) + dd * Math.sin(ahead), c.z - dx * Math.sin(ahead) + dd * Math.cos(ahead), c.y); g.stepCannons(); } assert.equal(shots, 0, `cannon ${tm}/${i}`); for (const x of [-25, 0, 25]) { c.cd = 0; a.alive = true; a.invuln = 0; put(a, x, toZ(tm, i > 1 ? 30 : -8), 0); g.stepCannons(); } assert.equal(shots, 3); } });
t('forge upgrades: iron, then gold, then pearls, then more pearls and slow runes; minion upgrades cost pearls', () => { const rate = [0, 1, 2, 3, 4].map((l) => { const { g } = setup(); g.teams[0].up.forge = l; const F = g.teams[0].forge, s = { fe: 0, au: 0, pe: 0, ru: 0 }; for (let i = 0; i < 120; i++) { for (const c in s) F[c] = 0; run(g, 1); for (const c in s) s[c] += F[c]; } return s; }), near = (a, b) => assert.ok(Math.abs(a - b) < 0.05 * Math.max(1, b), `${a} vs ${b}`); near(rate[1].fe, rate[0].fe * 1.8); near(rate[1].au, rate[0].au); near(rate[2].fe, rate[1].fe); near(rate[2].au, rate[0].au * 2); assert.equal(rate[2].pe, 0); near(rate[3].pe, 3); assert.equal(rate[3].ru, 0); near(rate[4].pe, 6); near(rate[4].ru, 2); const { g, a } = setup(); put(a, points[0].shop.x, points[0].shop.z); a.au = 999; for (const k of ['mdmg', 'mhp', 'mwave']) assert.match(g.buy(1, k), /Pearls/); a.pe = 200; for (const k of ['mdmg', 'mhp', 'mwave']) assert.equal(g.buy(1, k), null); assert.equal(a.au, 999); for (let l = 0; l < 4; l++) assert.equal(g.buy(1, 'forge'), null); assert.match(g.buy(1, 'forge'), /Fully/); g.teams[0].forge.pe = 3; g.teams[0].forge.ru = 1; const pe = a.pe; put(a, points[0].forge.x, points[0].forge.z); g.step(); assert.equal(a.pe, pe + 3); assert.equal(a.ru, 1); });
t('top gear for gold: the warhammer beats the claymore, heavy armor beats plate, Excalibur still beats both', () => { const { g, a, b } = setup(), by = (L, id) => L.findIndex((x) => x && x.id === id), W = by(WEAPONS, 'warhammer'), dps = (w) => w.dmg / w.cd; put(a, points[0].shop.x, points[0].shop.z); a.au = 149; assert.equal(g.buy(1, 'warhammer'), null); assert.match(g.buy(1, 'armor4'), /Not enough gold/); a.au = 80; assert.equal(g.buy(1, 'armor4'), null); assert.deepEqual([a.wep, a.arm, a.au], [W, 4, 0]); a.fe = 999; assert.match(g.buy(1, 'armor3'), /better/); assert.ok(dps(WEAPONS[W]) > dps(WEAPONS[3]) && dps(WEAPONS[W]) < dps(WEAPONS[4])); const took = (arm) => { a.arm = arm; a.hp = a.max; g.hurt(a, 50, b); return a.max - a.hp; }; assert.ok(took(4) < took(3)); put(a, 0, 0); put(b, 0, -3); a.yaw = 0; b.hp = b.max; g.meleeHit(a); assert.ok(b.max - b.hp > 80); assert.equal(g.ctxFor(a).leap, false); });
t('the golem: the toughest (over 3x anything but the 10000 HP Fomorian giant) and slowest, crushing blows that splash, and it kills everyone in reach before it walks on', () => { const G = UNITS[UNIT.GOLEM]; for (const [i, u] of UNITS.entries()) if (i !== UNIT.GOLEM && u.speed) { assert.ok(G.hp > u.hp * (i === UNIT.GIANT ? 1 : 3) && G.speed < u.speed && G.cd > u.cd && G.dmg > u.dmg && G.h > u.h); } const { g, a, b } = setup(); const u = g.addUnit(UNIT.GOLEM, 0, 0, 0); u.x = 0; u.z = 20; u.cd = 0; put(b, 0, 16.5); const foes = [-3, 0, 3].map((x) => { const v = g.addUnit(0, 1, 0, 0); v.x = x; v.z = 16; v.hp = v.max = 5000; return v; }); let slams = []; const e = g.emit.bind(g); g.emit = (x) => { if (x.e === 'slam' && x.k === 'golem') slams.push(g.time); e(x); }; const hp = foes.map((v) => v.hp); run(g, 2.4, () => { foes.forEach((v, i) => { v.x = [-3, 0, 3][i]; v.z = 16; v.cd = 9; }); }); assert.equal(slams.length, 1); assert.ok(foes.every((v, i) => hp[i] - v.hp > 80), foes.map((v, i) => hp[i] - v.hp).join()); assert.equal(b.alive, false); const z = u.z; run(g, 7, () => { foes.forEach((v, i) => { v.x = [-3, 0, 3][i]; v.z = 16; v.cd = 9; }); }); assert.ok(Math.abs(z - u.z) < 0.1, 'stood its ground'); assert.ok(slams.length >= 3, 'kept striking'); foes.forEach((v) => (v.hp = 0)); run(g, 6); assert.ok(z - u.z > 4, 'then walked on'); g.units = [u]; u.z = toZ(1, -6); u.cd = 0; const E = g.teams[1].gates[0], was = E.hp; run(g, 6, () => { u.hp = u.max; }); assert.ok(was - E.hp >= 1100, 'gate ' + (was - E.hp)); });
t('the golem turns on enemies beside and behind it, and a player it kills is told what did it', () => { for (const a of [0, 1.6, 3.1, 4.7]) { const { g, b } = setup(); const u = g.addUnit(UNIT.GOLEM, 0, 0, 0); g.units = [u]; u.x = 0; u.z = 30; u.yaw = 0; u.cd = 0; const ev = []; const e = g.emit.bind(g); g.emit = (x) => { ev.push(x); e(x); }; run(g, 2.5, () => { if (b.alive) put(b, -Math.sin(a) * 5, 30 - Math.cos(a) * 5); }); assert.equal(b.alive, false, 'from ' + a); assert.equal(ev.find((x) => x.e === 'pdie').by, 'a golem'); } });
t('the golem rolls: only through open doors, flattening whoever is in the way, and stands up on the far side', () => { const { g, b } = setup(); const u = g.addUnit(UNIT.GOLEM, 0, 0, 0); g.units = [u]; u.x = 0; u.z = toZ(1, -8); u.cd = 1e9; g.players.forEach((p) => { p.alive = false; p.respawn = 1e9; }); const E = g.teams[1].gates; run(g, 12, () => { u.hp = u.max; u.cd = 1e9; assert.ok(!u.roll, 'a shut gate stops it'); }); assert.ok(toD(1, u.z) < 0); E[0].hp = 0; E[1].hp = 9e9; let seen = [], foe = g.addUnit(0, 1, 0, 0); foe.x = 0; foe.z = toZ(1, 3); foe.hp = foe.max = 5000; run(g, 40, () => { u.hp = u.max; u.cd = 1e9; foe.cd = 9; if (foe.hp === 5000) { foe.x = 0; foe.z = u.roll && u.rollT <= 0 ? toZ(1, 3) : toZ(1, 30); } const d = toD(1, u.z); if (u.roll && u.rollT <= 0) seen.push(d); if (d > 8 && foe.hp < 5000) foe.hp = Math.min(foe.hp, 0); if (d > 0.5 && d < 5) assert.ok(u.roll, 'never upright in the arch'); if (d > 13 && d < 38) assert.ok(!u.roll); assert.ok(!(u.roll && u.st)); }); assert.ok(foe.hp <= 0, 'crushed'); assert.ok(seen.length && Math.min(...seen) < -1 && Math.max(...seen) > 8); const d1 = toD(1, u.z); assert.ok(d1 > 38 && d1 < 48, 'waits at the second door ' + d1); E[1].hp = 0; seen = []; run(g, 14, () => { u.hp = u.max; u.cd = 1e9; const d = toD(1, u.z); if (d > 46.5 && d < 50.5) assert.ok(u.roll); if (u.roll) seen.push(d); }); assert.ok(seen.length && !u.roll && toD(1, u.z) > 55, 'stands in the throne room ' + toD(1, u.z)); });
t('Versus: the Iron Giant costs 500 iron, ignores troops and hammers both gates and then the throne', () => {
  const { g, a } = setup(); put(a, points[0].shop.x, points[0].shop.z); a.fe = 499; assert.match(g.buy(1, 'irongiant'), /Not enough iron/);
  a.fe = 500; assert.equal(g.buy(1, 'irongiant'), null); assert.equal(a.fe, 0); const u = g.units.find((v) => v.type === UNIT.IRON); assert.ok(u); assert.equal(u.dest, 1);
  const w = g.addUnit(0, 1, 0, 0); w.x = u.x; w.z = u.z - 2; assert.equal(g.acquire(u), null); w.hp = 0;
  g.players.forEach((p) => { p.alive = false; p.respawn = 1e9; }); for (const T of g.teams) for (const c of T.cannons) c.hp = 0;
  run(g, 400, () => { u.hp = u.max; }); assert.deepEqual(g.teams[1].gates.map((x) => x.hp), [0, 0]); assert.equal(g.over?.winner, 0, `at d ${toD(1, u.z)}`);
});
t('a golem walks all the way to the throne and brings it down', () => { const { g } = setup(); const u = g.addUnit(UNIT.GOLEM, 0, 0, 20); g.players.forEach((p) => { p.alive = false; p.respawn = 1e9; }); run(g, 420, () => { u.hp = u.max; }); assert.equal(g.over?.winner, 0, `at d ${toD(1, u.z)}`); });
t('Excalibur: warned at 29:30, rises at 30:00 on one of two spots, ten unhurt seconds to pull, any hit resets it', () => { const seen = new Set(); for (let r = 0; r < 14; r++) { const { g, a, b } = setup(); const log = []; const e = g.emit.bind(g); g.emit = (x) => { if (x.e === 'sword') log.push([x.st, Math.round(g.time)]); e(x); }; g.time = 1769; g.winter = true; run(g, 2); assert.deepEqual(log, [[1, 1770]]); g.time = 1799; run(g, 2); assert.deepEqual(log[1], [2, 1800]); const x = g.sword.x; seen.add(x); if (r > 1) continue; const use = (p, s, each) => run(g, s, () => { p.yaw = 0; hold(g, p, K.USE); each?.(); }); put(a, x - 1.6, 0); use(a, 9); assert.equal(a.wep, 0); g.hurt(a, 1, b); use(a, 9); assert.equal(a.wep, 0, 'a hit starts it over'); run(g, 0.2, () => hold(g, a, 0)); use(a, 9.5); assert.equal(a.wep, 0, 'letting go starts it over'); use(a, 1); assert.equal(a.wep, 4); assert.equal(g.sword.st, 3); put(b, x + 1.6, 0); use(b, 11); assert.equal(b.wep, 0, 'only one sword'); } assert.equal(seen.size, 2); });
t('forge pays iron faster than gold, and enemies can raid it', () => { const { g, b } = setup(); run(g, 20); const F = g.teams[0].forge; assert.ok(F.fe > F.au * 5); put(b, points[0].forge.x, points[0].forge.z); g.step(); assert.ok(b.fe > 20); });
t('block, parry and friendly fire', () => { const { g, a, b } = setup(); put(a, 0, 0); put(b, 0, -2); a.yaw = 0; b.yaw = Math.PI; b.blocking = true; b.blockT = 0; g.hurt(b, 40, a, { melee: 1 }); assert.ok(b.hp > PLAYER_HP - 25 && b.hp < PLAYER_HP); b.blockT = g.time; const h = b.hp; g.hurt(b, 40, a, { melee: 1 }); assert.equal(b.hp, h); assert.ok(a.body.stun > 0); });
t('players of both clans can climb a ladder; minions never do', () => { const { g, a, b } = setup(); a.con.ladder = 1; put(a, 18, toZ(1, -2)); g.placeLadder(a); assert.equal(g.ladders.length, 1); for (const c of g.teams[1].cannons) c.hp = 0; for (const q of [a, b]) { put(q, 18, toZ(1, -2.2)); const yaw = 0; let top = 0; run(g, 9, () => { q.yaw = yaw; hold(g, q, 0, { mz: 1, yaw }); top = Math.max(top, q.body.y); }); assert.ok(top > 8.5, `${q.name} reached ${top}`); } put(a, 0, 60); put(b, 0, 70); for (let i = 0; i < 8; i++) { const u = g.addUnit(i % 2, i > 5 ? 1 : 0, 0, 0); u.x = i > 5 ? 18 : 15 + i; u.z = toZ(1, -4); } let high = 0; const G = g.teams[1].gates[0]; run(g, 25, () => { G.hp = G.max; for (const u of g.units) high = Math.max(high, u.y); }); assert.ok(high < 2, 'minion at ' + high); });
t('barricade stops arrows', () => { const { g, a, b } = setup(); a.con.wall = 1; put(a, 0, 5); a.yaw = 0; g.placeWall(a); put(b, 0, -8); b.rng = 1; g.shoot(b, { yaw: Math.PI, pitch: 0.02 }, 'arrow', 46, 1.5); run(g, 1.5); assert.equal(Math.round(a.hp), PLAYER_HP); });
t('Excalibur leaps far and slams', () => { const { g, a, b } = setup(); a.wep = 4; put(a, 0, 20, terrain(0, 20)); a.yaw = 0; const z = a.body.z; run(g, 1.4, () => hold(g, a, K.BLOCK)); assert.ok(z - a.body.z > 14, 'leapt ' + (z - a.body.z)); });
t('a cannon takes at least 30 pickaxe hits, even with the best pickaxe in deep winter', () => { for (const [tier, at] of [[1, 1], [2, 1], [3, 1], [4, 1], [4, 2400]]) for (const idx of [0, 2]) { const { g, a } = setup(); g.time = at; a.pick = tier; a.slot = 3; g.teams[0].up.damage = 3; const c = g.teams[1].cannons[idx]; put(a, c.x * 0.94, c.z - 1.6, c.y - 1); face(a, c.x, c.z); let hits = 0; while (c.hp > 0 && hits < 200) { g.meleeHit(a); hits++; } assert.ok(hits >= 30 && hits <= 60, `tier ${tier}: ${hits}`); } });
t('a cannon under attack warns its own clan at once, even while the gate is being hit', () => { const { g, a } = setup(); const E = g.teams[1]; g.hurt(E.gates[0], 1, a); g.ev.length = 0; g.hurt(E.cannons[1], 50, a, { pick: 1 }); const al = g.ev.filter((e) => e.e === 'alert'); assert.equal(al.length, 1); assert.equal(al[0].team, 1); assert.equal(al[0].c, 1); assert.match(al[0].m, /front right cannon/); g.hurt(E.cannons[0], 50, a, { pick: 1 }); assert.match(g.ev.filter((e) => e.e === 'alert')[1].m, /front left cannon/); });
t('front cannon shots hurt one target only; back cannon shots burst', () => { const { g } = setup(); const w = []; for (let i = 0; i < 6; i++) { const u = g.addUnit(0, 1, 0, 0); u.max = u.hp = 1000; w.push(u); } g.teams[0].cannons[1].hp = 0; const pin = () => w.forEach((u, i) => { u.x = (i % 3) * 0.5; u.z = toZ(0, -15 + (i > 2 ? 0.5 : 0)); }); pin(); let shots = 0; const e = g.emit.bind(g); g.emit = (x) => { if (x.e === 'lob' && x.k === 'ball') shots++; e(x); }; run(g, 2.4, pin); run(g, 0); const hurt = w.filter((u) => u.hp < 1000).length; assert.ok(shots >= 1 && hurt === 1, `shots ${shots} hurt ${hurt}`); });
t('front cannons cover everything outside the walls up to the gate', () => { const { g } = setup(); for (const T of g.teams) { const can = (x, d, y = 0) => T.cannons.slice(0, 2).some((c) => g.cannonReach(T, c, x, y, toZ(T.t, d), true)); for (const [x, d] of [[0, -15], [0, -3], [0, 1], [20, -1], [-20, -1], [30, -9], [0, 0.6], [3.5, 1], [-3.5, 1], [-28, -4]]) assert.ok(can(x, d), `should reach ${x},${d}`); assert.ok(can(18, -0.6, 8), 'climber on a ladder'); for (const [x, d, y] of [[0, 4], [0, 20], [20, 10], [0, -26], [20, 2.5, 10], [33, 20], [-33, 20], [38, 30]]) assert.ok(!can(x, d, y), `must not reach ${x},${d}`); } });
t('castle plan: square yard, cannon on all four corners, throne room behind the back wall, a stair halfway along each side wall', () => { for (const tm of [0, 1]) { const s = tm ? -1 : 1, L = points[tm].cannons.map((c) => [Math.sign(c.x * s), toD(tm, c.z) > 20 ? 1 : 0].join()); assert.deepEqual(L, ['-1,0', '1,0', '-1,1', '1,1']); assert.ok(toD(tm, points[tm].throne.z) > BACK[1]); assert.equal(zoneOf(0, toZ(tm, 30)), 1 + tm); assert.equal(zoneOf(0, toZ(tm, 60)), 3 + tm); assert.equal(zoneOf(22, toZ(tm, 60)), 0); } assert.deepEqual(STAIRS.map((q) => [Math.sign(q[0]), q[1]]), [[-1, (5 + BACK[0]) / 2], [1, (5 + BACK[0]) / 2]]); });
t('nobody can get behind a castle: all four flanks, and jumping off the walls', () => {
  const walk = (p, g, yaw, s, k = K.SPRINT) => run(g, s, () => { p.yaw = yaw; hold(g, p, k, { mz: 1, yaw }); });
  for (const tm of [0, 1]) for (const sx of [-1, 1]) for (const x of [41.5, 46, 52, 56]) { const { g, b } = setup(); put(b, sx * x, toZ(tm, -24), terrain(sx * x, toZ(tm, -24))); walk(b, g, tm ? 0 : Math.PI, 9, K.SPRINT | K.JUMP); assert.ok(toD(tm, b.body.z) <= BARRIER_D + 0.01, `flank ${tm} ${sx * x}: d ${toD(tm, b.body.z)}`); }
  for (const tm of [0, 1]) for (const [x, d, dx, dd] of [[30.6, 20, 1, 0], [-30.6, 20, -1, 0], [24, 47, 0, 1], [-24, 47, 0, 1], [36, 53, 1, 1], [-36, 0, -1, 1], [14, 60, 1, 0], [0, 73, 0, 1]]) for (const leap of [0, 1]) { const s = tm ? -1 : 1, { g, a } = setup(); if (leap) a.wep = 4; put(a, x * s, toZ(tm, d), 13); const yaw = Math.atan2(-dx * s, -dd * s); run(g, 6, () => { a.yaw = yaw; hold(g, a, leap ? K.BLOCK : K.JUMP | K.SPRINT, { mz: 1, yaw, pitch: 0.3 }); }); const D = toD(tm, a.body.z), ax = Math.abs(a.body.x); assert.ok(a.body.y > 9 || D <= BARRIER_D + 0.01 || (ax < 27 && D < 45), `off wall ${tm} ${x},${d} leap ${leap}: ${ax.toFixed(1)},${D.toFixed(1)} y ${a.body.y.toFixed(1)}`); }
});
t('ladders go on the front wall only', () => { const { g, a } = setup(); a.con.ladder = 2; put(a, 33, toZ(1, 20)); g.placeLadder(a); assert.equal(g.ladders.length, 0); put(a, -20, toZ(1, -2)); g.placeLadder(a); assert.equal(g.ladders.length, 1); });
t('the clan chest stands beside the merchant, in reach of the stall, with clear ground in front', () => { for (const tm of [0, 1]) { const c = points[tm].chest, s = points[tm].shop; assert.ok(Math.hypot(c.x - s.x, c.z - s.z) < 6.4); const g = new Game(1), a = g.addPlayer(1, 'A', tm); a.lastQueued = 0; g.time = 1; g.nextWave = 1e9; a.invuln = 0; put(a, 0, toZ(tm, 30.9)); const yaw = Math.atan2(-(c.x - a.body.x), -(c.z - a.body.z)); run(g, 4, () => { const d = Math.hypot(a.body.x - c.x, a.body.z - c.z); a.yaw = yaw; hold(g, a, 0, { mz: d > 0.6 ? 1 : 0, yaw }); }); assert.ok(g.nearChest(a) && Math.hypot(a.body.x - c.x, a.body.z - c.z) < 1, 'walked to ' + [a.body.x, a.body.z]); } });
t('clan chest: stores all four currencies, shared, survives death, own clan only', () => {
  const g = new Game(2); for (let i = 1; i < 5; i++) g.addPlayer(i, 'p' + i, i > 2 ? 1 : 0).lastQueued = 0; g.time = 1; g.nextWave = 1e9; const [a, m, e] = [1, 2, 3].map((i) => g.players.get(i)), T = g.teams[0], c = points[0].chest; for (const p of g.players.values()) p.invuln = 0;
  a.fe = 100; a.au = 20; a.pe = 9; a.ru = 7; assert.equal(g.moveChest(1, 'fe', 50), false, 'too far away'); put(a, c.x, c.z); put(m, c.x, c.z); put(e, c.x, c.z);
  g.moveChest(1, 'fe', 60); g.moveChest(1, 'au', 1e6); g.moveChest(1, 'pe', 4); g.moveChest(1, 'ru', 7); assert.deepEqual(T.chest, { fe: 60, au: 20, pe: 4, ru: 7 }); assert.deepEqual([a.fe, a.au, a.pe, a.ru], [40, 0, 5, 0]);
  g.hurt(a, 1e6, e); assert.equal(a.fe, 0); assert.equal(e.fe, 50); assert.equal(T.chest.fe, 60); assert.equal(g.moveChest(1, 'fe', -5), false, 'dead'); const f = m.fe; g.moveChest(2, 'fe', -1e6); assert.equal(m.fe, f + 60); assert.equal(T.chest.fe, 0);
  for (const bad of [NaN, Infinity, 0, '9', -5, 0.4]) g.moveChest(2, 'fe', bad); g.moveChest(2, 'hp', 5); assert.equal(m.fe + T.chest.fe, f + 60); const before = e.au; g.moveChest(3, 'au', -20); assert.equal(e.au, before); assert.equal(T.chest.au, 20);
  assert.equal(T.lid, false); g.useChest(2, 1); g.useChest(3, 1); assert.equal(T.lid, true); assert.equal(g.teams[1].lid, false); put(m, 0, toZ(0, 20)); g.step(); assert.equal(T.lid, false); });
t('back cannon burst: full hit on the target, less around it, nothing far away', () => { const { g } = setup(); g.teams[0].gates[0].hp = 0; g.rebuildBoxes(); const spots = [[0, 20], [1.2, 20], [0, 18.8], [-9, 20]], w = spots.map(() => { const u = g.addUnit(0, 1, 0, 0); u.max = u.hp = 1000; return u; }); for (const i of [0, 1, 2]) g.teams[0].cannons[i].hp = 0; const pin = () => w.forEach((u, i) => { u.x = spots[i][0]; u.z = toZ(0, spots[i][1]); }); pin(); let k = 0; const e = g.emit.bind(g); g.emit = (x) => { if (x.e === 'lob' && x.k === 'ball') { k++; g.teams[0].cannons[3].cd = 99; } e(x); }; run(g, 5, pin); const L = w.map((u) => 1000 - u.hp); assert.equal(k, 1); assert.equal(Math.max(...L), 75, L.join()); const hit = L.filter((x) => x > 0); assert.ok(hit.length >= 2 && hit.length <= 3, L.join()); });
t('warriors and archers barely hurt players, even fully upgraded late in the war; monsters still do', () => { const { g, a, b } = setup(); g.time = 1800; g.teams[0].up.mdmg = 3; for (const ty of [0, 1, UNIT.GUARD]) { b.hp = b.max; put(b, 0, 0); const u = g.addUnit(ty, 0, 0, 0); u.x = 1; u.z = 0; u.cd = 99; g.unitHit(u, b); run(g, 0.6); assert.ok(b.max - b.hp < 1.6, `type ${ty}: ${b.max - b.hp}`); g.units = []; } b.hp = b.max; const T = g.addUnit(UNIT.TROLL, 0, 0, 0); T.x = 0; T.z = 2; T.yaw = 0; g.unitHit(T, b); assert.ok(b.max - b.hp > 30); });
t('killed by a player: the killer takes the currency only, all gear but the pickaxe is gone', () => { const { g, a, b } = setup(); Object.assign(a, { wep: 4, sh: 2, arm: 3, rng: 2, pick: 3, fe: 80, au: 33, pe: 5, ru: 4 }); for (const c in a.con) a.con[c] = 3; Object.assign(b, { wep: 1, fe: 5, au: 2 }); put(a, 0, 0); put(b, 20, 0); g.hurt(a, 1e6, b); assert.deepEqual([b.fe, b.au, b.pe, b.ru], [5 + 80 + 10, 2 + 33 + 1, 5, 4]); assert.deepEqual([b.wep, b.sh, b.arm, b.rng, b.pick], [1, 0, 0, 0, 0]); assert.ok(Object.values(b.con).every((n) => !n)); assert.deepEqual([a.fe, a.au, a.pe, a.ru, a.wep, a.sh, a.arm, a.rng, a.pick], [0, 0, 0, 0, 0, 0, 0, 0, 3]); assert.ok(Object.values(a.con).every((n) => !n)); assert.equal(g.bags.length, 0); });
t('killed by a mob or cannon: only the currency drops, and anyone can pick it up', () => { for (const how of ['u', 'cannon']) { const { g, a, b } = setup(); Object.assign(a, { wep: 4, arm: 1, pick: 1, fe: 61, au: 7 }); a.con.ladder = 1; put(a, 0, 0); g.hurt(a, 1, b); const src = how === 'u' ? g.addUnit(0, 1, 0, 0) : g.teams[1].cannons[0]; const bf = b.fe; g.hurt(a, 1e6, src); assert.equal(g.bags.length, 1); assert.equal(g.bags[0].fe, 61); assert.equal(b.fe, bf + 10, 'bounty only'); g.units = []; assert.equal(g.full().pickups.at(-1).c, 'bag'); put(b, 0.5, 0); g.step(); assert.equal(b.fe, bf + 71); assert.deepEqual([b.wep, b.arm, b.con.ladder, a.wep, a.con.ladder, a.pick], [0, 0, 0, 0, 0, 1]); assert.equal(g.bags.length, 0); } { const { g, a } = setup(); a.wep = 3; put(a, 0, 0); g.hurt(a, 1e6, g.teams[1].cannons[0]); assert.equal(g.bags.length, 0, 'no currency, no bag'); } const { g, a } = setup(); a.fe = 5; put(a, 0, 0); g.hurt(a, 1e6, g.teams[1].cannons[0]); run(g, 91); assert.equal(g.bags.length, 0, 'rots away'); });
t('the client gets live whole HP for every two-clan unit, including small hits on a full golem', () => {
  for (const size of [1, 2, 3, 4]) {
    const { g } = setup(size);
    for (const team of [0, 1]) for (const type of Object.values(UNIT)) {
      g.addUnit(type, team, 0, 15);
    }
    for (const damage of [0, 1, 1.4, 69.7]) {
      for (const u of g.units) u.hp = u.max - damage;
      const b = g.unitBuffer(), data = new DataView(b.buffer, b.byteOffset, b.byteLength);
      assert.equal(b.length, 6 + 14 * g.units.length);
      g.units.forEach((u, i) => {
        const v = readUnit(data, 6 + 14 * i);
        assert.deepEqual([v.id, v.type, v.team, v.hp, v.max], [u.id, u.type, u.team, Math.ceil(u.hp), u.max]);
      });
    }
  }
});
t('minion health and hits stay constant across waves, breaches and winter in every mode', () => {
  for (const { ffa, playtest } of Object.values(MODES)) {
    const g = ffa ? new FreeForAll({ playtest }) : new Game(1, { playtest });
    for (const [minute, level] of [[0, 0], [15, 0], [35, 0], [35, 1], [35, 3]]) {
      g.time = minute * 60;
      g.teams[0].up.mhp = g.teams[0].up.mdmg = level;
      if (minute) for (const team of g.teams) team.gates[0].hp = 0;
      g.units.length = 0;
      g.wave();
      for (const [type, hp, hit, gateHit] of [[UNIT.WARRIOR, 100, 10, 4], [UNIT.ARCHER, 70, 9, 2]]) {
        const u = g.units.find(v => v.team === 0 && v.type === type);
        const scale = 1 + level * 0.2;
        assert.equal(u.hp, hp * scale);
        assert.equal(u.max, u.hp);
        const enemy = g.addUnit(UNIT.WARRIOR, 1, 0, 20, 0, 0);
        Object.assign(enemy, { x: u.x, z: u.z });
        for (const [target, damage] of [[enemy, hit], [g.teams[1].gates[1], gateHit]]) {
          const before = target.hp;
          g.unitHit(u, target);
          if (type === UNIT.ARCHER) g.hurt(target, g.lobs.pop().dmg, u);
          assert.ok(Math.abs(before - target.hp - damage * scale) < 1e-6);
        }
      }
    }
  }
});
t('siege engines enter each castle area before attacking the next target', () => {
  for (const { ffa, playtest } of Object.values(MODES)) for (const type of [UNIT.RAM, UNIT.CATAPULT]) {
    const g = ffa ? new FreeForAll({ playtest }) : new Game(1, { playtest });
    g.nextWave = Infinity;
    for (const team of g.teams) for (const cannon of team.cannons) cannon.hp = 0;
    const dest = ffa ? 3 : 1, enemy = g.teams[dest];
    const targets = [...enemy.gates, enemy.throne];
    for (const target of targets) target.hp = 100;
    const engine = g.addUnit(type, 0, 0, 20, 0, dest);
    const attacks = [], attack = g.unitAttack.bind(g);
    g.unitAttack = (u, target, stats) => {
      if (u === engine) {
        const depth = depthOf(dest, u.x, u.z);
        if (target === targets[0] && type === UNIT.CATAPULT) assert.ok(depth < 0);
        if (target === targets[1]) assert.ok(depth >= 7);
        if (target === targets[2]) assert.ok(depth >= 55);
        attacks.push(target.kind);
      }
      attack(u, target, stats);
    };
    for (let i = 0; i < 220 * 30 && enemy.throne.hp > 0; i++) g.step();
    assert.deepEqual(attacks, ['gate', 'gate', 'throne']);
    assert.ok(targets.every(target => target.hp <= 0));
  }
});
t('the Iron Giant can be drawn for every clan on both maps', () => {
  for (const teams of [[0, 1], [2, 3, 4, 5]]) {
    const crowd = new Crowd(new Scene(), teams);
    for (const team of teams.keys()) crowd.draw({ team, type: UNIT.IRON, id: team, x: team * 10, y: 0, z: 0, yaw: 0, ph: 0, st: 0 }, 1);
    crowd.flush();
    for (const t of teams) assert.equal(crowd.b['i' + t][0].a.count, 1);
  }
});
t('every deployed ram has six wheels and every catapult has four on both maps', () => {
  for (const teams of [[0, 1], [2, 3, 4, 5]]) {
    const crowd = new Crowd(new Scene(), teams);
    for (let rams = 0; rams <= 5; rams++) {
      for (const team of teams.keys()) for (let i = 0; i < 5; i++) {
        crowd.draw({ team, type: i < rams ? UNIT.RAM : UNIT.CATAPULT, id: i, x: i * 10, y: 0, z: 0, yaw: 0, ph: i }, 1);
      }
      crowd.flush();
      for (const t of teams) for (const [key, first, count, wheels] of [['ram', 0, rams, 6], ['cat', rams, 5 - rams, 4]]) {
        const batch = crowd.b[key + t][2];
        assert.equal(batch.a.count, count * wheels);
        assert.equal(batch.o.count, batch.a.count);
        for (let j = 0; j < batch.a.count; j++) {
          const x = batch.a.instanceMatrix.array[j * 16 + 12];
          assert.equal(Math.round(x / 10) + 0, first + Math.floor(j / wheels));
        }
      }
    }
  }
});
t('both Versus modes keep the chosen teams, including one player against one bot', () => {
  for (const mode of ['versus', 'versus-test']) {
    assert.equal(teamCapacity(mode), 4);
    for (let red = 0; red <= 4; red++) for (let blue = 0; blue <= 4; blue++) {
      const slots = [...Array(red).fill({ team: 0, bot: false }), ...Array(blue).fill({ team: 1, bot: true })];
      assert.equal(canStart(mode, slots), red > 0 && blue > 0);
    }
  }
});
t('both FFA modes require a player or bot in every castle', () => {
  for (const mode of ['ffa', 'ffa-test']) {
    for (let mask = 0; mask < 16; mask++) {
      const slots = [0, 1, 2, 3].map((team) => ({ team, bot: Boolean(mask & (1 << team)) }));
      assert.equal(canStart(mode, slots), true);
      for (const missing of slots) assert.equal(canStart(mode, slots.filter((s) => s !== missing)), false);
    }
  }
});
t('the four queues have distinct rules and old settings stay in regular modes', () => {
  for (const key of ['1', '2', '3', '4', null, 'constructor']) assert.equal(modeId(key), 'versus');
  assert.equal(modeId(undefined, true), 'ffa');
  for (const key of ['versus', 'ffa', 'versus-test', 'ffa-test']) {
    assert.equal(modeId(key), key);
    assert.equal(MODES[key].playtest, key.endsWith('-test'));
    assert.equal(teamCapacity(key), key.startsWith('ffa') ? 1 : 4);
  }
});
t('Versus Playtest sends its ten unit types to the correct side for free and keeps normal shop prices', () => {
  const types = { warrior: UNIT.WARRIOR, archer: UNIT.ARCHER, pillar: UNIT.GUARD, ram: UNIT.RAM, catapult: UNIT.CATAPULT,
    hound: UNIT.HOUND, troll: UNIT.TROLL, giant: UNIT.GIANT, golem: UNIT.GOLEM, irongiant: UNIT.IRON };
  assert.equal(Object.keys(VERSUS_TEST_UNITS).length, 10);
  for (const [key, type] of Object.entries(types)) for (const team of [0, 1]) {
    const g = new Game(4, { playtest: true }), a = g.addPlayer(1, 'A', team), shop = points[team].shop;
    assert.equal(g.full().playtest, true);
    put(a, shop.x, shop.z);
    assert.match(g.buy(1, 'ram'), /Not enough/);
    assert.equal(g.buy(1, 'free-' + key), null);
    assert.equal(g.units.length, type === UNIT.GUARD ? 2 : 1);
    for (const u of g.units) {
      assert.equal(u.type, type); assert.equal(u.team, team);
      if (type !== UNIT.GUARD) assert.equal(u.dest, 1 - team);
    }
    if (type === UNIT.HOUND) assert.equal(g.units[0].hp, UNITS[UNIT.HOUND].hp);
  }
});
t('Versus Cu-Sith: unseen and unhurt by players and cannons, hurt by troops, bites hard, secret summon, then the gates', () => {
  const { g, a, b } = setup(); const h = g.addUnit(UNIT.HOUND, 0, 0, 0), full = h.hp; assert.equal(full, 1500); assert.ok(g.ghost(h));
  h.x = 0; h.z = toZ(1, -20); put(b, 0, h.z + 1.2); face(b, h.x, h.z); g.meleeHit(b); assert.equal(h.hp, full); g.splash(b, h.x, 0.5, h.z, 6, 200, 'bomb'); assert.equal(h.hp, full); g.hurt(h, 50, g.teams[1].cannons[0]); assert.equal(h.hp, full);
  const w = g.addUnit(0, 1, 0, 0); w.x = 1; w.z = h.z; assert.equal(g.acquire(h), w, 'hunts troops, not the player beside it'); g.hurt(h, 50, w); assert.equal(h.hp, full - 50);
  const v = g.addUnit(0, 1, 0, 0); v.x = 1.5; v.z = h.z + 0.5; w.hp = v.hp = 1e4; g.unitHit(h, w); assert.equal(w.hp, 1e4 - 100); assert.ok(v.hp < 1e4, 'the bite cuts the warrior beside it'); assert.equal(Math.round(b.hp), PLAYER_HP);
  const ev = [], e = g.emit.bind(g); g.emit = (q) => { ev.push(q); e(q); }; a.ru = 9; put(a, points[0].shop.x, points[0].shop.z); g.buy(1, 'hound'); assert.equal(ev.find((q) => q.e === 'summon').to, 1);
  const g2 = new Game(1); g2.addPlayer(1, 'A', 0); g2.addPlayer(2, 'B', 1); g2.time = 1; g2.nextWave = 1e9; g2.players.forEach((p) => { p.alive = false; p.respawn = 1e9; }); const k = g2.addUnit(UNIT.HOUND, 0, 0, 20); k.hp = k.max = 1e4; run(g2, 60); assert.ok(g2.teams[1].gates[0].hp < g2.teams[1].gates[0].max, 'gnaws at the gate');
});
t('in Versus, marching warriors and archers stay on the road down the middle, and find it again after straying', () => {
  const { g } = setup(4); g.players.forEach((p) => { p.alive = false; p.respawn = 1e9; }); g.nextWave = 0; g.step(); g.units = g.units.filter((u) => u.team === 0); g.nextWave = 1e9;
  const lost = g.addUnit(UNIT.WARRIOR, 0, 0, 0); lost.x = 14; lost.z = 20; let worst = 0, n = 0;
  run(g, 25, () => { for (const u of g.units) if (u.type <= UNIT.ARCHER && u !== lost && Math.abs(u.z) < 40 && !u.tgt) { worst = Math.max(worst, Math.abs(u.x)); n++; } });
  assert.ok(n > 100, 'the wave reached the open field'); assert.ok(worst < 3.2, `strayed ${worst.toFixed(1)} m off the road`); assert.ok(Math.abs(lost.x) < 3.2, `stray still ${lost.x.toFixed(1)} m out`);
});
console.log(n + ' rules hold');
t('the Fomorian giant ducks through broken doorways and goes on to punch the throne', () => {
  const g = new Game(2), G = g.addUnit(UNIT.GIANT, 0, 0, 0), E = g.teams[1]; G.x = 0; G.z = toZ(1, 5);
  assert.equal(g.inDoor(G), false, 'stands tall at a gate that still stands');
  E.gates[0].hp = 0; assert.equal(g.inDoor(G), true, 'ducks in the broken front doorway');
  G.z = toZ(1, 25); assert.equal(g.inDoor(G), false, 'stands up in the courtyard');
  E.gates[1].hp = 0; G.z = toZ(1, 49); assert.equal(g.inDoor(G), true, 'ducks in the throne-room doorway');
  G.z = toZ(1, 60); assert.ok(g.goal(G), 'keeps walking once both gates are down');
  G.z = toZ(1, 64); assert.equal(g.structTarget(G), E.throne, 'punches the throne');
  const gate = g.teams[1].gates[0]; gate.hp = gate.max; g.unitHit(G, gate); assert.ok(Math.abs(gate.max - gate.hp - gate.max * 0.07) < 1e-6, 'each punch takes 7% of a gate');
});
