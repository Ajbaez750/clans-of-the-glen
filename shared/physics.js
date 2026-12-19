import { terrain, staticsNear, clampWorld, WALL_Y } from './map.js';

export const STEP = 0.62, HEIGHT = 1.8, RADIUS = 0.42, GRAV = 24, JUMP = 8.6;
const TAU = Math.PI * 2;
const mod = (a) => ((a % TAU) + TAU) % TAU;
const angDiff = (a, b) => { const d = mod(a - b); return d > Math.PI ? TAU - d : d; };

function helixFloors(c, x, z, out) {
  const dx = x - c.x, dz = z - c.z, r = Math.hypot(dx, dz);
  if (r < c.r0 || r > c.r1) return false;
  const rel = mod(c.dir * (Math.atan2(dz, dx) - c.a0));
  for (let phi = rel; phi <= c.total + 0.75; phi += TAU) out.push(c.y0 + c.pitch * Math.min(phi, c.total) / TAU);
  // just before the first step the stair has not begun yet
  return true;
}
const tmp = [];
function doorOpen(c, x, z, y) {
  const a = Math.atan2(z - c.z, x - c.x);
  for (const o of c.doors) if (angDiff(a, o.a) < o.half && y >= o.y0 - 0.3 && y + 1.2 <= o.y1) return true;
  return false;
}

/** Highest surface that feet at height y could be standing on. */
export function floorAt(x, z, y, ctx, r = 0.26) {
  let best = terrain(x, z);
  const lim = y + STEP;
  const list = staticsNear(z, x);
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c.helix) {
      tmp.length = 0;
      if (helixFloors(c, x, z, tmp)) for (const h of tmp) if (h <= lim && h > best) best = h;
    } else if (c.ring) {
      if (c.y1 > lim || c.y1 <= best) continue;
      const rr = Math.hypot(x - c.x, z - c.z);
      if (rr > c.r0 && rr < c.r1 && !doorOpen(c, x, z, y)) best = c.y1;
    } else if (c.y1 <= lim && c.y1 > best) {
      if (c.cyl) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < (c.r + r) * (c.r + r)) best = c.y1; }
      else if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) best = c.y1;
    }
  }
  if (ctx && ctx.boxes) for (const c of ctx.boxes)
    if (c.y1 <= lim && c.y1 > best && x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) best = c.y1;
  return best;
}

function pushBox(e, c, R) {
  if (e.y + STEP >= c.y1 || e.y + HEIGHT <= c.y0) return;
  const px = Math.max(c.x0, Math.min(e.x, c.x1)), pz = Math.max(c.z0, Math.min(e.z, c.z1));
  let dx = e.x - px, dz = e.z - pz; const d2 = dx * dx + dz * dz;
  if (d2 >= R * R) return;
  if (d2 > 1e-8) { const d = Math.sqrt(d2); e.x = px + dx / d * R; e.z = pz + dz / d * R; }
  else {
    const a = e.x - c.x0, b = c.x1 - e.x, f = e.z - c.z0, g = c.z1 - e.z, m = Math.min(a, b, f, g);
    if (m === a) e.x = c.x0 - R; else if (m === b) e.x = c.x1 + R; else if (m === f) e.z = c.z0 - R; else e.z = c.z1 + R;
  }
}
function pushOut(e, ctx, R) {
  const list = staticsNear(e.z, e.x);
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c.helix) continue;
    if (c.cyl) {
      if (e.y + STEP >= c.y1 || e.y + HEIGHT <= c.y0) continue;
      const dx = e.x - c.x, dz = e.z - c.z, rr = c.r + R, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1e-4; e.x = c.x + dx / d * rr; e.z = c.z + dz / d * rr; }
    } else if (c.ring) {
      if (e.y + STEP >= c.y1 || e.y + HEIGHT <= c.y0) continue;
      const dx = e.x - c.x, dz = e.z - c.z, d = Math.hypot(dx, dz) || 1e-4;
      if (d < c.r0 - R || d > c.r1 + R) continue;
      if (doorOpen(c, e.x, e.z, e.y)) continue;
      const to = d < (c.r0 + c.r1) / 2 ? c.r0 - R : c.r1 + R;
      e.x = c.x + dx / d * to; e.z = c.z + dz / d * to;
    } else pushBox(e, c, R);
  }
  if (ctx && ctx.boxes) for (const c of ctx.boxes) pushBox(e, c, R);
}
/** A spiral flight descending over your head should stop you, not teleport you. */
function helixBlocked(e) {
  for (const c of staticsNear(e.z, e.x)) if (c.helix) {
    tmp.length = 0;
    if (helixFloors(c, e.x, e.z, tmp)) for (const h of tmp) if (h > e.y + STEP && h < e.y + 1.65) return true;
  }
  return false;
}
function ceilingAt(x, z, y0, y1) {
  let best = Infinity;
  for (const c of staticsNear(z, x)) {
    if (c.helix) { tmp.length = 0; if (helixFloors(c, x, z, tmp)) for (const h of tmp) if (h - 0.3 >= y0 - 0.2 && h - 0.3 < y1 && h - 0.3 < best) best = h - 0.3; continue; }
    if (c.ring || c.y0 < y0 - 0.2 || c.y0 >= y1 || c.y0 >= best) continue;
    if (c.cyl) { if (Math.hypot(x - c.x, z - c.z) < c.r) best = c.y0; }
    else if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) best = c.y0;
  }
  return best;
}

export function ladderFor(e, ctx) {
  if (!ctx || !ctx.ladders) return null;
  for (const l of ctx.ladders) {
    const dx = e.x - l.x, dz = e.z - l.z;
    const out = dx * l.nx + dz * l.nz, side = Math.abs(dx * l.nz - dz * l.nx);
    if (side < 0.95 && out > -0.9 && out < 1.15 && e.y < WALL_Y + 1.35 && e.y > -1) return l;
  }
  return null;
}

/** Moves e by its velocity with full collision. */
export function moveBody(e, dt, ctx) {
  const sp = Math.hypot(e.vx, e.vz) * dt;
  const n = Math.max(1, Math.min(8, Math.ceil(sp / 0.35)));
  for (let k = 0; k < n; k++) {
    const ox = e.x, oz = e.z;
    e.x += e.vx * dt / n; e.z += e.vz * dt / n;
    pushOut(e, ctx, RADIUS); pushOut(e, ctx, RADIUS);
    if (helixBlocked(e)) { e.x = ox; e.z = oz; }
  }
  clampWorld(e);
  if (!e.climb) e.vy -= GRAV * dt;
  if (e.vy < -40) e.vy = -40;
  const oy = e.y;
  e.y += e.vy * dt;
  if (e.vy > 0) {
    const c = ceilingAt(e.x, e.z, oy + HEIGHT, e.y + HEIGHT);
    if (c < Infinity) { e.y = Math.max(oy, c - HEIGHT); e.vy = 0; }
  }
  const f = floorAt(e.x, e.z, Math.max(oy, e.y), ctx);
  if (e.y <= f) { e.y = f; if (e.vy < 0) e.vy = 0; e.onGround = true; }
  else if (e.onGround && e.vy <= 0 && e.y - f < 0.65 && !e.climb) { e.y = f; e.vy = 0; }
  else e.onGround = false;
}

// input key bits
export const K = { JUMP: 1, SPRINT: 2, ATTACK: 4, BLOCK: 8, HEAVY: 16, USE: 32 };
export const WALK = 5.6, SPRINT_MUL = 1.45, LEAP_CD = 2.6;

/** One fixed step of player movement; identical on the server and in client prediction. */
export function stepPlayer(e, inp, dt, ctx) {
  let mx = inp.mx, mz = inp.mz;
  const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
  const sy = Math.sin(inp.yaw), cy = Math.cos(inp.yaw);
  // yaw 0 looks towards -z
  const fx = -sy, fz = -cy, rx = cy, rz = -sy;
  const wantSprint = (inp.k & K.SPRINT) && mz > 0.2 && l > 0.2 && !(inp.k & K.BLOCK);
  if (wantSprint && e.stam > 0 && !e.tired) { e.stam = Math.max(0, e.stam - 13 * dt); if (e.stam <= 0) e.tired = 1; }
  else { e.stam = Math.min(100, e.stam + ((inp.k & K.BLOCK) ? 8 : 20) * dt); if (e.stam > 25) e.tired = 0; }
  const sprinting = wantSprint && !e.tired;
  let speed = WALK * (ctx.speed || 1) * (sprinting ? SPRINT_MUL : 1);
  const blocking = (inp.k & K.BLOCK) && ctx.canBlock;
  if (blocking) speed *= 0.55;
  if (e.y < -1.0) speed *= 0.5;
  if (e.stun > 0) { e.stun = Math.max(0, e.stun - dt); speed = 0; }
  const wx = (fx * mz + rx * mx) * speed, wz = (fz * mz + rz * mx) * speed;
  e.leapCd = Math.max(0, e.leapCd - dt);
  const acc = e.leaping ? 1.2 : e.onGround ? 14 : 4.5;
  const a = Math.min(1, acc * dt);
  e.vx += (wx - e.vx) * a; e.vz += (wz - e.vz) * a;

  if (ctx.leap && (inp.k & K.BLOCK) && e.leapCd <= 0 && !(e.stun > 0)) {
    const cp = Math.cos(inp.pitch);
    e.vx = fx * 27 * Math.max(0.35, cp); e.vz = fz * 27 * Math.max(0.35, cp);
    e.vy = 10.5 + Math.max(0, Math.sin(inp.pitch)) * 8;
    e.leaping = 1; e.onGround = false; e.leapCd = LEAP_CD;
  }
  const lad = e.leaping ? null : ladderFor(e, ctx);
  e.climb = 0;
  if (lad && l > 0.1) {
    const into = -(wx * lad.nx + wz * lad.nz);
    if (into > 0.5) { e.climb = 1; e.vy = 4.6; }
    else if (into < -0.5 && e.y > 0.4 && !e.onGround) { e.climb = 1; e.vy = -4.6; }
  } else if (lad && !e.onGround && e.y > 0.3) { e.climb = 1; e.vy = 0; }
  if ((inp.k & K.JUMP) && e.onGround && !e.climb && !(e.stun > 0)) { e.vy = JUMP; e.onGround = false; }
  const was = e.leaping;
  moveBody(e, dt, ctx);
  e.landed = 0;
  if (was && e.onGround) { e.leaping = 0; e.landed = 1; }
  e.sprinting = sprinting ? 1 : 0;
}

/** Is a point inside solid scenery? Used for arrows and the camera. */
export function solidAt(x, y, z, ctx) {
  if (y < terrain(x, z)) return true;
  for (const c of staticsNear(z, x)) {
    if (c.helix) { tmp.length = 0; if (helixFloors(c, x, z, tmp)) for (const h of tmp) if (y < h && y > h - 0.3) return true; continue; }
    if (y < c.y0 || y > c.y1) continue;
    if (c.cyl) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < c.r * c.r) return true; }
    else if (c.ring) { const r = Math.hypot(x - c.x, z - c.z); if (r > c.r0 && r < c.r1 && !doorOpen(c, x, z, y - 0.9)) return true; }
    else if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) return true;
  }
  if (ctx && ctx.boxes) for (const c of ctx.boxes) if (y > c.y0 && y < c.y1 && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) return true;
  return false;
}
export const newBody = (x, y, z) => ({ x, y, z, vx: 0, vy: 0, vz: 0, onGround: true, stam: 100, tired: 0, leapCd: 0, leaping: 0, stun: 0, climb: 0, sprinting: 0, landed: 0 });
