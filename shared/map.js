// World geometry shared by the server simulation and the client.
// Local castle coordinates: x across, d = metres behind the outer face of the front wall
// (d < 0 is towards the battlefield). World z = sign * (G + d).
//
// There are two maps. 'duel' is the original glen with two castles facing each other. 'ffa' is the free-for-all glen: four castles round a
// crossroads with an isle in every corner. Everything below that can differ (G, castles, points, ...) belongs to the map in use; useMap() swaps
// it. The server runs matches of both kinds side by side, so each Game selects its own map before it does anything.
export let FFA = false;
export let G = 70;
export const WALL_Y = 10;
export const TEAM_SIGN = [1, -1]; // 0 = red (+z), 1 = blue (-z)
/** How many quarter turns each castle is rotated from the first, which lies towards +z. Going round: +z, +x, -z, -x. */
export let ROT = [0, 2];
export const toZ = (t, d) => TEAM_SIGN[t] * (G + d); // two-castle map only
export const toD = (t, z) => TEAM_SIGN[t] * z - G;
/** Local castle coordinates of a world point: how far across (as its defenders' plan has it), and how deep. */
export const acrossOf = (t, x, z) => { const r = ROT[t]; return r === 0 ? x : r === 2 ? -x : r === 1 ? -z : z; };
export const depthOf = (t, x, z) => { const r = ROT[t]; return (r === 0 ? z : r === 2 ? -z : r === 1 ? x : -x) - G; };
/** Turn a direction (or, with G added to d, a place) from a castle's plan into the world. */
export const turn = (t, lx, D) => { const r = ROT[t]; return r === 0 ? [lx, D] : r === 2 ? [-lx, -D] : r === 1 ? [D, -lx] : [-D, lx]; };
export const toWorld = (t, lx, d) => turn(t, lx, G + d);
/** Yaw of someone looking out of castle t's front gate. */
export const faceOut = (t) => ROT[t] * Math.PI / 2;
/** Whose side of the map is this? */
export const sectorOf = (x, z) => (FFA ? (Math.abs(z) >= Math.abs(x) ? (z > 0 ? 0 : 2) : x > 0 ? 1 : 3) : z > 0 ? 0 : 1);
export const ISLE_X = 98, ISLE_R = 21;
const CORNER = 88, LOCH = [41, 33]; // free-for-all: isle centres at (+-88, +-88), and where their lochs begin and reach full depth

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

/** Free-for-all ground: four moated castles, a loch with an isle in each corner and a causeway to it along the diagonal. */
function terrainF(x, z) {
  const ax = Math.abs(x), az = Math.abs(z), D = Math.max(ax, az), L = Math.min(ax, az), d = D - G;
  const q = Math.max(L - 42, Math.max(-10 - d, d - 90));
  if (q > 0 && q < 10) return -2.7 * clamp(Math.min(q, 10 - q) / 1.3, 0, 1);
  let h = smooth(62, 50, D) * (0.45 * Math.sin(x * 0.085 + 1.3) * Math.cos(z * 0.07) + 0.25 * Math.sin(x * 0.19 - z * 0.13)); if (d >= -20 && q <= 0) h = 0;
  const r = Math.hypot(ax - CORNER, az - CORNER);
  if (r < LOCH[0]) {
    h = lerp(h, -3.4, smooth(LOCH[0], LOCH[1], r)); if (r < 34) h = Math.max(h, lerp(0.7, -3.4, smooth(ISLE_R, ISLE_R + 8, r)));
    const u = (ax + az) * Math.SQRT1_2, w = Math.abs(ax - az) * Math.SQRT1_2; if (u < 106 && w < 4) h = Math.max(h, lerp(0.45 * smooth(82, 86, u), -3.4, smooth(2.9, 3.8, w)));
  }
  return h;
}
/** Terrain height (no buildings). */
export function terrain(x, z) {
  if (FFA) return terrainF(x, z);
  const ax = Math.abs(x), az = Math.abs(z);
  const d = az - G;
  // moat ring
  const q = Math.max(ax - 42, Math.max(-10 - d, d - 90));
  if (q > 0 && q < 10) return -2.7 * clamp(Math.min(q, 10 - q) / 1.3, 0, 1);
  let h = 0;
  if (d < -20) {
    const m = smooth(50, 42, az) * smooth(52, 42, ax);
    h = m * (0.45 * Math.sin(x * 0.085 + 1.3) * Math.cos(z * 0.07) + 0.25 * Math.sin(x * 0.19 - z * 0.13));
  }
  // lochs on both flanks, each holding an isle
  const lochZ = smooth(64, 58, az);
  const t = smooth(55, 64, ax) * lochZ;
  h = lerp(h, -3.4, t);
  const r = Math.hypot(ax - ISLE_X, z);
  if (r < 34) h = Math.max(h, lerp(0.7, -3.4, smooth(ISLE_R, ISLE_R + 8, r)));
  return h;
}
export const inMoat = (x, z) => terrain(x, z) < -0.7;
export const WATER_LOCH = -1.1, WATER_MOAT = -0.9;

// ---------- static colliders ----------
// box {x0,x1,y0,y1,z0,z1}; cyl {cyl,x,z,r,y0,y1}; ring {ring,x,z,r0,r1,y0,y1,doors}; helix {helix,...}
export const STAIR_R = 3.6, STAIR_TURNS = 1.5;
// the back curtain wall; the throne room stands behind it
export const BACK = [44.5, 49.5];
// [x, d, side]: one spiral stair halfway along each side wall, opening on to the wall walk on that side
export const STAIRS = [[-23, 24.75, -1], [23, 24.75, 1]];
// cannon mounts: the front pair at the front edge of their towers on the gate side, the back pair at the courtyard edge. Each turns through
// 180 degrees; the front pair's half-circle leans a little (tilt) toward the gate, so the ground right before it stays covered
export const CANNON = { x: 31.6, d: -5, x2: 33.7, d2: 48.6, tilt: 0.23 };
// the clan chest stands against the end of the merchant's counter, its front to the middle of the courtyard
export const CHEST = { x: 10.5, d: 30.1 };
// the stone that holds Excalibur comes up on the cross road, on one side of the middle or the other
export const SWORD_X = [-30, 30];
export const swordBox = (x, z = 0) => ({ x0: x - 0.95, x1: x + 0.95, z0: z - 0.95, z1: z + 0.95, y0: -1, y1: terrain(x, z) + 1.3 });
/** Every place the stone can rise on the map in use. */
export let SWORDS = SWORD_X.map((x) => [x, 0]);
export const BUTTRESS_D = [15, 30];
export let castles = [];
export let midStatics = [];
export let points = [];

function buildCastle(t) {
  // The plan is drawn once and turned half a circle for the other team, so "left" means the same to both.
  const list = [];
  const box = (x0, x1, d0, d1, y0, y1, tag) => {
    list.push({ ...span(x0, x1, d0, d1), y0, y1, tag });
  };
  const span = (x0, x1, d0, d1) => { const [a, b] = toWorld(t, x0, d0), [c, e] = toWorld(t, x1, d1); return { x0: Math.min(a, c), x1: Math.max(a, c), z0: Math.min(b, e), z1: Math.max(b, e) }; };
  const spot = (x, d) => { const [a, b] = toWorld(t, x, d); return { x: a, z: b }; };
  const cyl = (x, d, r, y0, y1, tag) => list.push({ cyl: 1, ...spot(x, d), r, y0, y1, tag });
  const ang = (dx, dd) => { const [a, b] = turn(t, dx, dd); return Math.atan2(b, a); };
  const ring = (x, d, r0, r1, y0, y1, doors, tag) =>
    list.push({ ring: 1, ...spot(x, d), r0, r1, y0, y1, tag, doors: doors.map(o => ({ a: ang(o.dx, o.dd), half: o.half, y0: o.y0, y1: o.y1 })) });
  const B0 = BACK[0], B1 = BACK[1];

  // curtain wall round a square courtyard
  box(-32, -4, 0, 5, 0, WALL_Y, 'wall'); box(4, 32, 0, 5, 0, WALL_Y, 'wall');
  box(-4, 4, 0, 5, 7, WALL_Y, 'wall');
  box(-32, -27, 5, B0, 0, WALL_Y, 'wall'); box(27, 32, 5, B0, 0, WALL_Y, 'wall');
  box(-32, -3.5, B0, B1, 0, WALL_Y, 'wall'); box(3.5, 32, B0, B1, 0, WALL_Y, 'wall');
  box(-3.5, 3.5, B0, B1, 6.5, WALL_Y, 'wall');
  // buttresses
  for (const x of [-12.7, 12.7]) box(x - 1, x + 1, -0.8, 0, 0, 6.9, 'buttress');
  for (const d of BUTTRESS_D) { box(-32.96, -32, d - 1, d + 1, 0, 6.6, 'buttress'); box(32, 32.96, d - 1, d + 1, 0, 6.6, 'buttress'); }
  // parapets
  const p1 = WALL_Y + 1.1, S1 = STAIRS[0][1], S2 = STAIRS[1][1];
  box(-29, 29, 0, 0.5, WALL_Y, p1, 'par'); box(-29, -15, B1 - 0.5, B1, WALL_Y, p1, 'par'); box(15, 29, B1 - 0.5, B1, WALL_Y, p1, 'par');
  box(-32, -31.5, 2, B1 - 2, WALL_Y, p1, 'par'); box(31.5, 32, 2, B1 - 2, WALL_Y, p1, 'par');
  box(-27, 27, 4.5, 5, WALL_Y, p1, 'par'); box(-27, 27, B0, B0 + 0.5, WALL_Y, p1, 'par');
  box(-5, 5, B0, B0 + 0.5, p1, 13, 'gable');
  box(-27.5, -27, 5, S1 - 1.7, WALL_Y, p1, 'par'); box(-27.5, -27, S1 + 1.7, B0, WALL_Y, p1, 'par');
  box(27, 27.5, 5, S2 - 1.7, WALL_Y, p1, 'par'); box(27, 27.5, S2 + 1.7, B0, WALL_Y, p1, 'par');
  // a round tower with a cannon on every corner, each reached by steps off the wall walk
  for (const sx of [-1, 1]) for (const back of [0, 1]) {
    const d = back ? B1 + 2 : -2, dd = back ? -3.6 : 3.6;
    cyl(34 * sx, d, 6, 0, 12.5, 'tower');
    ring(34 * sx, d, 5.4, 6, 12.5, 13.6, [{ dx: -sx * 5, dd, half: 0.3, y0: 12.4, y1: 15 }], 'towerpar');
    const e0 = back ? B1 - 2.4 : 0.5;
    for (let i = 0; i < 10; i++) {
      const a = 23.4 + i * 0.6, b = i === 9 ? 30 : a + 0.6;
      box(a * sx, b * sx, e0, e0 + 1.9, WALL_Y, WALL_Y + 0.25 * (i + 1), 'step');
    }
    cyl((back ? CANNON.x2 : CANNON.x) * sx, back ? CANNON.d2 : CANNON.d, 1.5, 12.5, 13.5, 'cannonbase');
  }
  for (const sx of [-1, 1]) cyl(8 * sx, -1, 3.5, 0, 14, 'pillar');
  // spiral stair towers: one in the middle of each side wall
  for (const [x, d, side] of STAIRS) {
    ring(x, d, STAIR_R, 4.2, 0, 14, [
      { dx: -side, dd: 0, half: 0.4, y0: 0, y1: 3.3 },
      { dx: side, dd: 0, half: 0.42, y0: 9.4, y1: 13.2 }], 'stair');
    cyl(x, d, 0.55, 0, 14, 'newel');
    list.push({ helix: 1, ...spot(x, d), r0: 0.5, r1: 4.25, a0: ang(-side, 0), dir: 1, pitch: WALL_Y / STAIR_TURNS, total: STAIR_TURNS * Math.PI * 2, y0: 0, tag: 'helix' });
  }
  // throne room, built out behind the back wall
  box(-15, -13.5, B1, 75, 0, 12, 'keep'); box(13.5, 15, B1, 75, 0, 12, 'keep');
  box(-15, 15, 48, B1, WALL_Y, 12, 'keep');
  box(-13.5, 13.5, 73.5, 75, 0, 12, 'keep');
  box(-13.5, 13.5, B1, 73.5, 11.2, 12, 'roof');
  const k1 = 13.1;
  box(-15, -2.2, 48, 48.5, 12, k1, 'par'); box(2.2, 15, 48, 48.5, 12, k1, 'par'); box(-15, -14.5, 48.5, 75, 12, k1, 'par'); box(14.5, 15, 48.5, 75, 12, k1, 'par');
  box(-11, 11, 74.5, 75, 12, k1, 'par');
  for (let i = 0; i < 7; i++) box(-2.2, 2.2, 45.9 + i * 0.3, 48, WALL_Y + 0.25 * i, WALL_Y + 0.25 * (i + 1), 'step');
  for (const sx of [-1, 1]) {
    cyl(15 * sx, 73, 4, 0, 18, 'keeptower');
    for (const d of [55, 62, 69]) cyl(8.2 * sx, d, 0.6, 0, 11.2, 'column');
  }
  // throne dais
  box(-5, 5, 65.5, 73.5, 0, 0.3, 'dais'); box(-4, 4, 66.6, 73.5, 0.3, 0.6, 'dais'); box(-3, 3, 67.7, 73.5, 0.6, 0.9, 'dais');
  // courtyard props
  box(CHEST.x - 0.85, CHEST.x + 0.85, CHEST.d - 1.4, CHEST.d + 1.4, 0, 1.4, 'chest');
  box(12, 17, 29, 32, 0, 1.15, 'stall'); box(-17.2, -13.6, 29.2, 32.2, 0, 1.0, 'forge');
  box(-19.6, -17.4, 28.8, 32.6, 0, 4.5, 'chimney');
  cyl(13, 10.5, 1.4, 0, 1.0, 'well');
  // bridge and its low walls
  box(-4.4, 4.4, -21.2, -8.8, -0.6, 0.12, 'bridge');
  box(-4.6, -4.1, -20.6, -9.6, 0, 1.0, 'bridgewall'); box(4.1, 4.6, -20.6, -9.6, 0, 1.0, 'bridgewall');

  castles[t] = list;
  const at = (x, d, y) => { const p = spot(x, d); return y === undefined ? p : { x: p.x, y, z: p.z }; };
  points[t] = {
    chest: at(CHEST.x - 1.5, CHEST.d), merchant: at(14.5, 33), shop: at(14.5, 28), forge: at(-13.2, 27.6), spawn: at(0, 62.5),
    gates: [{ ...span(-4, 4, 1.6, 2.8), y0: 0, y1: 7, ...at(0, 1.6), team: t, gate: 0 }, { ...span(-3.5, 3.5, 48.3, 49.2), y0: 0, y1: 6.5, ...at(0, 48.3), team: t, gate: 1 }],
    throne: at(0, 70.3, 0.9),
    // 0 front left, 1 front right, 2 back left, 3 back right, as the defenders see it
    cannons: [at(-CANNON.x, CANNON.d, 13.5), at(CANNON.x, CANNON.d, 13.5), at(-CANNON.x2, CANNON.d2, 13.5), at(CANNON.x2, CANNON.d2, 13.5)],
    pillars: [at(-8, -1, 14), at(8, -1, 14)],
  };
}

/** The isles of the map in use: what grows there (pe or ru), where, and how the stone ring is turned so its opening meets the causeway. */
export let ISLES = [];
// causeways, isle stones
export let STONES = []; // one ring for each isle
export let ROCKS = [];
/** A ring of nine standing stones round (0, 0), open towards whoever walks up the causeway. i: 0 pearls, 1 runes */
function ringOf(i) {
  const sx = i ? 1 : -1, n = 9, L = [];
  for (let k = 0; k < n; k++) {
    const a = (k + 0.5) / n * Math.PI * 2, R = 16.5;
    if (Math.cos(a) * -sx > 0.93) continue;
    L.push({ cyl: 1, x: Math.cos(a) * R, z: Math.sin(a) * R, r: i ? 1.0 : 0.9, y0: -1, y1: 0.7 + (i ? 4.6 : 2.2) + (k % 3) * 0.7, tag: 'stone', k, a });
  }
  return L;
}
function buildDuel() {
  FFA = false; G = 70; ROT = [0, 2]; castles = []; points = []; midStatics = []; STONES = []; SWORDS = SWORD_X.map((x) => [x, 0]);
  buildCastle(0); buildCastle(1);
  ISLES = [{ kind: 0, x: -ISLE_X, z: 0, turn: 0 }, { kind: 1, x: ISLE_X, z: 0, turn: 0 }];
  for (const I of ISLES) {
    const sx = Math.sign(I.x); midStatics.push({ x0: Math.min(sx * 53, sx * 80), x1: Math.max(sx * 53, sx * 80), z0: -2.6, z1: 2.6, y0: -0.5, y1: 0.45, tag: 'causeway' });
    STONES.push(ringOf(I.kind).map((s) => ({ ...s, x: sx * ISLE_X + s.x }))); midStatics.push(...STONES.at(-1), { cyl: 1, x: sx * ISLE_X, z: 0, r: 2.1, y0: 0, y1: 1.5, tag: 'altar' });
  }
  // cover on the battlefield (kept off the minion lane)
  ROCKS = [[-24, 14, 2.4], [24, -14, 2.4], [-33, -20, 3], [33, 20, 3], [20, 26, 1.8], [-20, -26, 1.8], [40, -6, 2.2], [-40, 6, 2.2]];
  for (const [x, z, r] of ROCKS) midStatics.push({ cyl: 1, x, z, r: r * 0.85, y0: -1, y1: r * 0.95, tag: 'rock' });
}
function buildFfa() {
  FFA = true; G = 88; ROT = [0, 1, 2, 3]; castles = []; points = []; midStatics = []; STONES = []; SWORDS = [[30, 30], [30, -30], [-30, -30], [-30, 30]];
  for (let t = 0; t < 4; t++) buildCastle(t);
  // pearls and runes take turns round the glen, so every castle has one of each beside it, pearls always on the same hand
  ISLES = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([sx, sz], i) => ({ kind: i % 2, x: sx * CORNER, z: sz * CORNER, turn: i % 2 ? Math.atan2(-sz, sx) : Math.atan2(sz, -sx) }));
  for (const I of ISLES) {
    const c = Math.cos(I.turn), n = Math.sin(I.turn);
    STONES.push(ringOf(I.kind).map((s) => ({ ...s, lx: s.x, lz: s.z, x: I.x + s.x * c + s.z * n, z: I.z - s.x * n + s.z * c }))); midStatics.push(...STONES.at(-1), { cyl: 1, x: I.x, z: I.z, r: 2.1, y0: 0, y1: 1.5, tag: 'altar' });
  }
  // the same cover in front of every castle, off the roads
  ROCKS = [0, 1, 2, 3].flatMap((t) => [[-27, 53, 2.6], [26, 55, 2.1], [16, 29, 1.9]].map(([x, z, r]) => [...turn(t, x, z), r]));
  for (const [x, z, r] of ROCKS) midStatics.push({ cyl: 1, x, z, r: r * 0.85, y0: -1, y1: r * 0.95, tag: 'rock' });
}
const MAPS = {}; let inUse = '';
/** Select the map everything in this file talks about: 'duel' or 'ffa'. Cheap once each has been built. */
export function useMap(id) {
  if (inUse === id) return; inUse = id;
  if (!MAPS[id]) { (id === 'ffa' ? buildFfa : buildDuel)(); MAPS[id] = { FFA, G, ROT, castles, points, midStatics, STONES, SWORDS, ISLES, ROCKS }; return; }
  ({ FFA, G, ROT, castles, points, midStatics, STONES, SWORDS, ISLES, ROCKS } = MAPS[id]);
}
useMap('duel');

export function staticsNear(z, x) {
  if (FFA) { const ax = Math.abs(x), az = Math.abs(z); return Math.max(ax, az) > G - 26 && Math.min(ax, az) < 60 ? castles[sectorOf(x, z)] : midStatics; }
  if (z > 44) return castles[0];
  if (z < -44) return castles[1];
  return midStatics;
}

/** Nobody gets round the back: invisible walls run from the front corner towers out to the hills, and along the outside of the side and back walls. */
export const BARRIER_D = -4;
function clampFlanks(e) {
  const t = sectorOf(e.x, e.z), d = depthOf(t, e.x, e.z), lx = acrossOf(t, e.x, e.z), ax = Math.abs(lx); if (d <= BARRIER_D) return;
  // where one may be past that line: the castle itself, its corner towers, and the throne room
  const spots = [[Math.min(ax, 31.6), Math.min(d, 49.2)], [Math.min(ax, 14.9), Math.min(d, 74.9)]];
  for (const c of [-2, BACK[1] + 2]) { const dx = ax - 34, dd = d - c, l = Math.hypot(dx, dd) || 1, k = Math.min(1, 5.8 / l); spots.push([34 + dx * k, c + dd * k]); }
  if (FFA) { const dx = ax - CORNER, l = Math.hypot(dx, d + G - CORNER) || 1, k = Math.min(1, 30 / l); spots.push([CORNER + dx * k, CORNER - G + (d + G - CORNER) * k]); } // the isles reach back past the line
  spots.push([ax, BARRIER_D]);
  let best = null, bd = 1e-6;
  for (const p of spots) { const q = (p[0] - ax) ** 2 + (p[1] - d) ** 2; if (q < 1e-6) return; if (!best || q < bd) { bd = q; best = p; } }
  if (FFA) [e.x, e.z] = toWorld(t, Math.sign(lx || 1) * best[0], best[1]); else { e.x = Math.sign(e.x || 1) * best[0]; e.z = toZ(t, best[1]); }
}
/** Keep anything that walks inside the playable glen. */
export function clampWorld(e) {
  clampFlanks(e); if (FFA) return;
  const az = Math.abs(e.z);
  if (Math.abs(e.x) > 57) {
    if (az > 60) { if (az - 60 < Math.abs(e.x) - 57) e.z = Math.sign(e.z) * 60; else e.x = Math.sign(e.x) * 57; }
    e.x = clamp(e.x, -128, 128);
  }
  e.z = clamp(e.z, -173, 173);
}

/** Which enclosed area is a point in? 0 = open field, then one number for each courtyard, then one for each throne hall. */
export function zoneOf(x, z) {
  const t = sectorOf(x, z), d = depthOf(t, x, z), ax = Math.abs(acrossOf(t, x, z));
  if (d > 48.8) return d < 74 && ax < 14 ? 1 + ROT.length + t : 0;
  return d < 2.2 || ax > 29 ? 0 : 1 + t;
}
