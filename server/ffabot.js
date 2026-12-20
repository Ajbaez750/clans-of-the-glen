// How bots find their way and choose their fights in a free-for-all. Combat and shopping are shared with the two-clan game (bot.js).
import { points, toWorld, depthOf, acrossOf, sectorOf, ISLES } from '../shared/map.js';
import { UNIT } from '../shared/items.js';
import { banking, shop } from './bot.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), NECK = 59, SHORE = 75; // along the diagonal: where the causeway leaves the field, and where it meets the isle
export function ffaRegion(x, z) {
  const t = sectorOf(x, z); if (depthOf(t, x, z) > -22 && Math.abs(acrossOf(t, x, z)) < 44) return 'c' + t;
  for (let i = 0; i < 4; i++) if (Math.hypot(x - ISLES[i].x, z - ISLES[i].z) < 40) return 'i' + i;
  return 'm';
}
const neck = (x, z, k = NECK) => [Math.sign(x || 1) * k, Math.sign(z || 1) * k];
export function ffaRoute(g, p, x, z) {
  const b = p.body, here = ffaRegion(b.x, b.z), there = ffaRegion(x, z);
  if (here[0] === 'c') {
    const t = +here[1], d = depthOf(t, b.x, b.z), ax = Math.abs(acrossOf(t, b.x, b.z)), W = (lx, q) => toWorld(t, lx, q);
    if (here === there) { const to = depthOf(t, x, z); if (d > 44 && to < 44) return d > 50.5 && ax > 2.4 ? W(0, 51.5) : W(0, 41); if (d < 49 && to > 49 && ax > 2.4) return W(0, Math.min(d, 41)); return [x, z]; }
    if (d > 43.5 && ax < 14) return ax > 2.4 && d > 50.5 ? W(0, 51.5) : W(0, 41);
    if (d > 5.5) return ax > 2.2 || d > 14 ? W(0, ax > 9 && d > 16 ? Math.max(14, d - 3) : 7) : W(0, -2);
    return ax > 2.8 && d < -5 && d > -9 ? W(0, -7) : W(0, -24);
  }
  if (here[0] === 'i') { if (here === there) return [x, z]; const off = Math.abs(Math.abs(b.x) - Math.abs(b.z)) * 0.707; return off > 1.8 && Math.abs(b.x) + Math.abs(b.z) > 2 * SHORE - 4 ? neck(b.x, b.z, SHORE) : neck(b.x, b.z, NECK - 1); }
  if (Math.max(Math.abs(b.x), Math.abs(b.z)) > 66) return neck(b.x, b.z, NECK - 3); // in the gap between two moats: back to the field first
  if (there[0] === 'i') { const I = ISLES[+there[1]], [nx, nz] = neck(I.x, I.z); return Math.hypot(b.x - nx, b.z - nz) < 2.5 || (Math.abs(b.x) > NECK && Math.abs(Math.abs(b.x) - Math.abs(b.z)) < 2.5) ? neck(I.x, I.z, SHORE) : [nx, nz]; }
  if (there[0] === 'c') { const t = +there[1], d = depthOf(t, b.x, b.z), ax = Math.abs(acrossOf(t, b.x, b.z)); return d < -24 ? (ax > 8 && d > -34 ? toWorld(t, 0, -30) : toWorld(t, 0, -22.5)) : toWorld(t, 0, d < 5 ? 8 : 10); }
  return [x, z];
}
/** Who this bot is after. Kept for a couple of minutes, then weighed again: a weakened castle draws more attackers, and some of it is whim. */
export function rivalOf(g, p) {
  const a = p.ai; if (a.et !== undefined && !g.teams[a.et].out && (g.time < a.etT || (p.alive && a.mode === 'push' && depthOf(a.et, p.body.x, p.body.z) > -50 && Math.abs(acrossOf(a.et, p.body.x, p.body.z)) < 40))) return a.et; // never turns back at the gate
  let best = -1, top = -1e9; for (const T of g.living(p.team)) { const left = (T.gates[0].hp / T.gates[0].max + T.gates[1].hp / T.gates[1].max + T.throne.hp / T.throne.max) / 3, s = Math.random() * 1.3 - left; if (s > top) { top = s; best = T.t; } }
  a.et = best < 0 ? (p.team + 1) % 4 : best; a.etT = g.time + 100 + Math.random() * 80; return a.et;
}
/** Siege engines cost gold here and the Iron Giant iron, so a bot spends its savings on them once it is well armed itself. */
export function ffaSiege(g, p, a, my) {
  if (g.time < (a.sgT || 0)) return false; a.sgT = g.time + 4; const have = (c) => p[c] + my.chest[c], k = have('fe') >= 560 ? 'irongiant' : p.wep && p.arm >= 2 && have('au') >= 150 ? (Math.random() < 0.5 ? 'catapult' : 'ram') : null;
  return !!k && g.buy(p.id, k, a.et) === null;
}
export function ffaDecide(g, p, a, my, en, home) {
  a.dash = false; const now = g.time, P = points[p.team], b = p.body, et = en.t, to = (x, d, o) => { const [X, Z] = toWorld(et, x, d); a.goal = { x: X, z: Z, ...o }; }, own = (x, d, o) => { const [X, Z] = toWorld(p.team, x, d); a.goal = { x: X, z: Z, ...o }; };
  if (home && p.alive) shop(g, p, a, my, en);
  const near = g.units.filter((u) => u.team !== p.team && u.type !== UNIT.GUARD && !g.ghost(u) && sectorOf(u.x, u.z) === p.team && depthOf(p.team, u.x, u.z) > -12), thieves = [...g.players.values()].some((q) => q.team !== p.team && q.alive && sectorOf(q.body.x, q.body.z) === p.team && Math.abs(acrossOf(p.team, q.body.x, q.body.z)) < 34 && depthOf(p.team, q.body.x, q.body.z) > -8), defend = near.length > 3 || near.some((u) => u.type >= 2) || thieves;
  const lying = (i) => g.pickups.filter((k) => Math.hypot(k.x - ISLES[i].x, k.z - ISLES[i].z) < 24).length, mine = [0, 1, 2, 3].filter((i) => depthOf(p.team, ISLES[i].x, ISLES[i].z) > -10), evs = mine.filter((i) => g.gens[i].on || lying(i) >= 3);
  if (a.mode === 'gather' && now > a.until + (p.hp < 60 ? 14 : 0)) a.mode = 'push';
  if (evs.length && !(now > g.winterAt * 60 && en.gates[0].hp <= 0) && a.mode !== 'event' && p.hp > 80 && now > (a.evSkip || 0)) { a.evSkip = now + 75; if (Math.random() < (now > 1500 ? 0.2 : 0.7)) { a.mode = 'event'; a.ev = evs[Math.floor(Math.random() * evs.length)]; } }
  if (a.mode === 'event' && (a.ev === undefined || (!g.gens[a.ev].on && !lying(a.ev)))) { a.mode = 'gather'; a.until = now + 20; }
  const sw = g.sword;
  if (sw.st === 2 && a.mode !== 'sword' && p.alive && p.wep !== 4 && p.hp > 90 && now > (a.swSkip || 0)) { a.swSkip = now + 35; if (Math.random() < 0.55) a.mode = 'sword'; }
  if (a.mode === 'sword' && (sw.st !== 2 || p.hp < 45)) { a.mode = 'gather'; a.until = now + 15; a.swSkip = now + 35; }
  if (!p.alive) { a.mode = 'gather'; a.until = now + 12 + a.seed * 10; }
  if (a.mode === 'push' && home && (p.pick ? p.fe < 60 && p.wep === 0 : p.fe < 75) && now > 60 && a.life !== p.d && Math.random() < 0.08) { a.life = p.d; a.mode = 'gather'; a.until = now + 15; }
  if (a.mode === 'sword') { a.goal = { x: sw.x - Math.sign(sw.x) * 1.2, z: sw.z - Math.sign(sw.z) * 1.2, stop: 0.6 }; return; }
  if (defend && a.mode !== 'event' && (home || a.seed < (now > 1500 ? 0.3 : 0.55)) && !(en.gates[0].hp <= 0 && my.gates[0].hp > 0)) { own(0, my.gates[0].hp > 0 ? -6 : my.gates[1].hp > 0 ? 30 : 58, { stop: 3 }); if (a.mode === 'push') return; }
  if (a.mode === 'event') {
    const I = ISLES[a.ev]; let best = null, bd = 1e9; for (const k of g.pickups) if (Math.hypot(k.x - I.x, k.z - I.z) < 24) { const d = D(k, b); if (d < bd) { bd = d; best = k; } }
    a.goal = best ? { x: best.x, z: best.z, stop: 0.2 } : { x: I.x * 0.95, z: I.z * 0.95, stop: 2 }; return;
  }
  if (a.mode === 'gather') {
    if (defend && a.seed < 0.55) return;
    if (banking(g, p, a, my)) return;
    a.flip = (a.flip || 0) + 1; if (a.flip % 34 > 27) own(12.5, 26.5, { stop: 1 }); else own(-12.2, 26.6, { stop: 1 }); return;
  }
  const here = depthOf(et, b.x, b.z); if (en.gates[0].hp <= 0 && here > -45) { a.commit = now + 2; a.dash = en.gates[1].hp <= 0 || here < 8; }
  const front = g.units.filter((u) => u.team === p.team && u.type <= 1 && u.dest === et && !u.meet).reduce((m, u) => Math.max(m, depthOf(et, u.x, u.z)), -200);
  if (en.gates[0].hp > 0) {
    const siege = g.units.find((u) => u.team === p.team && u.type >= 2 && u.type !== UNIT.GUARD && u.type !== UNIT.HOUND && u.dest === et);
    if (![...g.players.values()].some((q) => q.team === et && q.alive && q.hp > 40) && now > 150) a.commit = now + 14;
    if (siege && here < -24 && depthOf(et, siege.x, siege.z) < -20) a.goal = { x: siege.x + (a.seed - 0.5) * 8, z: siege.z, stop: 4 };
    else if ((a.commit || 0) > now || front > -16 || (here > -24 && p.hp > 50) || (now > 480 && p.hp > 100)) to((a.seed - 0.5) * 5, 0.2, { hit: 1, r: 2.4, stop: 0.7 });
    else if (front > -80) to((a.seed - 0.5) * 12, Math.min(-28, front + 2), { stop: 2.5 }); // beside the warriors bound for the same castle
    else { const m = toWorld(p.team, (a.seed - 0.5) * 10, -78); a.goal = { x: m[0], z: m[1], stop: 3 }; } // help win the middle
  } else if (en.gates[1].hp > 0) to((a.seed - 0.5) * 4, 47, { hit: 1, r: 2.4, stop: 0.7 });
  else to((a.seed - 0.5) * 3, 68, { hit: 1, r: 3.8, stop: 1 });
}
