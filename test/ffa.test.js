// Checks the free-for-all rules against the real simulation. Run with: npm test
import assert from 'node:assert/strict';
import { FreeForAll, CENTRE } from '../server/ffa.js';
import { Game } from '../server/game.js';
import { toWorld, depthOf, acrossOf, sectorOf, points, ISLES, SWORDS, zoneOf } from '../shared/map.js';
import { FFA_TEST_UNITS, UNIT, SIEGE, SIEGE_FFA } from '../shared/items.js';
import { readUnit } from '../client/src/net.js';

let n = 0; const t = (name, f) => { f(); n++; console.log('  ok', name); };
const setup = (playtest = false) => { const g = new FreeForAll({ playtest }); const p = [0, 1, 2, 3].map((k) => g.addPlayer(k + 1, 'P' + k, k)); g.time = 1; g.nextWave = 1e9; g.gens.forEach((s) => (s.next = s.surgeAt = 1e9)); for (const q of p) { q.invuln = 0; q.lastQueued = 0; } return { g, p }; };
const put = (p, x, z) => Object.assign(p.body, { x, y: 0, z, vx: 0, vy: 0, vz: 0 }), run = (g, s, each) => { for (let i = 0; i < s * 30; i++) { each?.(); g.step(); } };
const fell = (g, k, by) => { for (const q of [...g.teams[k].gates, g.teams[k].throne]) g.hurt(q, 1e6, by); };

t('four castles, two pearl isles and two rune isles, one of each beside every castle', () => { const { g } = setup(); assert.equal(g.teams.length, 4); assert.equal(points.length, 4); assert.deepEqual(ISLES.map((I) => I.kind).sort(), [0, 0, 1, 1]); for (let k = 0; k < 4; k++) assert.deepEqual(ISLES.filter((I) => depthOf(k, I.x, I.z) > -10).map((I) => I.kind).sort(), [0, 1]); });
t('waves: a large first one, then always 9 warriors and 3 archers, a third of each for every rival', () => {
  const { g } = setup(); const add = g.addUnit.bind(g); let L = []; g.addUnit = (...a) => { const u = add(...a); L.push(u); return u; };
  for (let w = 0; w < 5; w++) { L = []; g.units = []; g.time = 60 + w * 400; g.teams[0].up.mwave = 3; g.wave(); for (let k = 0; k < 4; k++) { const mine = L.filter((u) => u.team === k), c = [0, 1].map((ty) => mine.filter((u) => u.type === ty).length); assert.deepEqual(c, w ? [9, 3] : [15, 6]); for (const r of [0, 1, 2, 3]) for (const ty of [0, 1]) assert.equal(mine.filter((u) => u.dest === r && u.type === ty).length, r === k ? 0 : c[ty] / 3); } } });
t('unopposed, a wave gathers in the middle, then splits: 3 warriors and 1 archer reach each rival', () => {
  const { g } = setup(); for (const T of g.teams) for (const c of T.cannons) c.hp = 0; g.waveNo = 1; g.wave(); g.units = g.units.filter((u) => u.team === 0); const mid = new Set(); const at = new Map();
  run(g, 60, () => { for (const u of g.units) { if (Math.hypot(u.x, u.z) < CENTRE.r) mid.add(u.id); const s = sectorOf(u.x, u.z); if (s !== 0 && depthOf(s, u.x, u.z) > -22) at.set(u.id, s); } });
  assert.equal(mid.size, 12); for (const r of [1, 2, 3]) { const L = g.units.filter((u) => at.get(u.id) === r); assert.deepEqual([0, 1].map((ty) => L.filter((u) => u.type === ty).length), [3, 1]); assert.ok(L.every((u) => u.dest === r)); } });
t('a whole marching wave stays on the roads, and a straggler finds its road again', () => {
  const { g } = setup(); for (const T of g.teams) for (const c of T.cannons) c.hp = 0; g.players.forEach((p) => { p.alive = false; p.respawn = 1e9; }); g.waveNo = 0; g.wave(); g.units = g.units.filter((u) => u.team === 0);
  const lost = g.addUnit(UNIT.WARRIOR, 0, 0, 0, 0, 2); Object.assign(lost, { x: 12, z: 40, meet: true, wave: 1 }); let worst = 0, n = 0;
  run(g, 70, () => { for (const u of g.units) if (u !== lost && g.keepRoad(u)) { worst = Math.max(worst, g.offRoad(u.x, u.z)); n++; } });
  assert.ok(n > 2000, 'the wave marched'); assert.ok(worst < 3.2, `strayed ${worst.toFixed(1)} m off the road`); assert.ok(g.offRoad(lost.x, lost.z) < 3.2, 'the straggler is back on a road');
});
t('nobody leaves the middle while enemies of the same wave still stand there', () => { const { g } = setup(); const mk = (team, dest, x, wave) => { const u = g.addUnit(0, team, 0, 0, 0, dest); Object.assign(u, { x, z: 0, meet: true, wave }); return u; }; const u = mk(0, 2, -4, 3), foe = mk(1, 0, 14, 3); g.tick++; g.goal(u); assert.equal(u.meet, true); foe.wave = 4; g.tick++; g.goal(u); assert.equal(u.meet, false, 'the next wave does not hold them back'); });
t('however few live through it, they still march on the castle they were given', () => { const { g } = setup(); for (const T of g.teams) for (const c of T.cannons) c.hp = 0; const L = [1, 1, 3].map((dest, i) => { const u = g.addUnit(i === 1 ? 1 : 0, 0, 0, 0, 0, dest); Object.assign(u, { x: i, z: 2, meet: true, wave: 1 }); return u; }); run(g, 40); for (const u of L) { assert.equal(sectorOf(u.x, u.z), u.dest); assert.ok(depthOf(u.dest, u.x, u.z) > -24); } });
t('the wave upgrade is not for sale', () => { const { g, p } = setup(); Object.assign(p[0], { pe: 99 }); put(p[0], points[0].shop.x, points[0].shop.z); g.buy(1, 'mwave'); assert.equal(p[0].pe, 99); assert.equal(g.teams[0].up.mwave, 0); g.buy(1, 'mdmg'); assert.equal(g.teams[0].up.mdmg, 1); });
t('siege and monsters go only to the player who was chosen', () => {
  const { g, p } = setup(); p[0].ru = 99; put(p[0], points[0].shop.x, points[0].shop.z); for (const bad of [undefined, 0, 7, '2']) { g.buy(1, 'troll', bad); assert.equal(p[0].ru, 99); } const ev = []; const e = g.emit.bind(g); g.emit = (x) => { ev.push(x); e(x); };
  g.buy(1, 'troll', 3); const u = g.units.find((q) => q.type === UNIT.TROLL); assert.equal(u.dest, 3); assert.equal(ev.find((x) => x.e === 'summon').dest, 3); for (const T of g.teams) for (const c of T.cannons) c.hp = 0; run(g, 75); assert.equal(sectorOf(u.x, u.z), 3); assert.ok(depthOf(3, u.x, u.z) > -10); });
t('no cannon can fire on anyone on an isle or on the way there', () => { const { g } = setup(); for (const c of g.teams.flatMap((T) => T.cannons.map((c) => [T, c]))) { c[0].gates[0].hp = 0; for (const I of ISLES) { for (let x = -30; x <= 30; x += 2) for (let z = -30; z <= 30; z += 2) if (x * x + z * z < 900) assert.equal(g.cannonReach(...c, I.x + x, 0.5, I.z + z, true), false); for (let u = 10; u < 88; u++) assert.equal(g.cannonReach(...c, Math.sign(I.x) * u, 0.3, Math.sign(I.z) * u, true), false); } } });
t('cannons still guard their own bridge and gate', () => { for (const k of [0, 1, 2, 3]) { const { g, p } = setup(); const v = p[(k + 1) % 4], [x, z] = toWorld(k, 0, -12); put(v, x, z); v.hp = v.max = 1e5; run(g, 6, () => put(v, x, z)); assert.ok(v.hp < 1e5, 'castle ' + k); } });
t('a fallen throne puts its player and everything of theirs out of the war, and the last one standing wins', () => {
  const { g, p } = setup(); g.waveNo = 1; g.wave(); const heading = g.units.filter((u) => u.dest === 2 && u.team !== 2); assert.ok(heading.length); fell(g, 2, p[0]); assert.equal(g.over, null); assert.equal(p[2].out, 4); assert.equal(p[2].alive, false); g.step(); assert.ok(!g.units.some((u) => u.team === 2)); assert.ok(heading.every((u) => u.dest !== 2 && u.dest !== u.team)); run(g, 40); assert.equal(p[2].alive, false, 'no coming back');
  g.units = []; g.wave(); for (const k of [0, 1, 3]) { const m = g.units.filter((u) => u.team === k && u.type === 0); assert.equal(m.length, 9); assert.ok(m.every((u) => u.dest !== 2)); } assert.ok(!g.units.some((u) => u.team === 2)); p[0].ru = 50; put(p[0], points[0].shop.x, points[0].shop.z); p[0].hp = 150; g.buy(1, 'hound', 2); assert.equal(p[0].ru, 50, 'nobody can be sent to a fallen castle');
  fell(g, 1, p[0]); assert.equal(g.over, null); assert.equal(p[1].out, 3); fell(g, 0, p[3]); assert.equal(g.over.winner, 3); assert.equal(p[0].out, 2); assert.deepEqual(g.placed, [3, 0, 1, 2]); });
t('everyone spawns in their own throne room and can ladder only rival walls', () => { const { g, p } = setup(); for (let k = 0; k < 4; k++) assert.equal(zoneOf(p[k].body.x, p[k].body.z), 1 + 4 + k); });
t('Excalibur can rise at four spots, each on a road to an isle', () => { setup(); assert.equal(SWORDS.length, 4); for (const [x, z] of SWORDS) assert.equal(Math.abs(x), Math.abs(z)); });
t('matches of both kinds can run side by side without disturbing each other', () => { const a = new Game(1), b = new FreeForAll(); a.addPlayer(1, 'a', 0, true); a.addPlayer(2, 'b', 1, true); for (let k = 0; k < 4; k++) b.addPlayer(k + 3, 'c' + k, k, true); for (let i = 0; i < 30 * 90; i++) { a.step(); b.step(); a.ev.length = b.ev.length = 0; } for (const p of a.players.values()) assert.ok(Math.abs(p.body.x) < 130 && Math.abs(p.body.z) < 146); assert.equal(a.teams.length, 2); assert.equal(b.teams.length, 4); assert.ok(a.units.length && b.units.length); });
t('everything sent out keeps to the roads and passes the crossroads first, even to the castle next door', () => { for (const ty of [0, 1, 2, 3, 4, 5, 6, 8, 9]) for (const dest of [1, 2, 3]) { const { g } = setup(); for (const T of g.teams) for (const c of T.cannons) c.hp = 0; g.units = []; const u = g.addUnit(ty, 0, 0, 20, 0, dest); let near = 1e9, off = 0; run(g, 125, () => { const d = depthOf(sectorOf(u.x, u.z), u.x, u.z); if (near > 6) assert.equal(depthOf(0, u.x, u.z) > -86 ? sectorOf(u.x, u.z) : 0, 0); near = Math.min(near, Math.hypot(u.x, u.z)); if (d < -30) off = Math.max(off, Math.min(Math.abs(u.x), Math.abs(u.z))); }); assert.ok(near < 6, `type ${ty} to ${dest} came within ${near}`); assert.ok(off < 5, `type ${ty} strayed ${off}`); assert.equal(sectorOf(u.x, u.z), dest); } });
t('survivors fight the enemies they meet on the road', () => { const { g } = setup(); const a = g.addUnit(0, 0, 0, 0, 0, 1), b = g.addUnit(0, 1, 0, 0, 0, 0); Object.assign(a, { x: 35, z: 0, meet: false }); Object.assign(b, { x: 45, z: 0, meet: true, wave: 9 }); assert.equal(g.acquire(a), b); assert.equal(g.acquire(b), a); });
t('rams and catapults cost gold only in a free for all, and the Iron Giant iron everywhere', () => { assert.deepEqual([SIEGE.ram.cost, SIEGE.catapult.cost, SIEGE.irongiant.cost], [{ ru: 8 }, { ru: 10 }, { fe: 500 }]); const { g, p } = setup(); put(p[0], points[0].shop.x, points[0].shop.z); for (const [k, c, v] of [['ram', 'au', 100], ['catapult', 'au', 150], ['irongiant', 'fe', 500]]) { p[0].ru = 99; p[0].au = p[0].fe = 0; p[0][c] = v - 1; assert.match(g.buy(1, k, 1), /Not enough/); p[0][c] = v; assert.equal(g.buy(1, k, 1), null); assert.deepEqual([p[0][c], p[0].ru], [0, 99]); } const d = new Game(1), q = d.addPlayer(1, 'a', 0); q.fe = 999; Object.assign(q.body, { x: points[0].shop.x, z: points[0].shop.z }); assert.equal(d.buy(1, 'irongiant'), null); assert.equal(q.fe, 499); });
t('only the destination clan can use troops against incoming siege in both FFA modes', () => {
  for (const playtest of [false, true]) for (const type of [UNIT.GIANT, UNIT.IRON, UNIT.RAM, UNIT.CATAPULT]) {
    const { g } = setup(playtest);
    const siege = g.addUnit(type, 0, 0, 20, 0, 1);
    const troop = g.addUnit(UNIT.WARRIOR, 1, 1, 20, 0, 0);
    Object.assign(troop, { x: siege.x + 1, z: siege.z });
    assert.equal(g.acquire(troop), siege);
    troop.tgt = siege;
    siege.dest = 2;
    assert.equal(g.acquire(troop), null);
    g.hurt(siege, 50, troop);
    assert.equal(siege.hp, siege.max);
    const defender = g.addUnit(UNIT.ARCHER, 2, 2, 20, 0, 0);
    Object.assign(defender, { x: siege.x + 2, z: siege.z });
    assert.equal(g.acquire(troop), defender);
    g.hurt(siege, 50, defender);
    assert.ok(siege.hp < siege.max);
  }
});
t('the Iron Giant breaks both gates and the throne', () => { const { g } = setup(); for (const T of g.teams) for (const c of T.cannons) c.hp = 0; g.addUnit(UNIT.IRON, 0, 0, 20, 0, 1); run(g, 400, () => {}); assert.equal(g.teams[1].gates[0].hp, 0); assert.ok(g.teams[1].out); });
t('the Cu-Sith: players, kegs and cannons cannot touch it, troops can, and only its owner is told', () => {
  const { g, p } = setup(); const h = g.addUnit(UNIT.HOUND, 0, 0, 0, 0, 1), full = h.hp; h.x = 3; h.z = 0; put(p[1], 3, 1.2); p[1].yaw = 0; p[1].wep = 3; g.meleeHit(p[1]); assert.equal(h.hp, full); g.splash(p[1], 3, 0.5, 0, 6, 200, 'bomb'); assert.equal(h.hp, full); g.hurt(h, 50, g.teams[1].cannons[0]); assert.equal(h.hp, full); const w = g.addUnit(0, 1, 0, 0, 0, 0); w.x = 4; w.z = 0; assert.equal(g.acquire(w), h); g.hurt(h, 50, w); assert.equal(h.hp, full - 50);
  const [x, z] = toWorld(1, 0, -15); g.units = [h]; h.x = x; h.z = z; let shots = 0; const e = g.emit.bind(g), ev = []; g.emit = (q) => { if (q.e === 'lob' && q.k === 'ball') shots++; ev.push(q); e(q); }; run(g, 5); assert.equal(shots, 0); p[0].ru = 9; put(p[0], points[0].shop.x, points[0].shop.z); g.buy(1, 'hound', 2); assert.equal(ev.find((q) => q.e === 'summon').to, 1); });
t('the Cu-Sith clears most of a wave by itself, and never bites players', () => { let k = 0; for (let i = 0; i < 6; i++) { const { g, p } = setup(); g.waveNo = 1; g.wave(); g.units = g.units.filter((u) => u.team === 2); const h = g.addUnit(UNIT.HOUND, 0, 0, 0, 0, 2); h.x = 0; h.z = -50; put(p[2], 0, -45); const hp = p[2].hp; run(g, 25); k += 12 - g.units.filter((u) => u.type <= 1).length; assert.equal(p[2].hp, hp); } assert.ok(k / 6 > 7, 'kills per wave ' + k / 6); });
t('runes start at 5:00 on both rune isles, and isles of a kind always surge together', () => { for (let r = 0; r < 4; r++) { const g = new FreeForAll(); g.addPlayer(1, 'a', 0); g.nextWave = 1e9; g.stepUnit = () => {}; const on = [[], [], [], []], runes = [], e = g.emit.bind(g); g.emit = (x) => { if (x.e === 'surge' && x.on) on[x.i].push(g.tick); if (x.e === 'pk+' && x.c === 'ru') runes.push([g.time, x.x > 0]); e(x); }; run(g, 1500, () => { g.ev.length = 0; }); for (const k of [0, 1]) { const [a, b] = ISLES.map((I, i) => [I.kind, i]).filter((q) => q[0] === k).map((q) => on[q[1]]); assert.ok(a.length >= 3); assert.deepEqual(a, b); } assert.ok(runes[0][0] >= 300 && runes[0][0] < 300.1 && runes[1][0] < 300.1); assert.notEqual(runes[0][1], runes[1][1]); } });
t('the Cu-Sith goes on to the gates and the throne, but turns on troops first', () => { const { g } = setup(); const h = g.addUnit(UNIT.HOUND, 0, 0, 20, 0, 1), E = g.teams[1]; h.hp = h.max = 1e6; g.players.forEach((p) => { p.alive = false; p.respawn = 1e9; }); run(g, 45); assert.ok(E.gates[0].hp < E.gates[0].max, 'bites the gate'); const w = g.addUnit(1, 1, 0, 0, 0, 0), [x, z] = toWorld(1, 2, -12); Object.assign(w, { x, z }); run(g, 5, () => { if (w.hp > 0) Object.assign(w, { x, z }); }); assert.ok(w.hp <= 0, 'and the archer on the bridge'); run(g, 700); assert.ok(E.out, 'and in the end the throne'); });
t('the temporary merchant tab fields every unit without spending from the player or chest', () => {
  const orders = { ram: UNIT.RAM, catapult: UNIT.CATAPULT, irongiant: UNIT.IRON, hound: UNIT.HOUND, troll: UNIT.TROLL,
    giant: UNIT.GIANT, golem: UNIT.GOLEM, warrior: UNIT.WARRIOR, archer: UNIT.ARCHER, pillar: UNIT.GUARD };
  assert.deepEqual(Object.keys(FFA_TEST_UNITS).sort(), Object.keys(orders).map((k) => 'free-' + k).sort());
  for (const [key, type] of Object.entries(orders)) {
    const { g, p } = setup(true), a = p[3], T = g.teams[3], shop = points[3].shop;
    put(a, shop.x, shop.z); g.waveNo = 3;
    for (const balance of [0, 12]) {
      const money = { fe: balance, au: balance, pe: balance, ru: balance };
      Object.assign(a, money); Object.assign(T.chest, money); g.ev.length = 0;
      const start = g.units.length;
      assert.equal(g.buy(a.id, 'free-' + key, type === UNIT.GUARD ? undefined : 0), null, key);
      for (const c in money) assert.equal(a[c], balance, key);
      assert.deepEqual(T.chest, money);
      const added = g.units.slice(start);
      assert.equal(added.length, type === UNIT.GUARD ? 2 : 1);
      assert.ok(added.every((u) => u.type === type && u.team === 3));
      if (type === UNIT.GUARD) assert.deepEqual(added.map((u) => u.post), [0, 1]);
      else assert.equal(added[0].dest, 0);
      if (type <= UNIT.ARCHER) assert.deepEqual([added[0].meet, added[0].wave, g.waveNo], [true, 3, 3]);
      if (SIEGE_FFA[key]) assert.equal(g.ev.find((e) => e.e === 'summon').to, type === UNIT.HOUND ? a.id : undefined);
    }
  }
});
t('regular matches and playtest bots reject every free order by item ID', () => {
  for (const g of [new FreeForAll(), ...[1, 2, 3, 4].map((size) => new Game(size)), new Game(4, { playtest: true }), new FreeForAll({ playtest: true })]) {
    const a = g.addPlayer(1, 'A', 0, g.playtest);
    put(a, points[0].shop.x, points[0].shop.z);
    for (const key of Object.keys(FFA_TEST_UNITS)) assert.match(g.buy(1, key, 1), /Unknown/);
    assert.equal(g.units.length, 0); assert.equal(g.teams[0].up.pillar, 0);
  }
});
t('free orders keep merchant, rival and force checks and cannot make other purchases free', () => {
  const { g, p } = setup(true), a = p[0];
  assert.match(g.buy(1, 'free-golem', 2), /merchant/);
  put(a, points[0].shop.x, points[0].shop.z);
  a.alive = false; assert.match(g.buy(1, 'free-pillar'), /cannot buy/); a.alive = true;
  g.teams[1].out = true;
  for (const id of ['free-warrior', 'free-ram']) for (const dest of [undefined, 0, 1, 4]) assert.match(g.buy(1, id, dest), /Choose/);
  for (const id of ['free-armor', 'free-sword1', 'free-forge', 'free-mwave']) assert.match(g.buy(1, id, 2), /Unknown/);
  for (const gate of g.teams[2].gates) gate.hp = 0;
  assert.match(g.buy(1, 'free-giant', 2), /No gates/);
  assert.equal(g.units.length, 0);
  assert.equal(g.buy(1, 'free-ram', 2), null);
  assert.match(g.buy(1, 'ram', 2), /Not enough/);
  a.au = 100; assert.equal(g.buy(1, 'ram', 2), null); assert.equal(a.au, 0);
  for (let i = 0; i < 3; i++) assert.equal(g.buy(1, 'free-troll', 3), null);
  assert.match(g.buy(1, 'free-catapult', 2), /limit of 5/);
  assert.equal(g.buy(1, 'free-pillar'), null); assert.match(g.buy(1, 'pillar'), /Not enough/);
  for (let i = 0; i < 2; i++) assert.equal(g.buy(1, 'free-pillar'), null);
  assert.match(g.buy(1, 'free-pillar'), /Fully upgraded/);
});
t('repeated free troops leave room for every clan’s next wave, guards and siege in one snapshot', () => {
  const { g, p } = setup(true); g.waveNo = 1;
  for (const a of p) {
    const shop = points[a.team].shop, dest = (a.team + 1) % 4; put(a, shop.x, shop.z);
    for (let i = 0; i < 40; i++) assert.equal(g.buy(a.id, 'free-archer', dest), null);
    assert.match(g.buy(a.id, 'free-warrior', dest), /Wait/);
    for (let i = 0; i < 3; i++) assert.equal(g.buy(a.id, 'free-pillar'), null);
    for (let i = 0; i < 5; i++) assert.equal(g.buy(a.id, 'free-golem', dest), null);
  }
  g.wave(); assert.equal(g.units.length, 252); assert.equal(g.unitBuffer().readUInt8(5), g.units.length);
});
t('all four castles keep the right team, scaled HP and animation flags in the client', () => {
  const { g } = setup(); g.time = 613;
  for (const T of g.teams) {
    T.up.mhp = T.t;
    for (const type of Object.values(UNIT)) {
      const u = g.addUnit(type, T.t, 2, 12, 0, (T.t + 1) % 4);
      u.roll = type === UNIT.GOLEM ? 1 : 0; u.st = type % 2; u.moving = true;
      u.hp = type === UNIT.IRON ? 0.2 : u.max - 23.4;
    }
  }
  const b = g.unitBuffer(), data = new DataView(b.buffer, b.byteOffset, b.byteLength);
  g.units.forEach((u, i) => {
    const v = readUnit(data, 6 + i * 14);
    assert.deepEqual([v.team, v.type, v.hp, v.max, v.roll, v.st], [u.team, u.type, Math.ceil(u.hp), Math.ceil(u.max), u.roll, u.st]);
  });
});
console.log(n + ' free-for-all rules hold');
