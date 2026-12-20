// Computer-controlled players. They use exactly the same inputs a human sends.
import { points, toZ, toD, toWorld, depthOf, ISLE_X, TEAM_SIGN } from '../shared/map.js';
import { ffaRoute, ffaRegion, ffaDecide, ffaSiege, rivalOf } from './ffabot.js';
import { K } from '../shared/physics.js';
import { WINTER, GENS, UNITS, TEAMUP, UNIT } from '../shared/items.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Next point on the way from p to (x,z), through gates and bridges. */
function route(g, p, x, z) {
  const b = p.body, here = region(b.x, b.z), there = region(x, z);
  if (here === there && here !== 'm') {
    // between the throne room and the courtyard the only way is the door in the middle
    if (here[0] === 'c') { const t = +here[1], d = toD(t, b.z), to = toD(t, z); if (d > 44 && to < 44) return d > 50.5 && Math.abs(b.x) > 2.4 ? [0, toZ(t, 51.5)] : [0, toZ(t, 41)]; if (d < 49 && to > 49 && Math.abs(b.x) > 2.4) return [0, toZ(t, Math.min(d, 41))]; }
    return [x, z];
  }
  const out = (t) => { // leave castle t
    const d = toD(t, b.z);
    if (d > 43.5 && Math.abs(b.x) < 14) return Math.abs(b.x) > 2.4 && d > 50.5 ? [0, toZ(t, 51.5)] : [0, toZ(t, 41)];
    if (d > 5.5) return Math.abs(b.x) > 2.2 || d > 14 ? [0, toZ(t, Math.abs(b.x) > 9 && d > 16 ? Math.max(14, d - 3) : 7)] : [0, toZ(t, -2)];
    return Math.abs(b.x) > 2.8 && d < -5 && d > -9 ? [0, toZ(t, -7)] : [0, toZ(t, -24)];
  };
  if (here[0] === 'c') return out(+here[1]);
  if (here === 'l' || here === 'r') { const sx = here === 'l' ? -1 : 1; return Math.abs(b.z) > 1.8 && Math.abs(b.x) > 80 ? [sx * 81, 0] : [sx * 49, 0]; }
  if (there === 'l' || there === 'r') { const sx = there === 'l' ? -1 : 1; return Math.abs(b.z) > 2 || Math.abs(b.x) < 46 ? [sx * 50, 0] : [sx * 84, 0]; }
  if (there[0] === 'c') {
    const t = +there[1], d = toD(t, b.z);
    if (d < -24) return Math.abs(b.x) > 8 && d > -34 ? [0, toZ(t, -30)] : [0, toZ(t, -22.5)];
    return [0, toZ(t, d < 5 ? 8 : 10)];
  }
  return [x, z];
}
function region(x, z) {
  const t = z > 0 ? 0 : 1, d = toD(t, z);
  if (d > -22) return 'c' + t;
  if (x < -53) return 'l'; if (x > 53) return 'r';
  return 'm';
}

export function botThink(g, p) {
  const a = p.ai, b = p.body, now = g.time;
  const inp = { mx: 0, mz: 0, yaw: p.yaw, pitch: 0, k: 0, s: p.slot };
  if (a.seed === undefined) { a.seed = Math.random(); a.skill = 0.45 + Math.random() * 0.35; a.next = 0; a.mode = 'gather'; a.until = 30 + a.seed * 10; }
  if (now < 0) return inp;
  const ffa = g.map === 'ffa', my = g.teams[p.team], en = g.teams[ffa ? rivalOf(g, p) : 1 - p.team], P = points[p.team], home = (ffa ? ffaRegion : region)(b.x, b.z) === 'c' + p.team && depthOf(p.team, b.x, b.z) > 5;

  if (now > a.next) { a.next = now + 0.35 + a.seed * 0.2; (ffa ? ffaDecide : decide)(g, p, a, my, en, home); }

  // nearest threat
  let foe = null, fd = a.mode === 'gather' ? 7 : 11;
  const z0 = g.zone(b.x, b.z);
  for (const q of g.players.values()) if (q.team !== p.team && q.alive && q.invuln <= 0 && Math.abs(q.body.y - b.y) < 3 && g.zone(q.body.x, q.body.z) === z0) { const d = D(q.body, b); if (d < fd + 3) { fd = Math.min(fd, d); foe = q; } }
  if (!foe && a.mode !== 'event' && a.mode !== 'sword') for (const u of g.units) if (u.team !== p.team && u.type !== UNIT.GUARD && !g.ghost(u) && Math.abs(u.y - b.y) < 2 && g.zone(u.x, u.z) === z0) { const d = D(u, b) - UNITS[u.type].r; if (d < fd) { fd = d; foe = u; } }
  if (ffa && a.dash && foe && fd > 2.6) foe = null; // the way to the throne is open: run for it
  const low = p.hp < 30 + a.seed * 20;
  if (low && a.mode !== 'gather' && !(foe && fd < 4)) { a.mode = 'gather'; a.until = now + 16; }
  if (p.hp < 85 && p.con.haggis && !(foe && fd < 4)) { inp.s = 7; inp.k |= (g.tick & 8) ? K.ATTACK : 0; return inp; }

  let tx, tz, stop = 0.8, look = null;
  const goal = a.goal || { x: P.spawn.x, z: P.spawn.z };
  [tx, tz] = (ffa ? ffaRoute : route)(g, p, goal.x, goal.z); if (tx === goal.x && tz === goal.z) stop = goal.stop ?? 0.8;

  const bag = !foe && g.bags.find((q) => D(q, b) < 12 && Math.abs(q.y - b.y) < 2 && g.zone(q.x, q.z) === z0 && now - q.from > 0.6 && now - q.from < 25);
  if (bag) { tx = bag.x; tz = bag.z; stop = 0.3; }
  const atStruct = goal.hit && D(goal, b) < (goal.r || 3.4);
  const rush = goal.hit && (a.commit || 0) > now; // press the advantage instead of duelling every minion
  if (foe && !(atStruct && fd > 3.6) && !(rush && foe.kind === 'u' && (atStruct || fd > 2.2))) {
    const f = foe.body || foe, dx = f.x - b.x, dz = f.z - b.z, d = Math.hypot(dx, dz) || 1; look = [dx, dz];
    const range = (p.wep === 4 ? 4 : p.wep >= 2 ? 3.2 : 2.6) + (foe.kind === 'u' ? UNITS[foe.type].r : 0.3);
    inp.s = 1;
    if (p.rng && p.rng < 3 && p.con.arrows > 0 && d > 8) { inp.s = 2; inp.pitch = Math.atan2((f.y + 1) - (b.y + 1.5), d) + d * 0.0016; if (p.slot === 2 && p.cd <= 0 && Math.random() < 0.3) inp.k |= K.ATTACK; tx = b.x; tz = b.z; stop = 2; }
    else { tx = f.x; tz = f.z; stop = range - 0.7; }
    if (d < range + 0.2) {
      if (Math.random() < a.skill * 0.55) inp.k |= foe.kind === 'p' && Math.random() < 0.06 ? K.HEAVY : K.ATTACK;
      if (foe.kind === 'p' && foe.swing && p.cd > 0.1 && Math.random() < a.skill) inp.k = (inp.k | K.BLOCK) & ~K.ATTACK;
      inp.mx = Math.sin(now * 1.3 + a.seed * 9) * 0.7;
    } else if (p.wep === 4 && d < 13 && d > 6 && b.leapCd <= 0) inp.k |= K.BLOCK;
  } else if (atStruct) {
    look = [goal.x - b.x, goal.z - b.z]; inp.s = p.pick ? 3 : 1; inp.k |= K.ATTACK;
    if (p.con.bomb && D(goal, b) > 2) { inp.s = 4; inp.k = (g.tick % 30 < 6) ? K.ATTACK : 0; inp.pitch = 0.05; }
  }
  const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
  const l = look || [dx, dz]; if (Math.hypot(l[0], l[1]) > 0.05) inp.yaw = Math.atan2(-l[0], -l[1]);
  if (d > stop) {
    // move in world direction, expressed relative to where we look
    const s = Math.sin(inp.yaw), c = Math.cos(inp.yaw), ux = dx / d, uz = dz / d;
    inp.mz = ux * -s + uz * -c; inp.mx += ux * c + uz * -s;
    if (!foe && d > 5) inp.k |= K.SPRINT;
    // unstick
    if (now > (a.chk || 0)) { if (a.px !== undefined && Math.hypot(b.x - a.px, b.z - a.pz) < 0.5) a.stuck = now + 0.7; a.px = b.x; a.pz = b.z; a.chk = now + 0.8; a.side = Math.random() < 0.5 ? -1 : 1; }
    if ((a.stuck || 0) > now) { inp.mx += a.side * 1.4; inp.mz = Math.max(inp.mz * 0.3, 0.2); inp.k |= K.JUMP; }
    if (b.y < -0.9) inp.k |= K.JUMP;
  } else a.px = undefined;
  if (a.mode === 'sword' && !foe && Math.hypot(b.x - g.sword.x, b.z - g.sword.z) < 2.6) { inp.mx = inp.mz = 0; inp.k = K.USE; }
  inp.ay = inp.yaw; inp.ap = inp.pitch;
  return inp;
}

function decide(g, p, a, my, en, home) {
  const now = g.time, P = points[p.team], b = p.body, et = 1 - p.team;
  if (home && p.alive) shop(g, p, a, my, en);
  const defend = en.gates[1].hp > 0 && g.units.filter((u) => u.team === et && toD(p.team, u.z) > -12 && u.type !== UNIT.GUARD).length > 5 || en.gates[1].hp > 0 && [...g.players.values()].some((q) => q.team === et && q.alive && toD(p.team, q.body.z) > -8);
  const lying = (s) => g.pickups.filter((k) => (k.x > 0) === !!s).length, evs = GENS.filter((e, i) => g.gens[i].on || lying(e.side) >= 3);
  if (a.mode === 'gather' && now > a.until + (p.hp < 60 ? 14 : 0)) a.mode = 'push';
  if (evs.length && !(now > WINTER * 60 && en.gates[0].hp <= 0) && a.mode !== 'event' && p.hp > 80 && now > (a.evSkip || 0)) { a.evSkip = now + 75; if (Math.random() < (now > 1500 ? 0.3 : 0.6)) { a.mode = 'event'; a.ev = evs[Math.floor(Math.random() * evs.length)]; } }
  if (a.mode === 'event' && !g.gens[a.ev.side].on && !lying(a.ev.side)) { a.mode = 'gather'; a.until = now + 25; }
  const sw = g.sword; // the stone is worth leaving the line for, but not for everybody
  if (sw.st === 2 && a.mode !== 'sword' && p.alive && p.wep !== 4 && p.hp > 90 && now > (a.swSkip || 0)) { a.swSkip = now + 35; if (Math.random() < 0.55) a.mode = 'sword'; }
  if (a.mode === 'sword' && (sw.st !== 2 || p.hp < 45)) { a.mode = 'gather'; a.until = now + 15; a.swSkip = now + 35; }
  if (!p.alive) { a.mode = 'gather'; a.until = now + 12 + a.seed * 10; }
  const poor = p.pick ? p.fe < 60 && p.wep === 0 : p.fe < 75;
  if (a.mode === 'push' && home && poor && now > 60 && a.life !== p.d && Math.random() < 0.08) { a.life = p.d; a.mode = 'gather'; a.until = now + 15; }
  if (a.mode === 'sword') { a.goal = { x: sw.x - Math.sign(sw.x) * 1.7, z: 0, stop: 0.6 }; return; }
  if (defend && a.mode !== 'event' && a.seed < (now > 1500 ? 0.3 : 0.6) && !(en.gates[0].hp <= 0 && my.gates[0].hp > 0)) {
    const z = toZ(p.team, g.teams[p.team].gates[0].hp > 0 ? -6 : 25); a.goal = { x: 0, z, stop: 3 };
    if (a.mode === 'push') return;
  }
  if (a.mode === 'event') {
    const sx = a.ev.side ? 1 : -1; let best = null, bd = 1e9; for (const k of g.pickups) if ((k.x > 0) === !!a.ev.side) { const d = D(k, b); if (d < bd) { bd = d; best = k; } }
    a.goal = best ? { x: best.x, z: best.z, stop: 0.2 } : { x: sx * (ISLE_X - 5), z: (a.seed - 0.5) * 10, stop: 2 };
  } else if (a.mode === 'gather') {
    if (defend && a.seed < 0.6) return;
    if (banking(g, p, a, my)) return;
    // alternate between forge and stall
    a.flip = (a.flip || 0) + 1; const atShop = a.flip % 34 > 27;
    a.goal = atShop ? { x: 12.5 * TEAM_SIGN[p.team], z: toZ(p.team, 26.5), stop: 1 } : { x: P.forge.x + TEAM_SIGN[p.team], z: toZ(p.team, 26.6), stop: 1 };
  } else {
    const front = g.units.filter((u) => u.team === p.team && u.type <= 1).reduce((m, u) => Math.max(m, toD(et, u.z) * 1), -200);
    const g0 = en.gates[0], g1 = en.gates[1];
    if (g0.hp > 0) {
      const near = toD(et, b.z) > -24;
      const mates = [...g.players.values()].filter((q) => q.team === p.team && q.alive && toD(et, q.body.z) > -45).length;
      const siege = g.units.find((u) => u.team === p.team && u.type >= 2 && u.type <= 6);
      const up = (t) => [...g.players.values()].filter((q) => q.team === t && q.alive && q.hp > 40).length, edge = up(p.team) - up(et);
      if (edge > 0 && now > 150) a.commit = now + 14;
      if (siege && !near && toD(et, siege.z) < -20) a.goal = { x: siege.x + (a.seed - 0.5) * 8, z: siege.z + TEAM_SIGN[et] * 5, stop: 2 };
      else if ((a.commit || 0) > now || front > -16 || (near && p.hp > 50) || (now > 480 && p.hp > 100 && mates >= Math.min(3, g.size))) a.goal = { x: (a.seed - 0.5) * 5, z: toZ(et, 0.2), hit: 1, r: 2.4, stop: 0.7 };
      else a.goal = { x: (a.seed - 0.5) * 16, z: toZ(et, Math.max(-100, Math.min(-28, front + 2 + now / 120))), stop: 2.5 };
    } else if (g1.hp > 0) a.goal = { x: (a.seed - 0.5) * 4, z: toZ(et, 47), hit: 1, r: 2.4, stop: 0.7 };
    else a.goal = { x: (a.seed - 0.5) * 3, z: toZ(et, 68), hit: 1, r: 3.8, stop: 1 };
  }
}
const blessings = (g, my, pe) => ['pillar', 'armor', 'damage', 'hearth', 'forge', 'mdmg', 'mhp', 'mwave'].filter((k) => !g.noUpgrade(k) && TEAMUP[k].cost[my.up[k]] <= pe);
const hasHuman = (g, p) => [...g.players.values()].some((q) => q.team === p.team && !q.bot);
/** Pearls and runes go to the clan chest. With people on the team it is theirs to spend; a clan of bots takes them out again once something can be bought. */
export function banking(g, p, a, my) {
  if ((a.carry || 0) > g.time) { const [x, z] = toWorld(p.team, 12.5, 26.5); a.goal = { x, z, stop: 1 }; return true; }
  const pe = p.pe + my.chest.pe, ru = p.ru + my.chest.ru, rich = !hasHuman(g, p) && (blessings(g, my, pe).length || ru >= (a.save || 5));
  if (!p.pe && !p.ru && !rich) return false;
  if (!g.nearChest(p)) { const c = points[p.team].chest; a.goal = { x: c.x, z: c.z, stop: 2 }; return true; }
  for (const c of ['pe', 'ru']) g.moveChest(p.id, c, rich ? -1e6 : 1e6);
  if (rich) a.carry = g.time + 14;
  return rich;
}
export function shop(g, p, a, my, en) {
  const s = points[p.team].shop; if (Math.hypot(p.body.x - s.x, p.body.z - s.z) > 6.8) return;
  const can = (c) => Object.entries(c).every(([k, v]) => p[k] >= v);
  const tryBuy = (id, cost) => { if (can(cost)) { g.buy(p.id, id, p.ai.et); return true; } return false; };
  if (!hasHuman(g, p)) {
    if (g.map === 'ffa' && ffaSiege(g, p, a, my)) return;
    if (p.ru >= (a.save || 5)) { const L = g.siege, opts = Object.keys(L).map((k) => [k, L[k].cost.ru]).filter((o) => o[1] <= p.ru).sort((x, y) => y[1] - x[1]), o = Math.random() < 0.5 ? opts[0] : opts[Math.floor(Math.random() * opts.length)]; if (o && tryBuy(o[0], { ru: o[1] })) { a.save = Math.random() < 0.2 ? 36 : 5; return; } }
    const ks = blessings(g, my, p.pe), k = ks[Math.floor(Math.random() * ks.length)]; if (k && tryBuy(k, { pe: TEAMUP[k].cost[my.up[k]] })) return;
  }
  if (p.hp < 95 && p.con.haggis < 2 && tryBuy('haggis', { fe: 18 })) return;
  if (!p.pick && tryBuy('pick1', { fe: 60 })) return;
  if (p.pick === 1 && tryBuy('pick2', { au: 22 })) return;
  if (p.wep === 0 && tryBuy('sword1', { fe: 45 })) return;
  if (p.arm === 0 && tryBuy('armor1', { fe: 50 })) return;
  if (p.arm === 1 && tryBuy('armor2', { fe: 120 })) return;
  if (p.wep === 1 && tryBuy('axe', { fe: 95 })) return;
  if (p.sh === 0 && p.arm && tryBuy('shield1', { fe: 55 })) return;
  if (!p.rng && a.seed > 0.5 && tryBuy('bow', { au: 10 })) return;
  if (p.arm >= 2 && p.arm < 4 && tryBuy('armor4', { au: 80 })) return;
  if (p.wep < 4 && p.arm === 4 && tryBuy('warhammer', { au: 70 })) return;
  if (p.con.bomb < (p.arm >= 2 ? 2 : 4) && tryBuy('bomb', { au: 7 })) return;
  if (p.con.haggis < 1) tryBuy('haggis', { fe: 18 });
}
