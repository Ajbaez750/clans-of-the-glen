// Everyone who fights in the glen: figures are ten jointed parts posed procedurally.
import * as THREE from 'three';
import { Geo, toon, inked, outlineMat, TEAM, shade, mixc, GRAD, uTime } from './toon.js';

const M4 = THREE.Matrix4, V = THREE.Vector3;
const SKIN = [0xf2c39c, 0xe9b48c, 0xd69a70, 0xf6cfae], HAIR = [0xb5482a, 0x3a2a24, 0xd98a3a, 0x6b3d28, 0xe8c27a, 0x23202c];
export const HUMAN = { hip: 0.88, torso: 0.56, shX: 0.25, shY: 0.5, ua: 0.28, la: 0.27, ul: 0.43, hipX: 0.11, head: 0.6 };
const GIANT_D = { hip: 0.80, torso: 0.66, shX: 0.43, shY: 0.6, ua: 0.4, la: 0.42, ul: 0.38, hipX: 0.19, head: 0.7 };
const GOLEM_D = { hip: 0.74, torso: 0.8, shX: 0.56, shY: 0.74, ua: 0.5, la: 0.48, ul: 0.44, hipX: 0.3, hipZ: 0.14, head: 0.86 };
const TROLL_D = { hip: 0.66, torso: 0.74, shX: 0.5, shY: 0.62, ua: 0.44, la: 0.46, ul: 0.3, hipX: 0.25, head: 0.66 };

// ---------------------------------------------------------------- skeleton
const tA = new M4(), tB = new M4(), e = new THREE.Euler(), q = new THREE.Quaternion(), v1 = new V(), one = new V(1, 1, 1);
const joint = (out, parent, x, y, z, rx, ry, rz) => { out.compose(v1.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), one); return out.premultiply(parent); };
export const newPose = () => ({ y: 0, lean: 0, twist: 0, roll: 0, hx: 0, hy: 0, aL: 0, aLy: 0, aLz: 0.1, eL: 0.25, aR: 0, aRy: 0, aRz: -0.1, eR: 0.35, lL: 0, lLz: 0.04, kL: 0, lR: 0, lRz: -0.04, kR: 0, wr: 0, block: 0, bow: 0 });
export function solve(D, p, root, out) {
  const t = joint(out[0], root, 0, D.hip + p.y, 0, -p.lean, p.twist, p.roll);
  joint(out[1], t, 0, D.head, 0, p.hx + p.lean * 0.7, p.hy - p.twist * 0.7, -p.roll);
  joint(out[2], t, -D.shX, D.shY, 0, p.aL, p.aLy, -p.aLz); joint(out[3], out[2], 0, -D.ua, 0, p.eL, 0, 0);
  joint(out[4], t, D.shX, D.shY, 0, p.aR, p.aRy, -p.aRz); joint(out[5], out[4], 0, -D.ua, 0, p.eR, 0, 0);
  const h = joint(tA, root, 0, D.hip + p.y, 0, 0, p.twist * 0.25, 0);
  joint(out[6], h, -D.hipX, 0, D.hipZ || 0, p.lL, 0, -p.lLz); joint(out[7], out[6], 0, -D.ul, 0, -p.kL, 0, 0);
  joint(out[8], h, D.hipX, 0, D.hipZ || 0, p.lR, 0, -p.lRz); joint(out[9], out[8], 0, -D.ul, 0, -p.kR, 0, 0);
  return out;
}
const ease = (t) => t * t * (3 - 2 * t), clamp01 = (t) => Math.max(0, Math.min(1, t)), mix = (a, b, t) => a + (b - a) * t;
/** windup → strike → recover, returns interpolated triple */
const strike = (t, a, b, c, w = 0.2, h = 0.42) => t < w ? mix(c, a, ease(t / w)) : t < h ? mix(a, b, 1 - (1 - (t - w) / (h - w)) ** 2.4) : mix(b, c, ease((t - h) / (1 - h)));

/** s: {spd, ph, t, air, anim, at(0..1), block, sprint, climb, stun, bowHeld, pitch, heavyW} */
export function poseHuman(p, s) {
  const t = s.t, m = clamp01(s.spd / 2), run = clamp01((s.spd - 3) / 5), ph = s.ph, S = Math.sin(ph), C = Math.cos(ph), br = Math.sin(t * 1.9 + (s.seed || 0));
  p.y = m * (Math.abs(C) * 0.07 * (0.5 + run) - 0.04 - run * 0.03) + (1 - m) * br * 0.008; p.lean = 0.04 + m * (0.06 + run * 0.2); p.twist = S * 0.14 * m; p.roll = 0; p.hx = (s.pitch || 0) * 0.5; p.hy = 0;
  const L = 0.55 + run * 0.45; p.lL = S * L * m + 0.02; p.lR = -S * L * m + 0.02; p.kL = Math.max(0, -C) * (0.7 + run * 0.9) * m + 0.06; p.kR = Math.max(0, C) * (0.7 + run * 0.9) * m + 0.06; p.lLz = 0.06; p.lRz = -0.06;
  p.aL = -S * 0.6 * m + 0.1; p.aR = S * 0.55 * m + 0.25; p.aLy = 0; p.aRy = 0; p.aLz = 0.16; p.aRz = -0.16; p.eL = 0.35 + run * 0.6; p.eR = 0.45 + run * 0.4; p.wr = 0.05; p.block = 0;
  if (s.heavyW) { p.aR += 0.35; p.eR += 0.3; }
  if (s.air && !s.climb) { p.lL = 0.7; p.kL = 1.1; p.lR = -0.15; p.kR = 0.6; p.aL = 0.9; p.aLz = 0.7; p.aRz = -0.6; }
  if (s.climb) { const k = t * 9; p.aL = 2.4 + Math.sin(k) * 0.4; p.aR = 2.4 - Math.sin(k) * 0.4; p.eL = p.eR = 0.5; p.lL = 0.8 + Math.sin(k) * 0.5; p.lR = 0.8 - Math.sin(k) * 0.5; p.kL = p.kR = 1.2; p.lean = 0.1; }
  if (s.leap) { p.aR = 3.0; p.eR = 0.3; p.wr = 0.2; p.aL = 2.4; p.lL = 1.0; p.kL = 1.6; p.lR = -0.5; p.kR = 1.0; p.lean = 0.35; }
  if (s.bowHeld) { p.aL = 0.6; p.eL = 0.5; p.bow = 1; if (s.aim) { p.aL = 1.52 + (s.pitch || 0); p.eL = 0.05; p.twist = -0.55; p.hy = 0; p.aLy = 0.55; p.aR = 1.45; p.aRy = 0.2; p.eR = 1.9; p.aRz = -0.5; } } else p.bow = 0;
  if (s.block) { p.aL = 1.1; p.eL = 0.9; p.aLy = -0.5; p.block = 1; p.twist = -0.25; p.lean += 0.06; p.lL += 0.15; p.lR -= 0.2; p.kL += 0.25; p.kR += 0.3; p.y -= 0.06; p.aR = 0.5; p.eR = 1.1; }
  const a = s.anim, at = s.at;
  if (a && at < 1) {
    if (a === 1 || a === 10) { p.aR = strike(at, 1.55, 1.35, p.aR); p.aRy = strike(at, -1.35, 1.25, 0); p.eR = strike(at, 0.9, 0.08, p.eR); p.wr = strike(at, 0.7, 1, p.wr); p.twist = strike(at, -0.75, 0.65, p.twist); p.lean += strike(at, 0, 0.16, 0); p.lR += strike(at, -0.2, 0.35, 0); }
    else if (a === 2) { p.aR = strike(at, 1.45, 1.6, p.aR); p.aRy = strike(at, 1.4, -1.2, 0); p.eR = strike(at, 1.2, 0.08, p.eR); p.wr = strike(at, 0.8, 1, p.wr); p.twist = strike(at, 0.75, -0.6, p.twist); p.lean += strike(at, 0, 0.12, 0); p.lL += strike(at, 0, 0.35, 0); }
    else if (a === 3 || a === 5) { p.aR = strike(at, 3.0, 0.55, p.aR); p.eR = strike(at, 0.9, 0.12, p.eR); p.wr = strike(at, 0.1, 0.85, p.wr); p.lean += strike(at, -0.18, 0.42, 0); p.twist = strike(at, -0.3, 0.25, p.twist); if (a === 5) { p.aL = strike(at, 2.7, 0.7, p.aL); p.aLy = -0.5; p.eL = 0.5; } }
    else if (a === 4) { p.aR = strike(at, 3.3, 0.35, p.aR, 0.4, 0.55); p.aL = strike(at, 3.0, 0.6, p.aL, 0.4, 0.55); p.aLy = -0.5; p.eR = strike(at, 0.7, 0.05, p.eR, 0.4, 0.55); p.wr = strike(at, -0.2, 0.9, p.wr, 0.4, 0.55); p.lean += strike(at, -0.35, 0.65, 0, 0.4, 0.55); p.y += strike(at, 0.05, -0.18, 0, 0.4, 0.55); p.kL += strike(at, 0, 0.6, 0, 0.4, 0.55); }
    else if (a === 7) { p.aR = strike(at, 3.2, 0.8, p.aR, 0.15, 0.4); p.eR = strike(at, 1.2, 0.1, p.eR, 0.15, 0.4); p.lean += strike(at, -0.2, 0.3, 0, 0.15, 0.4); }
    else if (a === 8) { p.aR = 1.2; p.eR = 1.9 + Math.sin(at * 30) * 0.12; p.aRy = 0.5; p.hx = -0.15; }
  }
  if (s.stun) { p.lean = -0.25; p.hx = 0.5; p.roll = Math.sin(t * 9) * 0.1; p.aL = -0.4; p.aR = -0.4; p.kL = p.kR = 0.4; p.y -= 0.06; }
  return p;
}
/** The golem walks on its fists like a great ape, then rears up on its hind legs and brings both down. duck (0..1): how far it crouches under an arch. */
export function poseGolem(p, s, duck) {
  const m = clamp01(s.spd / 0.9), S = Math.sin(s.ph), C = Math.cos(s.ph), br = Math.sin(s.t * 1.1 + s.seed), L = 0.8 + duck * 0.45;
  // opposite hand and foot move together; each fist is lifted, swung and planted
  const lift = (c) => Math.max(0, c) * m; p.y = Math.abs(S) * 0.03 * m + br * 0.008 - duck * 0.2; p.lean = L + br * 0.02; p.twist = S * 0.13 * m; p.roll = S * 0.06 * m; p.hx = -0.12 + br * 0.03; p.hy = Math.sin(s.t * 0.5 + s.seed) * 0.22 * (1 - m);
  // hind legs: haunches thrust out behind, shins dropping from them, feet planted wide
  p.lL = S * 0.27 * m - 0.6 - duck * 0.6; p.lR = -S * 0.27 * m - 0.6 - duck * 0.6; p.kL = p.lL + 0.3 + (lift(-S) * 0.22 + lift(C) * 0.3); p.kR = p.lR + 0.3 + (lift(S) * 0.22 + lift(-C) * 0.3); p.lLz = 0.26 * (1 - duck * 0.7); p.lRz = -p.lLz;
  p.aL = L - 0.2 + (0.1 - S * 0.36) * m - duck * 0.95; p.aR = L - 0.2 + (0.1 + S * 0.36) * m - duck * 0.95; p.eL = 0.34 + lift(-C) * 0.5 + duck * 1.35; p.eR = 0.34 + lift(C) * 0.5 + duck * 1.35; p.aLz = 0.2; p.aRz = -0.2; p.aLy = p.aRy = 0; p.wr = p.block = p.bow = 0;
  if (s.anim) {
    const at = s.at, w = 0.5, h = 0.66, go = (a, b, base) => strike(at, a, b, base, w, h);
    p.lean = go(-0.2, 0.97, L); p.aL = p.aR = go(3.0, 0.93, L - 0.2); p.eL = p.eR = go(0.35, 0.56, 0.34); p.aLz = go(0.3, 0.06, 0.2); p.aRz = -p.aLz; p.y += go(0.1, 0.02, 0); p.lL = p.lR = go(-0.2, -0.68, -0.6); p.kL = p.kR = p.lL + 0.3; p.hx = go(0.08, -0.3, -0.12); p.twist = p.roll = p.hy = 0;
  }
  return p;
}
/** Giants and trolls: slow, heavy, two-handed ground blows. */
export function poseBrute(p, s, troll) {
  const t = s.t, m = clamp01(s.spd / 1.2), S = Math.sin(s.ph), C = Math.cos(s.ph), br = Math.sin(t * 1.2 + s.seed);
  p.y = Math.abs(C) * 0.05 * m - 0.02 + br * 0.006; p.lean = (troll ? 0.22 : 0.1) + m * 0.06; p.twist = S * 0.2 * m; p.roll = S * 0.05 * m; p.hx = troll ? 0.1 : 0; p.hy = Math.sin(t * 0.6 + s.seed) * 0.2 * (1 - m);
  p.lL = S * 0.5 * m; p.lR = -S * 0.5 * m; p.kL = Math.max(0, -C) * 0.7 * m + 0.12; p.kR = Math.max(0, C) * 0.7 * m + 0.12; p.lLz = 0.12; p.lRz = -0.12; p.aL = -S * 0.5 * m + 0.15; p.aR = S * 0.45 * m + 0.25; p.aLy = p.aRy = 0; p.aLz = 0.28; p.aRz = -0.28; p.eL = 0.5; p.eR = 0.55; p.wr = troll ? -0.25 : 0; p.block = 0; p.bow = 0;
  if (s.anim) { const at = s.at, w = 0.5, h = 0.66; p.aR = strike(at, 3.2, 0.7, p.aR, w, h); p.aL = strike(at, 3.2, 0.7, p.aL, w, h); p.aRy = strike(at, 0.2, 0.45, 0, w, h); p.aLy = -p.aRy; p.eR = p.eL = strike(at, 0.9, 0.15, 0.5, w, h); p.wr = strike(at, -0.2, 0.85, p.wr, w, h); p.lean = strike(at, -0.35, 0.75, p.lean, w, h); p.y += strike(at, 0.06, -0.14, 0, w, h); p.kL += strike(at, 0, 0.5, 0, w, h); p.kR += strike(at, 0, 0.5, 0, w, h); p.lL += strike(at, 0, 0.3, 0, w, h); p.lR += strike(at, 0, 0.3, 0, w, h); }
  return p;
}

// ---------------------------------------------------------------- part geometry
const eyes = (g, y, z, sx = 0.072, k = 1, iris = 0x3c6a8f) => { for (const s of [-1, 1]) { g.sph(0.04 * k, { p: [s * sx * k, y, z], s: [0.85, 1.25, 0.4], c: 0xffffff }, 8, 6); g.sph(0.028 * k, { p: [s * sx * k, y - 0.004 * k, z - 0.011 * k], s: [0.9, 1.3, 0.4], c: iris }, 8, 6); g.sph(0.012 * k, { p: [s * sx * k + 0.009 * k, y + 0.014 * k, z - 0.023 * k], s: [1, 1, 0.5], c: 0xffffff }, 5, 4); } };
function kilt(g, tc, y0 = 0.06, len = 0.4, r0 = 0.185, r1 = 0.3) { const n = 18; for (let i = 0; i < n; i++) { const a = i / n * 6.283, c = [tc.main, tc.dark, tc.main, 0x23201f, tc.main, 0xe8c65a][i % 6]; g.cyl(r0, r1, len, 1, { p: [0, y0 - len / 2, 0], c, s: [1, 1, 0.82], th: a, tl: 6.283 / n * 1.02 }, true); } for (const k of [0.4, 0.72]) g.cyl(mix(r0, r1, k) + 0.004, mix(r0, r1, k + 0.09) + 0.004, len * 0.09, 18, { p: [0, y0 - len * (k + 0.045), 0], c: k < 0.5 ? tc.dark : 0xe8c65a, s: [1, 1, 0.82] }, true); g.cyl(r0 + 0.015, r0 + 0.02, 0.06, 14, { p: [0, y0 + 0.01, 0], s: [1, 1, 0.84], c: 0x4a2f22 }); g.box(0.07, 0.06, 0.03, { p: [0, y0 + 0.01, -0.165], c: 0xe8c65a }); g.sph(0.065, { p: [0, y0 - 0.11, -0.2], s: [1, 1.2, 0.5], c: 0x7a5138 }, 8, 6); }
const STEEL = 0xb9c3d0, STEEL2 = 0x7f8a9b, PLATE = STEEL, PLATE2 = STEEL2, CHAIN = 0x8d95a3, LEATHER = 0x7c4f31, GOLD = 0xe9b93c;

/** ten part geometries for a human; opt: {team, tier, hair, skin, helm, kind} */
const partCache = new Map();
export function humanParts(o) {
  const key = JSON.stringify(o) + Geo.lod; if (partCache.has(key)) return partCache.get(key);
  const tc = TEAM[o.team], sk = SKIN[o.skin % 4], hr = HAIR[o.hair % 6], hv = o.tier === 4, k = hv ? 3 : o.tier, STEEL = hv ? 0x566079 : PLATE, STEEL2 = hv ? 0x39405a : PLATE2, HI = hv ? 0x8b97b5 : 0xe3eaf2, P = Array.from({ length: 10 }, () => new Geo());
  const cloth = k === 0 ? 0xf0e6d0 : k === 1 ? LEATHER : k === 2 ? CHAIN : STEEL, [T, H, aL, fL, aR, fR, uL, lL, uR, lR] = P;
  // torso
  T.cyl(0.205, 0.175, 0.46, 12, { p: [0, 0.28, 0], s: [1, 1, 0.74], c: shade(cloth, 0.9), c2: cloth }); T.sph(0.215, { p: [0, 0.46, 0], s: [1.08, 0.5, 0.78], c: cloth }); T.cyl(0.07, 0.085, 0.14, 8, { p: [0, 0.6, 0], c: sk });
  kilt(T, tc);
  if (k === 1) { for (const x of [-0.08, 0, 0.08]) T.box(0.025, 0.36, 0.02, { p: [x, 0.3, -0.16], c: 0x55341f }); T.box(0.42, 0.04, 0.3, { p: [0, 0.2, 0], c: 0x55341f }); }
  if (k === 2) { T.box(0.24, 0.44, 0.335, { p: [0, 0.27, 0], c: tc.main }); T.box(0.1, 0.1, 0.345, { p: [0, 0.36, 0], r: [0, 0, 0.785], c: 0xf6efe0 }); for (let i = 0; i < 4; i++) T.cyl(0.2 + 0.004 * i, 0.2, 0.02, 12, { p: [0, 0.12 + i * 0.1, 0], s: [1.02, 1, 0.76], c: 0x6c7482 }); }
  if (k === 3) { T.sph(0.2, { p: [0, 0.38, -0.045], s: [1.02, 0.95, 0.72], c: STEEL2, c2: HI }); T.box(0.03, 0.3, 0.03, { p: [0, 0.36, -0.185], c: GOLD }); for (let i = 0; i < 3; i++) T.cyl(0.19, 0.2, 0.06, 12, { p: [0, 0.2 - i * 0.055, 0], s: [1.04, 1, 0.84], c: i % 2 ? STEEL : STEEL2 }); T.torus(0.13, 0.03, { p: [0, 0.555, 0], r: [1.57, 0, 0], c: GOLD }, 6.283, 6, 14); }
  // plaid over the shoulder
  if (k < 3) { T.box(0.11, 0.66, 0.05, { p: [0.01, 0.33, -0.165], r: [0.02, 0, 0.62], c: tc.main }); T.box(0.03, 0.66, 0.055, { p: [0.01, 0.33, -0.166], r: [0.02, 0, 0.62], c: 0xe8c65a }); T.box(0.11, 0.66, 0.05, { p: [-0.01, 0.33, 0.165], r: [-0.02, 0, 0.62], c: tc.dark }); T.sph(0.045, { p: [-0.17, 0.53, -0.13], s: [1, 1, 0.6], c: GOLD }, 8, 6); }
  // head
  H.sph(0.165, { p: [0, 0.16, 0], s: [0.96, 1.08, 0.98], c: sk }, 14, 11); H.sph(0.115, { p: [0, 0.075, -0.035], s: [1, 0.75, 1], c: sk }, 10, 8); eyes(H, 0.155, -0.15); H.cone(0.022, 0.05, 5, { p: [0, 0.115, -0.165], r: [-1.2, 0, 0], c: shade(sk, 0.93) }); for (const s of [-1, 1]) { H.box(0.062, 0.016, 0.02, { p: [s * 0.07, 0.212, -0.152], r: [0, 0, s * 0.18], c: shade(hr, 0.7) }); H.sph(0.035, { p: [s * 0.158, 0.145, 0], s: [0.5, 1, 0.8], c: sk }, 6, 5); } H.box(0.05, 0.009, 0.01, { p: [0, 0.062, -0.152], c: 0x8a4a40 });
  const beard = o.hair % 3 === 0 || o.kind === 'm' && o.hair % 2;
  if (beard) { H.sph(0.125, { p: [0, 0.045, -0.05], s: [1.02, 0.85, 0.95], c: hr }, 9, 7); H.cone(0.075, 0.17, 6, { p: [0, -0.06, -0.1], r: [3.0, 0, 0], c: hr }); H.box(0.1, 0.022, 0.03, { p: [0, 0.09, -0.16], c: hr }); }
  const helm = o.helm ?? (hv ? 4 : k === 3 ? 3 : k === 2 ? 2 : 0);
  if (helm < 2) { H.sph(0.182, { p: [0, 0.2, 0.022], s: [1, 0.98, 1], c: hr, c2: mixc(hr, 0xffffff, 0.15) }, 12, 9); for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; H.cone(0.055, 0.17, 4, { p: [Math.sin(a) * 0.12, 0.275 - Math.abs(a) * 0.03, -0.125], r: [-2.5, 0, -a * 0.8], c: hr }); } if (o.hair % 2 === 0) { H.sph(0.14, { p: [0, 0.04, 0.1], s: [1.1, 1.2, 0.6], c: hr }, 9, 7); for (const s of [-1, 1]) H.cone(0.05, 0.3, 5, { p: [s * 0.13, 0.02, 0.06], r: [Math.PI, 0, 0], c: hr }); } else H.sph(0.09, { p: [0, 0.2, 0.2], c: hr }, 8, 6); if (helm === 1) { H.cyl(0.19, 0.2, 0.045, 14, { p: [0, 0.26, 0], c: tc.dark }); H.sph(0.2, { p: [0, 0.28, 0.01], s: [1.08, 0.42, 1.08], c: tc.main }); H.sph(0.04, { p: [0, 0.37, 0], c: 0xc23a3a }, 6, 5); H.cone(0.025, 0.2, 4, { p: [0.17, 0.36, 0.02], r: [0.2, 0, -0.3], c: 0xf6efe0 }); } }
  if (helm === 2) { H.add(new THREE.SphereGeometry(0.195, 14, 7, 0, 6.283, 0, 1.6), { p: [0, 0.2, 0], s: [1, 1.2, 1.04], c: STEEL2, c2: STEEL }); H.cyl(0.2, 0.2, 0.035, 14, { p: [0, 0.205, 0], s: [1, 1, 1.04], c: 0x8a6a3a }); H.box(0.03, 0.14, 0.02, { p: [0, 0.14, -0.2], c: STEEL2 }); H.cyl(0.19, 0.2, 0.2, 12, { p: [0, 0.07, 0.02], c: CHAIN, th: Math.PI + 0.75, tl: 4.8 }, true); }
  if (helm === 3) { H.add(new THREE.SphereGeometry(0.205, 16, 8, 0, 6.283, 0, 1.62), { p: [0, 0.19, 0], s: [1, 1.15, 1.06], c: STEEL, c2: HI }); H.cyl(0.205, 0.17, 0.2, 14, { p: [0, 0.08, 0.01], c: STEEL, th: Math.PI + 0.62, tl: 5.05 }, true); H.cyl(0.212, 0.212, 0.03, 16, { p: [0, 0.2, 0], s: [1, 1, 1.06], c: GOLD }); H.cyl(0.03, 0.04, 0.08, 6, { p: [0, 0.44, 0.03], c: GOLD }); for (let i = 0; i < 6; i++) H.sph(0.065 - i * 0.004, { p: [0, 0.5 + Math.sin(i * 0.5) * 0.06 - i * i * 0.008, 0.04 + i * 0.065], s: [0.6, 1.1, 1], c: i % 2 ? tc.main : tc.light }, 7, 5); }
  // heavy armour: a closed great helm with a clan crest, a fur mantle and a deep plated skirt
  if (helm === 4) { H.cyl(0.185, 0.215, 0.34, 10, { p: [0, 0.16, 0], s: [1, 1, 1.08], c: STEEL2, c2: STEEL }); H.cyl(0.1, 0.187, 0.07, 10, { p: [0, 0.36, 0], s: [1, 1, 1.08], c: HI }); H.box(0.27, 0.034, 0.05, { p: [0, 0.2, -0.197], c: 0x14121a }); H.box(0.035, 0.31, 0.03, { p: [0, 0.16, -0.222], c: GOLD }); H.box(0.29, 0.03, 0.03, { p: [0, 0.238, -0.214], c: GOLD }); for (const x of [-1, 1]) { for (let i = 0; i < 3; i++) H.box(0.05, 0.012, 0.02, { p: [x * 0.085, 0.12 - i * 0.034, -0.216], c: 0x14121a }); H.tube([[x * 0.17, 0.3, 0], [x * 0.29, 0.36, -0.02], [x * 0.31, 0.5, -0.06]], 0.028, { c: 0xe8dcc0, c2: 0xfff6e0 }, 8, 6); H.cyl(0.042, 0.042, 0.035, 8, { p: [x * 0.185, 0.307, 0], r: [0, 0, 1.2], c: GOLD }); } for (let i = 0; i < 6; i++) H.box(0.045, 0.15 - Math.abs(i - 2) * 0.022, 0.07, { p: [0, 0.43, -0.14 + i * 0.062], c: i % 2 ? tc.main : tc.light }); }
  if (hv) { for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283; T.ico(0.075 + (i % 3) * 0.012, 1, { p: [Math.sin(a) * 0.2, 0.555 + (i % 2) * 0.02, Math.cos(a) * 0.15], s: [1, 0.8, 1], c: i % 2 ? 0x5a4536 : 0x6f5644 }); } T.sph(0.07, { p: [0, 0.36, -0.2], s: [1, 1, 0.5], c: GOLD }, 10, 8); T.ico(0.036, 1, { p: [0, 0.36, -0.235], c: tc.light }); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.39; T.box(0.135, 0.24, 0.03, { p: [Math.sin(a) * 0.245, -0.06, Math.cos(a) * 0.205], r: [0.12 * Math.cos(a), a, 0], c: i % 2 ? STEEL : STEEL2 }); } }
  // limbs
  const arm = (u, f, s) => { const sl = k === 0 ? 0xf0e6d0 : k === 1 ? 0xe4d6b8 : CHAIN; u.cap(0.062, 0.2, { p: [0, -0.12, 0], c: k === 3 ? STEEL2 : sl }); if (k >= 1) u.sph(k === 3 ? 0.125 : 0.095, { p: [s * 0.015, 0.02, 0], s: [1, 0.85, 1], c: k === 3 ? STEEL : k === 2 ? STEEL2 : LEATHER }); if (k === 3) { u.cyl(0.115, 0.135, 0.04, 10, { p: [s * 0.02, -0.04, 0], c: GOLD }); u.sph(0.07, { p: [0, -0.27, 0], c: STEEL }, 8, 6); } if (hv) { u.sph(0.165, { p: [s * 0.035, 0.045, 0], s: [1, 0.8, 1.1], c: STEEL2, c2: STEEL }, 12, 9); u.cyl(0.165, 0.175, 0.035, 12, { p: [s * 0.035, 0.0, 0], s: [1, 1, 1.1], c: GOLD }); u.cone(0.032, 0.13, 6, { p: [s * 0.1, 0.17, 0], r: [0, 0, -s * 0.5], c: HI }); f.cyl(0.085, 0.066, 0.17, 10, { p: [0, -0.11, 0], c: STEEL }); f.cyl(0.088, 0.088, 0.022, 10, { p: [0, -0.04, 0], c: GOLD }); } f.cap(0.052, 0.16, { p: [0, -0.1, 0], c: sk }); f.cyl(0.066, 0.058, 0.15, 9, { p: [0, -0.12, 0], c: k === 3 ? STEEL : k === 2 ? STEEL2 : 0x5f3d28 }); f.sph(0.062, { p: [0, -0.265, 0], s: [0.9, 1.1, 1], c: k === 3 ? STEEL2 : sk }, 8, 7); };
  arm(aL, fL, -1); arm(aR, fR, 1);
  const leg = (u, l) => { u.cap(0.078, 0.32, { p: [0, -0.2, 0], c: k === 3 ? STEEL2 : sk }); if (k === 3) u.cyl(0.095, 0.085, 0.2, 9, { p: [0, -0.26, 0], c: STEEL }); u.sph(0.078, { p: [0, -0.42, 0], c: k >= 2 ? STEEL : sk }, 8, 6); l.cap(0.062, 0.28, { p: [0, -0.2, 0], c: 0xf0e6d0 }); if (k >= 2) l.cyl(0.08, 0.07, 0.28, 9, { p: [0, -0.19, 0], c: k === 3 ? STEEL : STEEL2 }); else { l.cyl(0.074, 0.074, 0.045, 9, { p: [0, -0.07, 0], c: tc.main }); for (const y of [-0.16, -0.24]) l.cyl(0.07, 0.07, 0.015, 8, { p: [0, y, 0], r: [0.3, 0, 0], c: 0x5f3d28 }); } l.sph(0.075, { p: [0, -0.385, -0.045], s: [0.9, 0.75, 1.65], c: k === 3 ? STEEL2 : 0x4a3024 }, 9, 7); };
  leg(uL, lL); leg(uR, lR);
  const r = P.map((g) => g.build()); partCache.set(key, r); return r;
}
/** Original Fomorian giant: woad-marked sea-raider with a braided russet mane, stone pauldrons and a great kilt. */
function giantParts(team) {
  const tc = TEAM[team], P = Array.from({ length: 10 }, () => new Geo()), [T, H, aL, fL, aR, fR, uL, lL, uR, lR] = P, sk = 0xd9a37c, hr = 0xa83c1c, wd = 0x2f6f9e;
  T.sph(0.36, { p: [0, 0.42, 0], s: [1.14, 0.86, 0.8], c: sk }); T.sph(0.31, { p: [0, 0.13, -0.02], s: [1.08, 0.85, 0.88], c: shade(sk, 0.95) }); for (const s of [-1, 1]) { T.sph(0.17, { p: [s * 0.16, 0.5, -0.2], s: [1, 0.8, 0.55], c: sk }); T.torus(0.085, 0.014, { p: [s * 0.17, 0.5, -0.295], c: wd }, 5, 5, 14); } for (let i = 0; i < 4; i++) T.box(0.2 - i * 0.02, 0.016, 0.02, { p: [0, 0.28 - i * 0.05, -0.29 + i * 0.004], c: wd });
  kilt(T, tc, 0.02, 0.42, 0.33, 0.46); T.cyl(0.35, 0.36, 0.09, 16, { p: [0, 0.03, 0], s: [1, 1, 0.84], c: 0x4a2f22 }); for (let i = 0; i < 5; i++) { const a = -1 + i * 0.5; T.sph(0.055, { p: [Math.sin(a) * 0.36, 0.02, -Math.cos(a) * 0.3], s: [1, 1.2, 1], c: 0xece0c4 }, 7, 6); }
  T.tube([[-0.36, 0.66, 0.1], [0, 0.5, -0.36], [0.34, 0.12, -0.2]], 0.05, { c: tc.main }, 12, 6); T.tube([[-0.36, 0.66, 0.05], [0.05, 0.5, 0.34], [0.34, 0.1, 0.2]], 0.05, { c: tc.dark }, 12, 6);
  H.sph(0.17, { p: [0, 0.1, -0.02], s: [1, 1.12, 1], c: sk }); H.box(0.25, 0.05, 0.08, { p: [0, 0.165, -0.15], c: shade(sk, 0.85) }); for (const s of [-1, 1]) { H.sph(0.026, { p: [s * 0.07, 0.125, -0.175], c: 0xffe680 }, 7, 5); H.sph(0.011, { p: [s * 0.07, 0.125, -0.198], c: 0x201418 }, 5, 4); H.box(0.1, 0.03, 0.05, { p: [s * 0.075, 0.185, -0.17], r: [0, 0, s * 0.3], c: hr }); } H.sph(0.05, { p: [0, 0.08, -0.2], s: [0.9, 1, 1], c: shade(sk, 0.9) }, 8, 6);
  H.sph(0.21, { p: [0, 0.15, 0.07], s: [1.1, 1.15, 1], c: hr, c2: 0xd4602c }); for (let i = 0; i < 11; i++) { const a = -1.7 + i * 0.34; H.cone(0.085, 0.36, 5, { p: [Math.sin(a) * 0.2, 0.0 - Math.cos(a) * 0.02, 0.12 + Math.cos(a) * 0.08], r: [Math.PI - 0.3, 0, Math.sin(a) * 0.25], c: i % 2 ? hr : 0xc4501f }); } H.sph(0.16, { p: [0, -0.02, -0.1], s: [1.05, 0.8, 0.8], c: hr }); for (const s of [-1, 0, 1]) { for (let j = 0; j < 4; j++) H.sph(0.06 - j * 0.007, { p: [s * 0.085, -0.13 - j * 0.075, -0.2 - j * 0.008], c: j % 2 ? 0xc4501f : hr }, 7, 5); H.cyl(0.035, 0.035, 0.035, 7, { p: [s * 0.085, -0.4, -0.23], c: GOLD }); }
  H.torus(0.2, 0.022, { p: [0, 0.24, 0.02], r: [1.35, 0, 0], c: GOLD }, 6.283, 6, 18); for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4; H.cone(0.03, 0.12, 4, { p: [Math.sin(a) * 0.2, 0.3, -Math.cos(a) * 0.19], c: GOLD }); }
  const arm = (u, f, s) => { u.cap(0.125, 0.26, { p: [0, -0.18, 0], c: sk }); u.torus(0.125, 0.022, { p: [0, -0.2, 0], r: [1.57, 0, 0], c: wd }, 6.283, 5, 14); if (s < 0) { u.add(new THREE.DodecahedronGeometry(0.2), { p: [s * 0.03, 0.06, 0], s: [1.1, 0.85, 1.15], c: 0x7d8187, c2: 0x8fa05c }); u.torus(0.07, 0.014, { p: [s * 0.19, 0.08, -0.05], r: [0, 1.2, 0], c: 0x8fe8ff }, 5.2, 5, 12); } else u.sph(0.17, { p: [0, 0.03, 0], c: sk }); f.cap(0.115, 0.24, { p: [0, -0.15, 0], c: sk }); f.cyl(0.14, 0.12, 0.2, 10, { p: [0, -0.18, 0], c: 0x5a3a28 }); f.cyl(0.145, 0.145, 0.03, 10, { p: [0, -0.1, 0], c: GOLD }); f.sph(0.15, { p: [0, -0.42, 0], s: [1, 1, 1.05], c: sk }); for (let i = 0; i < 4; i++) f.sph(0.05, { p: [s * -0.06, -0.47, -0.12 + i * 0.075], c: shade(sk, 0.95) }, 6, 5); };
  arm(aL, fL, -1); arm(aR, fR, 1); const leg = (u, l) => { u.cap(0.15, 0.24, { p: [0, -0.17, 0], c: sk }); l.cap(0.12, 0.2, { p: [0, -0.14, 0], c: sk }); l.cyl(0.155, 0.15, 0.22, 9, { p: [0, -0.2, 0], c: 0x8a6a48 }); for (const y of [-0.13, -0.2, -0.27]) l.torus(0.15, 0.016, { p: [0, y, 0], r: [1.4, 0, 0], c: 0x4a2f22 }, 6.283, 4, 10); l.sph(0.14, { p: [0, -0.35, -0.08], s: [0.95, 0.55, 1.55], c: 0x6a4a34 }); }; leg(uL, lL); leg(uR, lR);
  return P.map((g) => g.build());
}
/** Original glen troll: living hillside with stone hide, moss mantle, antlers of root and an uprooted pine. */
function trollParts(team) {
  const tc = TEAM[team], P = Array.from({ length: 10 }, () => new Geo()), [T, H, aL, fL, aR, fR, uL, lL, uR, lR] = P, sk = 0x6e7f7b, dk = 0x55625f, moss = 0x5d8a35, m2 = 0x8db24a, rock = 0x8a8c8c;
  T.sph(0.46, { p: [0, 0.22, -0.04], s: [1, 0.92, 0.95], c: dk, c2: sk }); T.sph(0.44, { p: [0, 0.52, 0.06], s: [1.2, 0.72, 0.9], c: sk }); T.sph(0.3, { p: [0, 0.16, -0.28], s: [1.05, 0.95, 0.6], c: 0x93a393 }); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.2 + (i % 4) * 0.09; T.ico(0.13 + (i % 3) * 0.04, 1, { p: [Math.sin(a) * r * 1.2, 0.72 - (i % 4) * 0.09, 0.2 + Math.cos(a) * r * 0.7], s: [1.2, 0.6, 1.2], c: moss, c2: m2 }); } for (const [x, y, z, s] of [[-0.25, 0.78, 0.3, 0.13], [0.2, 0.82, 0.25, 0.16], [0, 0.6, 0.46, 0.14], [0.36, 0.55, 0.3, 0.1]]) T.add(new THREE.DodecahedronGeometry(s), { p: [x, y, z], c: rock, c2: 0xb4b6b0 }); for (const [x, z] of [[-0.12, 0.3], [0.3, 0.12]]) { T.cyl(0.018, 0.018, 0.12, 5, { p: [x, 0.9, z], c: 0xf0e6d0 }); T.sph(0.055, { p: [x, 0.97, z], s: [1, 0.6, 1], c: 0xd8452e }, 8, 5); }
  T.cyl(0.42, 0.5, 0.34, 14, { p: [0, -0.1, -0.02], s: [1, 1, 0.92], c: 0x5a3f2c, c2: 0x7a5a3c }); for (let i = 0; i < 12; i++) T.cone(0.1, 0.22, 4, { p: [Math.sin(i * 0.524) * 0.46, -0.3, Math.cos(i * 0.524) * 0.43], r: [Math.PI, 0, 0], c: 0x5a3f2c }); T.torus(0.45, 0.04, { p: [0, 0.07, -0.03], r: [1.57, 0, 0], c: tc.main }, 6.283, 6, 20); T.sph(0.09, { p: [0, 0.05, -0.47], c: tc.light }, 8, 6);
  H.sph(0.24, { p: [0, 0.05, -0.2], s: [1.05, 0.95, 1], c: sk }); H.box(0.42, 0.08, 0.14, { p: [0, 0.16, -0.36], c: dk }); H.sph(0.1, { p: [0, 0.02, -0.46], s: [1, 1.3, 1.2], c: 0x8a9a8d }, 9, 7); H.sph(0.2, { p: [0, -0.1, -0.28], s: [1.15, 0.62, 1], c: dk }); for (const s of [-1, 1]) { H.sph(0.04, { p: [s * 0.1, 0.09, -0.415], c: 0xffb52e }, 7, 5); H.sph(0.015, { p: [s * 0.1, 0.09, -0.452], c: 0x201418 }, 5, 4); H.cone(0.035, 0.16, 5, { p: [s * 0.12, -0.02, -0.44], c: 0xf0e6c8 }); H.cone(0.08, 0.3, 5, { p: [s * 0.3, 0.1, -0.16], r: [0, 0, -s * 1.9], c: sk }); H.tube([[s * 0.12, 0.2, -0.14], [s * 0.28, 0.42, -0.1], [s * 0.3, 0.62, -0.2]], 0.035, { c: 0x6b4a30 }, 8, 5); H.tube([[s * 0.24, 0.36, -0.11], [s * 0.42, 0.46, -0.16], [s * 0.48, 0.58, -0.2]], 0.026, { c: 0x6b4a30 }, 6, 5); } H.sph(0.2, { p: [0, 0.2, -0.12], s: [1.1, 0.5, 1], c: moss, c2: m2 });
  const arm = (u, f, s) => { u.cap(0.15, 0.28, { p: [0, -0.2, 0], c: sk }); u.ico(0.21, 1, { p: [0, 0.04, 0.02], s: [1.1, 0.8, 1.1], c: moss, c2: m2 }); f.cap(0.16, 0.24, { p: [0, -0.16, 0], c: dk }); for (let i = 0; i < 3; i++) f.add(new THREE.DodecahedronGeometry(0.075), { p: [s * 0.13, -0.08 - i * 0.1, 0.06], c: rock }); f.sph(0.18, { p: [0, -0.42, 0], c: sk }); for (let i = 0; i < 4; i++) f.cap(0.045, 0.07, { p: [s * -0.07, -0.53, -0.12 + i * 0.08], c: dk }, 6); }; arm(aL, fL, -1); arm(aR, fR, 1);
  const leg = (u, l) => { u.cap(0.19, 0.14, { p: [0, -0.13, 0], c: sk }); l.cap(0.18, 0.1, { p: [0, -0.12, 0], c: dk }); l.sph(0.2, { p: [0, -0.28, -0.07], s: [1, 0.5, 1.35], c: sk }); for (const x of [-0.1, 0, 0.1]) l.sph(0.05, { p: [x, -0.3, -0.31], c: 0xd8cfb4 }, 6, 5); l.add(new THREE.DodecahedronGeometry(0.09), { p: [0, 0.0, -0.16], c: rock }); }; leg(uL, lL); leg(uR, lR);
  return P.map((g) => g.build());
}

/** A weathered boulder: an icosphere knocked out of true, the same way every time, with hard facets. */
const craggy = new Map();
function boulder(seed, d = 1) {
  const key = seed + '_' + d; if (craggy.has(key)) return craggy.get(key); const g = new THREE.IcosahedronGeometry(1, d), P = g.attributes.position, v = new V();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const h = Math.abs(Math.sin(Math.round(v.x * 50) * 12.99 + Math.round(v.y * 50) * 78.23 + Math.round(v.z * 50) * 37.72 + seed * 9.17) * 43758.55) % 1, flat = Math.min(1, 0.9 / Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) * 0.98); v.multiplyScalar((0.82 + h * 0.3) * (0.55 + 0.45 * flat)); P.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); craggy.set(key, g); return g;
}
/** Glen Golem, an original: a hillside that woke up. Granite boulders for muscle, moss in every seam, Pictish rings cut into its arms that burn in the clan's colour, and a whole glen still growing on its back. */
function golemParts(team) {
  const tc = TEAM[team], P = Array.from({ length: 10 }, () => new Geo()), [T, H, aL, fL, aR, fR, uL, lL, uR, lR] = P, rnd = (n) => Math.abs(Math.sin(n * 127.1) * 43758.5) % 1, GR = [0x8a8b80, 0x9c9a8b, 0x7c7f78, 0xa7a393, 0x86857a], MO = 0x7d9a3c, MO2 = 0xb4cc58, DK = 0x35362f, F = 0xffa52e, F2 = 0xfff0a0, GL = tc.light;
  let sd = 1; const tone = new THREE.Color(), moss = new THREE.Color(MO);
  // r: size, p: place, sc: stretch, m: how mossy its upper side is (0..1), up: which local axis points at the sky
  const rock = (g, r, p, sc = [1, 1, 1], m = 0.3, up = [0, 1, 0], still) => { const k = sd++, geo = boulder(k % 23), N = geo.attributes.normal, base = GR[k % 5], R = still ? [0, 0, 0] : [rnd(k) * 6.28, rnd(k + 9) * 6.28, rnd(k + 5) * 6.28], q2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(...R)), nn = new V(); g.add(geo, { p, r: R, s: sc.map((q) => q * r), c: base, cf: (c, i) => { const f = Math.floor(i / 3), h = rnd(f * 3.1 + k); nn.fromBufferAttribute(N, i).applyQuaternion(q2); const sky = nn.x * up[0] + nn.y * up[1] + nn.z * up[2]; c.copy(tone.set(base)).multiplyScalar(0.84 + h * 0.2 + sky * 0.2 + (k % 3) * 0.05); if (sky > 0.35 && h < m * (0.5 + sky)) c.lerp(moss, 0.8); } }); };
  const spiral = (g, p, r, size) => { const a = []; for (let i = 0; i <= 16; i++) { const t = i / 16, an = t * 11, q = size * (0.14 + t * 0.86); a.push([Math.cos(an) * q, Math.sin(an) * q, 0]); } const m = new M4().compose(new V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), new V(1, 1, 1)); g.tube(a.map((q) => new V(...q).applyMatrix4(m).toArray()), size * 0.13, { c: tc.main, c2: GL }, 30, 5); };
  const U = [0, 0.7, 0.72]; // the sky, seen from the stooped torso
  // torso: a dark heart with boulders packed round it
  T.sph(0.5, { p: [0, 0.48, 0], s: [1.1, 1.25, 0.85], c: DK }, 12, 9);
  rock(T, 0.3, [0.24, 0.6, -0.2], [1.1, 1, 0.9], 0.2, U); rock(T, 0.3, [-0.24, 0.59, -0.2], [1.1, 1, 0.9], 0.2, U); rock(T, 0.3, [0.3, 0.84, 0.08], [1.2, 0.85, 1.1], 0.5, U); rock(T, 0.3, [-0.3, 0.84, 0.08], [1.2, 0.85, 1.1], 0.5, U); rock(T, 0.24, [0.12, 0.36, -0.25], [1, 0.9, 0.8], 0.1, U); rock(T, 0.22, [-0.14, 0.33, -0.25], [1, 0.9, 0.8], 0.1, U); rock(T, 0.24, [0.35, 0.33, -0.08], [1, 1.1, 1.05], 0.2, U); rock(T, 0.24, [-0.35, 0.33, -0.08], [1, 1.1, 1.05], 0.2, U); rock(T, 0.36, [0, 0.12, 0], [1.2, 0.9, 1.0], 0.3, U); rock(T, 0.3, [0.2, -0.04, 0.06], [1, 0.95, 1.1], 0.35, U); rock(T, 0.3, [-0.2, -0.04, 0.06], [1, 0.95, 1.1], 0.35, U); for (const x of [-1, 1]) { rock(T, 0.24, [x * 0.46, 0.58, 0.1], [0.9, 1.1, 1.1], 0.4, U); rock(T, 0.2, [x * 0.43, 0.2, 0.1], [0.9, 1.2, 1.1], 0.4, U); }
  for (let i = 0; i < 12; i++) { const a = 0.4 + i * 0.47; rock(T, 0.07 + rnd(i) * 0.05, [Math.cos(a) * 0.42, 0.5 + Math.sin(a * 2.3) * 0.32, -0.34 + rnd(i + 3) * 0.12], [1, 1, 1], 0.3, U); }
  // what grows on it: turf, Scots pines, a rowan, a ring of stones, and flowers everywhere between
  const G1 = 0x5f9a3c, G2 = 0x9ccc55, gz = (x, y) => 0.27 + 0.3 * Math.sqrt(Math.max(0, 1 - (x / 0.6) ** 2 - ((y - 0.46) / 0.56) ** 2)), grow = (x, y, h, dx = 0) => [[x, y, gz(x, y) - 0.03], [x + dx, y + U[1] * h, gz(x, y) + U[2] * h]], R0 = [0.8, 0, 0];
  T.sph(0.5, { p: [0, 0.46, 0.22], s: [1.2, 1.14, 0.58], c: 0x5a4230 }, 18, 12); T.sph(0.5, { p: [0, 0.465, 0.265], s: [1.18, 1.12, 0.61], c: G1, c2: G2 }, 18, 12);
  const blob = (g, r, p, c, c2, fl = 0.55) => g.add(new THREE.IcosahedronGeometry(r, 1), { p, r: R0, s: [1.25, fl, 1.15], c, c2 });
  const pine = (x, y, h, k) => { const [a, b] = grow(x, y, h, (k % 2 ? 1 : -1) * 0.04); T.tube([a, [(a[0] + b[0]) / 2 + 0.02, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], 0.028, { c: 0x8a4e30, c2: 0xc9774a }, 6, 6); for (const [ox, t, r] of [[0, 1.06, 0.15], [0.12, 0.84, 0.11], [-0.12, 0.76, 0.1]]) blob(T, r, [b[0] + ox, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], 0x2f6a3a, 0x68a84c, 0.62); };
  pine(-0.24, 0.66, 0.5, 0); pine(0.2, 0.78, 0.58, 1); pine(0.34, 0.42, 0.42, 2); pine(-0.34, 0.3, 0.4, 3); { const [a, b] = grow(0.04, 0.12, 0.3); T.tube([a, b], 0.022, { c: 0x6a4a34 }, 4, 5); blob(T, 0.13, b, 0xc8502c, 0xff9a4a, 0.85); }
  for (let i = 0; i < 7; i++) { const a = i * 0.898, [p0, p1] = grow(-0.02 + Math.cos(a) * 0.14, 0.45 + Math.sin(a) * 0.13, 0.1 + rnd(i) * 0.06); if (i !== 4) T.cyl(0.02, 0.032, 0.17, 5, { p: p0.map((q, k) => (q + p1[k]) / 2), r: R0, c: 0xb9b5a6 }); }
  const petals = [[0xa765b5, 0xe0a8e8], [0xffffff, 0xfff6d0], [0xf2c230, 0xffec8a], [0xe0506a, 0xff9aa8]];
  for (let i = 0; i < 64; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.5) / 64) * 0.97, x = Math.cos(a) * r * 0.55, y = 0.46 + Math.sin(a) * r * 0.52, z = gz(x, y); if (i % 3) { const f = petals[i % 4]; T.ico(0.024 + rnd(i) * 0.018, 1, { p: [x, y + U[1] * 0.02, z + U[2] * 0.02], c: f[0], c2: f[1] }); } else for (let k = -1; k <= 1; k++) T.cone(0.017, 0.09 + rnd(i + k) * 0.05, 3, { p: [x + k * 0.02, y + U[1] * 0.04, z + U[2] * 0.04], r: [0.8 + k * 0.1, 0, k * 0.3], c: G1, c2: 0xc6e46e }); }
  for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283; rock(T, 0.1 + rnd(i + 2) * 0.06, [Math.cos(a) * 0.56, 0.47 + Math.sin(a) * 0.54, 0.24 + rnd(i) * 0.06], [1, 1, 1.1], 0.7, U); } for (const [x, y, h] of [[0.3, 0.98, 0.3], [-0.12, 1.04, 0.24], [-0.4, 0.88, 0.22]]) T.cyl(0.03, 0.085, h, 5, { p: [x, y - 0.02 + h * 0.2, 0.3 + h * 0.35], r: [0.95, 0, -x * 0.5], c: 0x8f8e82, c2: 0xb3b0a1 });
  H.at(0, 0.05, -0.3, 0, 0, 0, 1.12);
  // head: set low between the shoulders; a shelf of a brow, deep sockets, a broken nose and an anvil of a jaw
  rock(H, 0.25, [0, 0.14, 0.0], [0.95, 1.0, 1.05], 0.6); H.sph(0.2, { p: [0, 0.07, -0.09], s: [1, 1.05, 0.85], c: DK }, 10, 8); for (const x of [-1, 1]) { H.box(0.2, 0.09, 0.17, { p: [x * 0.095, 0.163, -0.24], r: [0.3, x * 0.12, x * 0.42], c: 0x9c9a8b, c2: 0xb3b0a1 }); H.sph(0.042, { p: [x * 0.098, 0.092, -0.235], s: [1.2, 0.62, 0.7], r: [0, 0, x * 0.4], c: F, c2: F2 }, 9, 7); rock(H, 0.105, [x * 0.155, 0.01, -0.185], [0.9, 1.15, 0.9], 0.1); H.box(0.045, 0.14, 0.07, { p: [x * 0.15, -0.1, -0.215], r: [0.1, 0, x * 0.2], c: 0x7c7f78 }); rock(H, 0.09, [x * 0.215, 0.1, -0.03], [0.6, 1.1, 1], 0.3); }
  H.shape([[-0.028, 0.07], [0.028, 0.07], [0.052, -0.035], [0.0, -0.055], [-0.052, -0.035]], 0.085, { p: [0, 0.05, -0.265], r: [-0.18, 0, 0], c: 0x9c9a8b, c2: 0xb3b0a1 }); H.box(0.22, 0.045, 0.08, { p: [0, -0.035, -0.245], c: 0x8a8b80 }); H.box(0.19, 0.02, 0.06, { p: [0, -0.068, -0.235], c: 0x1c1b18 }); rock(H, 0.15, [0, -0.145, -0.165], [1.2, 0.62, 0.95], 0.15); H.box(0.24, 0.085, 0.1, { p: [0, -0.125, -0.25], r: [-0.12, 0, 0], c: 0xa7a393, c2: 0x8a8b80 }); for (let i = 0; i < 7; i++) H.ico(0.04 + rnd(i) * 0.025, 1, { p: [(i - 3) * 0.055, 0.33 - Math.abs(i - 3) * 0.018, -0.02 + rnd(i + 4) * 0.08], s: [1.2, 0.7, 1.2], c: MO, c2: MO2 }); spiral(H, [0, 0.27, -0.215], [-0.5, Math.PI, 0], 0.045); H.at();
  const arm = (u, f, s) => {
    u.sph(0.2, { p: [0, -0.2, 0], s: [1, 1.5, 1], c: DK }, 10, 8); rock(u, 0.3, [s * 0.1, 0.05, 0], [1.1, 0.95, 1.1], 0.3); rock(u, 0.22, [s * 0.03, -0.24, -0.05], [1, 1.15, 1], 0.2); rock(u, 0.2, [-s * 0.02, -0.27, 0.08], [1, 1.2, 1], 0.2); rock(u, 0.15, [s * 0.15, -0.26, 0.02], [1, 1.2, 1], 0.3); rock(u, 0.18, [0, -0.47, 0.0], [1.1, 0.9, 1.1], 0.4);
    // a pad of turf on each shoulder: a pine on one, standing stones on the other
    u.sph(0.28, { p: [s * 0.1, 0.18, 0.01], r: [0, 0, -s * 0.18], s: [1.1, 0.5, 1.1], c: 0x5a4230 }, 14, 8); u.sph(0.28, { p: [s * 0.1, 0.215, 0.01], r: [0, 0, -s * 0.18], s: [1.08, 0.52, 1.08], c: G1, c2: G2 }, 14, 8); for (let i = 0; i < 10; i++) u.cone(0.034, 0.13, 4, { p: [s * 0.1 + Math.cos(i * 0.63) * 0.28, 0.14, 0.01 + Math.sin(i * 0.63) * 0.28], r: [Math.PI, 0, 0], c: G2, c2: G1 }); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.06 + (i % 4) * 0.05, q = petals[i % 4]; u.ico(0.022 + rnd(i) * 0.014, 1, { p: [s * 0.1 + Math.cos(a) * r, 0.355 - r * 0.28, Math.sin(a) * r], c: q[0], c2: q[1] }); }
    if (s < 0) { u.tube([[-0.1, 0.32, 0.02], [-0.14, 0.5, 0.03], [-0.11, 0.68, 0.02]], 0.026, { c: 0x8a4e30, c2: 0xc9774a }, 6, 6); for (const [x, y, r] of [[-0.11, 0.72, 0.14], [0, 0.59, 0.095], [-0.22, 0.56, 0.1]]) u.add(new THREE.IcosahedronGeometry(r, 1), { p: [x, y, 0.02], s: [1.25, 0.62, 1.15], c: 0x2f6a3a, c2: 0x68a84c }); } else for (const [x, z, h] of [[0.06, -0.06, 0.3], [0.19, 0.04, 0.23], [0.05, 0.12, 0.19]]) u.cyl(0.032, 0.055, h, 5, { p: [x, 0.3 + h / 2, z], r: [0, x * 9, (x - 0.1) * -0.5], c: 0x9c9a8b, c2: 0xb9b5a6 });
    // forearm: thicker than the body it hangs from, ending in a fist of boulders
    f.sph(0.22, { p: [0, -0.25, 0], s: [1.1, 1.4, 1.1], c: DK }, 10, 8); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.5; rock(f, 0.175, [Math.cos(a) * 0.12, -0.09, Math.sin(a) * 0.12], [1, 1.15, 1], 0.45); } for (let i = 0; i < 5; i++) { const a = i * 1.257; rock(f, 0.2, [Math.cos(a) * 0.17, -0.29, Math.sin(a) * 0.17], [1, 1.2, 1], 0.35); } rock(f, 0.3, [0, -0.5, 0.01], [1.15, 0.75, 1.1], 0.25);
    // the fist is turned a quarter: palms face each other, backs of the hands outward, thumbs forward
    f.at(0, 0, 0, 0, -s * Math.PI / 2, 0);
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.165; rock(f, 0.125, [x, -0.5 - Math.abs(i - 1.5) * 0.012, -0.27], [0.85, 1.05, 0.95], 0.45); rock(f, 0.11, [x * 1.02, -0.65, -0.25], [0.85, 0.9, 1], 0.1); } rock(f, 0.125, [-s * 0.31, -0.52, -0.09], [0.8, 1.1, 1.1], 0.2); rock(f, 0.1, [-s * 0.3, -0.63, -0.2], [0.85, 0.9, 1.1], 0.1); f.at();
    spiral(f, [s * 0.375, -0.28, 0], [0, s * Math.PI / 2, 0], 0.12); spiral(f, [s * 0.06, -0.26, -0.41], [0, 0, 0], 0.1); spiral(u, [s * 0.385, -0.01, 0], [0, s * Math.PI / 2, 0], 0.085); f.torus(0.235, 0.024, { p: [0, 0.015, 0], r: [1.57, 0, 0], c: tc.main }, 6.283, 5, 16);
  }; arm(aL, fL, -1); arm(aR, fR, 1);
  const U0 = [0, 1, 0], leg = (u, l, s) => {
    rock(u, 0.27, [s * 0.02, -0.04, 0], [1, 1.1, 1.1], 0.3); rock(u, 0.23, [s * 0.05, -0.24, 0.02], [1, 1.15, 1.05], 0.35); rock(u, 0.13, [s * 0.16, -0.3, -0.06], [1, 1.1, 1], 0.3); rock(l, 0.2, [0, 0.0, 0.01], [1.05, 1, 1.05], 0.5); rock(l, 0.18, [0.04, -0.17, 0.02], [1, 1.2, 1], 0.3); rock(l, 0.17, [-0.06, -0.18, 0], [1, 1.2, 1], 0.3);
    l.at(0, -0.3, 0, 0.3, 0, 0); rock(l, 0.22, [0, 0.0, -0.06], [1.1, 0.62, 1.4], 0.4, U0, true); for (const x of [-0.15, 0, 0.15]) rock(l, 0.1, [x, -0.035, -0.32 + Math.abs(x) * 0.3], [0.9, 0.85, 1.2], 0.2, U0, true); l.at();
  }; leg(uL, lL, -1); leg(uR, lR, 1);
  return P.map((g) => g.build());
}

// ---------------------------------------------------------------- weapons (grip at origin, business end towards -z)
const wcache = {};
export function itemGeo(k) {
  if (wcache[k]) return wcache[k]; const g = new Geo();
  const blade = (L, w, c, c2, gc, ridge = true) => { g.shape([[-w, 0], [-w * 0.86, L * 0.84], [0, L], [w * 0.86, L * 0.84], [w, 0]], 0.022, { p: [0, 0, -0.1], r: [-Math.PI / 2, 0, 0], c, c2 }); if (ridge) g.box(w * 0.4, 0.034, L * 0.78, { p: [0, 0, -0.1 - L * 0.4], c: gc }); };
  switch (k) {
    case 'sword0': blade(0.72, 0.034, 0xaab4c0, 0xe3eaf2, 0x8d97a5); g.box(0.2, 0.035, 0.04, { p: [0, 0, -0.1], c: 0x6a5a48 }); g.cyl(0.018, 0.02, 0.17, 7, { r: [1.57, 0, 0], p: [0, 0, 0], c: 0x4a2f22 }); g.sph(0.032, { p: [0, 0, 0.1], c: 0x6a5a48 }, 8, 6); break;
    case 'sword1': blade(0.88, 0.042, 0xc3cedb, 0xffffff, 0x8fa0b5); g.sph(0.085, { p: [0, 0, -0.03], s: [0.95, 0.95, 1.1], c: 0x2c3a55 }, 9, 7); for (let i = 0; i < 4; i++) g.torus(0.085, 0.011, { p: [0, 0, -0.03], r: [0, i * 0.785, 0], c: GOLD }, 6.283, 5, 14); g.sph(0.035, { p: [0, 0, 0.1], c: GOLD }, 8, 6); break;
    case 'axe': g.cyl(0.024, 0.026, 1.75, 7, { p: [0, 0, -0.5], r: [1.57, 0, 0], c: 0x7a5233 }); g.shape([[0.0, 0], [0.12, 0.06], [0.2, 0.34], [0.13, 0.66], [0.02, 0.76], [0.05, 0.44], [0, 0.3]], 0.03, { p: [0.02, 0, -0.78], r: [-1.57, 0, 0], c: 0x9aa6b4, c2: 0xeef3f8 }); g.cone(0.035, 0.24, 5, { p: [0, 0, -1.46], r: [-1.57, 0, 0], c: 0xd5dde6 }); g.tube([[0, 0, -1.2], [-0.1, 0, -1.26], [-0.13, 0, -1.14]], 0.016, { c: 0x8d97a5 }, 6, 5); for (const z of [-0.85, -1.1]) g.cyl(0.036, 0.036, 0.07, 8, { p: [0, 0, z], r: [1.57, 0, 0], c: GOLD }); break;
    case 'claymore': blade(1.28, 0.052, 0xb8c4d2, 0xffffff, 0x7f90a6); for (const s of [-1, 1]) { g.box(0.2, 0.04, 0.045, { p: [s * 0.1, 0, -0.14], r: [0, s * 0.35, 0], c: 0x5a6478 }); for (const a of [0, 1.57, 3.14, 4.71]) g.sph(0.02, { p: [s * 0.21 + Math.cos(a) * 0.022, 0, -0.18 + Math.sin(a) * 0.022], c: GOLD }, 6, 5); } g.cyl(0.02, 0.024, 0.36, 7, { r: [1.57, 0, 0], p: [0, 0, 0.06], c: 0x5f2430 }); g.sph(0.042, { p: [0, 0, 0.26], c: GOLD }, 8, 6); break;
    case 'excalibur': blade(1.3, 0.066, 0x9fe4ff, 0xffffff, 0xffe27a); for (const s of [-1, 1]) g.shape([[0, 0], [0.1, 0.05], [0.26, 0.2], [0.2, 0.04], [0.1, -0.05], [0, -0.05]], 0.05, { p: [0, 0, -0.1], r: [-1.57, 0, s < 0 ? Math.PI : 0], s: s < 0 ? [1, -1, 1] : 1, c: 0xf2c23e, c2: 0xfff0a8 }); g.ico(0.05, 0, { p: [0, 0.01, -0.12], c: 0x4fd8ff }); g.cyl(0.022, 0.026, 0.26, 8, { r: [1.57, 0, 0], p: [0, 0, 0.03], c: 0x234a9a }); for (let i = 0; i < 4; i++) g.torus(0.026, 0.007, { p: [0, 0, -0.05 + i * 0.05], c: GOLD }, 6.283, 4, 10); g.ico(0.05, 1, { p: [0, 0, 0.19], c: 0xf2c23e }); break;
    case 'warhammer': { // a thane's two-handed maul: iron-bound ash, a faceted head and a back spike
      g.cyl(0.026, 0.03, 1.5, 8, { p: [0, 0, -0.42], r: [1.57, 0, 0], c: 0x5a3a28 }); for (let i = 0; i < 5; i++) g.cyl(0.034, 0.034, 0.03, 8, { p: [0, 0, 0.18 - i * 0.075], r: [1.57, 0, 0], c: i % 2 ? GOLD : 0x2b2a36 }); g.sph(0.05, { p: [0, 0, 0.34], c: GOLD }, 8, 6);
      g.box(0.2, 0.17, 0.2, { p: [0.02, 0, -1.1], c: 0x3d4560, c2: 0x6f7b9c }); g.cyl(0.135, 0.11, 0.16, 8, { p: [0.2, 0, -1.1], r: [0, 0, -1.57], c: 0x566079, c2: 0xa9b5d0 }); g.cyl(0.145, 0.145, 0.04, 8, { p: [0.27, 0, -1.1], r: [0, 0, -1.57], c: 0xc9d3e6 }); g.cone(0.085, 0.3, 6, { p: [-0.22, 0, -1.1], r: [0, 0, 1.57], c: 0xc9d3e6 }); g.cone(0.045, 0.22, 6, { p: [0.02, 0, -1.3], r: [-1.57, 0, 0], c: 0xc9d3e6 });
      for (const z of [-1.2, -1.0]) g.box(0.215, 0.185, 0.03, { p: [0.02, 0, z], c: GOLD }); for (const y of [-1, 1]) g.ico(0.04, 1, { p: [0.02, y * 0.09, -1.1], c: 0xc0452f, c2: 0xff9a70 }); break; }
    case 'spear': g.cyl(0.02, 0.022, 1.9, 6, { p: [0, 0, -0.35], r: [1.57, 0, 0], c: 0x8a6240 }); g.shape([[0, 0], [0.055, 0.1], [0, 0.34], [-0.055, 0.1]], 0.025, { p: [0, 0, -1.28], r: [-1.57, 0, 0], c: 0xb9c3d0, c2: 0xffffff }); g.cyl(0.03, 0.03, 0.08, 7, { p: [0, 0, -1.27], r: [1.57, 0, 0], c: GOLD }); break;
    case 'mclub': g.tube([[0, 0, 0.3], [0.03, 0, -0.4], [-0.02, 0, -1.0]], 0.07, { c: 0x7a5233 }, 10, 7); g.cyl(0.26, 0.12, 0.6, 9, { p: [-0.02, 0, -1.2], r: [-1.57, 0, 0], c: 0x6a4630 }); for (let i = 0; i < 9; i++) g.tube([[0, 0, -1.4], [Math.cos(i * 0.7) * 0.24, Math.sin(i * 0.7) * 0.24, -1.55], [Math.cos(i * 0.7) * 0.36, Math.sin(i * 0.7) * 0.36, -1.72]], 0.035, { c: 0x8a6240 }, 5, 5); g.ico(0.24, 1, { p: [0, 0.06, -1.3], s: [1.1, 0.7, 1], c: 0x5d8a35, c2: 0x8db24a }); break;
    case 'gmaul': g.cyl(0.055, 0.06, 1.5, 8, { p: [0, 0, -0.45], r: [1.57, 0, 0], c: 0x6a4630 }); g.box(0.42, 0.62, 0.36, { p: [0, 0, -1.2], c: 0x7d8187, c2: 0xa6aaae }); for (const s of [-1, 1]) g.torus(0.1, 0.018, { p: [s * 0.22, 0, -1.2], r: [0, 1.57, 0], c: 0x8fe8ff }, 5.2, 5, 12); for (const y of [-0.2, 0.2]) g.box(0.46, 0.07, 0.4, { p: [0, y, -1.2], c: 0x4a2f22 }); break;
    case 'bow': case 'longbow': { const L = k === 'bow' ? 0.62 : 0.86, c = k === 'bow' ? 0x8a5a34 : 0xb07a3c; g.tube([[0, L, 0.2], [0, L * 0.8, 0.02], [0, 0.25, -0.06], [0, 0, -0.03], [0, -0.25, -0.06], [0, -L * 0.8, 0.02], [0, -L, 0.2]], 0.02, { c }, 22, 6); g.cyl(0.03, 0.03, 0.16, 8, { p: [0, 0, -0.035], c: k === 'bow' ? 0x4a2f22 : 0x2f6f9e }); g.cyl(0.004, 0.004, L * 2, 4, { p: [0, 0, 0.2], c: 0xf4f0e6 }); if (k !== 'bow') for (const s of [-1, 1]) g.cone(0.025, 0.1, 5, { p: [0, s * (L + 0.02), 0.22], r: [s < 0 ? Math.PI : 0, 0, 0], c: GOLD }); break; }
    case 'ballista': g.box(0.09, 0.1, 1.05, { p: [0, 0, -0.2], c: 0x6a4630 }); g.box(0.05, 0.03, 0.9, { p: [0, 0.065, -0.25], c: 0x3f3d49 }); g.tube([[-0.62, 0.02, -0.3], [-0.35, 0.02, -0.58], [0, 0.02, -0.64], [0.35, 0.02, -0.58], [0.62, 0.02, -0.3]], 0.035, { c: 0x8d97a5 }, 16, 7); g.tube([[-0.62, 0.03, -0.3], [0, 0.07, 0.05], [0.62, 0.03, -0.3]], 0.008, { c: 0xf4f0e6 }, 8, 4); g.cyl(0.022, 0.022, 0.8, 6, { p: [0, 0.1, -0.35], r: [1.57, 0, 0], c: 0x8a6240 }); g.cone(0.05, 0.2, 5, { p: [0, 0.1, -0.84], r: [-1.57, 0, 0], c: 0xe3eaf2 }); g.box(0.07, 0.2, 0.08, { p: [0, -0.12, 0.1], r: [0.3, 0, 0], c: 0x4a2f22 }); for (const s of [-1, 1]) g.torus(0.09, 0.018, { p: [s * 0.1, 0, 0.2], r: [0, 1.57, 0], c: GOLD }, 6.283, 5, 12); break;
    case 'pick1': case 'pick2': case 'pick3': case 'pick4': { const [c, c2] = { pick1: [0x80838c, 0xb9c0cb], pick2: [0xaab6c6, 0xf2f7fc], pick3: [0x3fc4d8, 0xc8fbff], pick4: [0x8e5ae0, 0xe4ccff] }[k]; g.cyl(0.024, 0.028, 0.95, 7, { p: [0, 0, -0.25], r: [1.57, 0, 0], c: 0x7a5233 }); for (const s of [-1, 1]) g.add(new THREE.CylinderGeometry(0.004, 0.05, 0.42, 5), { p: [0, s * 0.2, -0.64], r: [s * 0.32 + (s < 0 ? Math.PI : 0), 0, 0], c, c2 }); g.box(0.09, 0.13, 0.12, { p: [0, 0, -0.67], c: GOLD }); if (k > 'pick2') g.ico(0.05, 0, { p: [0, 0, -0.75], c: c2 }); break; }
    case 'bomb': g.sph(0.15, { p: [0, 0, -0.08], c: 0x2e2c38, c2: 0x5a5868 }); g.cyl(0.05, 0.05, 0.06, 8, { p: [0, 0.15, -0.08], c: 0x8a6a3a }); g.tube([[0, 0.17, -0.08], [0.03, 0.24, -0.08], [0.08, 0.26, -0.05]], 0.013, { c: 0xe9dcc0 }, 6, 5); g.ico(0.035, 0, { p: [0.09, 0.27, -0.04], c: 0xffb52e }); g.torus(0.152, 0.012, { p: [0, 0, -0.08], r: [1.57, 0, 0], c: GOLD }, 6.283, 5, 18); break;
    case 'wallh': for (let i = 0; i < 4; i++) g.box(0.09, 0.5, 0.05, { p: [-0.15 + i * 0.1, 0.1, -0.12], c: i % 2 ? 0x8a6240 : 0x9b6c43 }); g.box(0.44, 0.05, 0.08, { p: [0, 0.2, -0.12], c: 0x5a3e30 }); break;
    case 'ladderh': for (const s of [-1, 1]) g.box(0.045, 0.05, 1.6, { p: [s * 0.15, 0, -0.1], c: 0x8a6240 }); for (let i = 0; i < 6; i++) g.box(0.3, 0.035, 0.04, { p: [0, 0, -0.8 + i * 0.28], c: 0x9b6c43 }); break;
    case 'haggis': g.sph(0.1, { p: [0, 0.03, -0.05], s: [1.25, 0.85, 0.9], c: 0x7a4a30, c2: 0xa86a42 }); g.cyl(0.15, 0.12, 0.03, 12, { p: [0, -0.05, -0.05], c: 0xe9dcc0 }); break;
    case 'shield0': case 'shield1': case 'mshield0': case 'mshield1': { const m = k[0] === 'm', tc = m ? TEAM[+k.at(-1)] : null, R = 0.3, w = m ? tc.main : k === 'shield0' ? 0x9b6c43 : 0x6d3a26; g.cyl(R, R, 0.045, 20, { r: [1.57, 0, 0], c: w }); g.torus(R, 0.026, { c: k === 'shield1' ? GOLD : m ? 0xe8c65a : 0x5a3e30 }, 6.283, 6, 22); g.sph(0.075, { p: [0, 0, -0.03], s: [1, 1, 0.7], c: k === 'shield1' ? GOLD : 0xb9c3d0 }, 10, 7); if (k === 'shield1') { for (let i = 0; i < 12; i++) g.sph(0.018, { p: [Math.cos(i * 0.5236) * 0.21, Math.sin(i * 0.5236) * 0.21, -0.03], c: 0xffe08a }, 5, 4); g.torus(0.14, 0.012, { p: [0, 0, -0.025], c: GOLD }, 6.283, 4, 18); } else for (let i = 0; i < 4; i++) g.box(0.03, 0.42, 0.055, { r: [0, 0, i * 0.785], c: m ? tc.dark : 0x7a5233 }); break; }
    case 'shield2': g.shape([[-0.3, 0.36], [0.3, 0.36], [0.3, 0.02], [0.2, -0.28], [0, -0.48], [-0.2, -0.28], [-0.3, 0.02]], 0.05, { c: 0xdfe6ee }); g.shape([[-0.25, 0.31], [0.25, 0.31], [0.25, 0.03], [0.16, -0.24], [0, -0.41], [-0.16, -0.24], [-0.25, 0.03]], 0.07, { c: 0x2c4f9c }); for (const a of [0.62, -0.62]) g.box(0.07, 0.78, 0.08, { r: [0, 0, a], p: [0, -0.02, 0], s: [1, 0.86, 1], c: 0xffffff }); g.sph(0.06, { p: [0, 0, -0.05], c: GOLD }, 8, 6); break;
    case 'arrow': g.cyl(0.012, 0.012, 0.75, 5, { r: [1.57, 0, 0], c: 0xb08a5a }); g.cone(0.035, 0.12, 4, { p: [0, 0, -0.42], r: [-1.57, 0, 0], c: 0xe3eaf2 }); for (const a of [0, 1.57]) g.box(0.1, 0.008, 0.14, { p: [0, 0, 0.32], r: [0, 0, a], c: 0xf6efe0 }); break;
    case 'bolt': g.cyl(0.03, 0.03, 1.2, 6, { r: [1.57, 0, 0], c: 0x8a6240 }); g.cone(0.08, 0.3, 5, { p: [0, 0, -0.72], r: [-1.57, 0, 0], c: 0xe3eaf2 }); for (const a of [0, 1.57]) g.box(0.22, 0.014, 0.24, { p: [0, 0, 0.5], r: [0, 0, a], c: 0xd8452e }); break;
    case 'ball': g.sph(0.28, { c: 0x2e2c38, c2: 0x6a6878 }); break;
    case 'boulder': g.add(new THREE.DodecahedronGeometry(0.55), { c: 0x77777a, c2: 0xa6a49a }); break;
  }
  return (wcache[k] = g.build());
}

// ---------------------------------------------------------------- crowds (instanced)
const ident = () => Array.from({ length: 10 }, () => new M4()); const cm = toon({ rim: 0.35 });
class Batch {
  constructor(scene, geo, cap, w = 1) { const a = (this.a = new THREE.InstancedMesh(geo, cm, cap)), o = (this.o = new THREE.InstancedMesh(geo, outlineMat(w), cap)); o.instanceMatrix = a.instanceMatrix; a.castShadow = true; a.receiveShadow = false; a.frustumCulled = o.frustumCulled = false; a.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(a, o); this.cap = cap; this.n = 0; a.count = o.count = 0; }
  push(m) { if (this.n < this.cap) m.toArray(this.a.instanceMatrix.array, this.n++ * 16); }
  flush() { this.a.count = this.o.count = this.n; this.a.visible = this.o.visible = this.n > 0; if (this.n) { this.a.instanceMatrix.clearUpdateRanges(); this.a.instanceMatrix.addUpdateRange(0, this.n * 16); this.a.instanceMatrix.needsUpdate = true; } this.n = 0; }
}
const hand = new M4(), off = new M4(), pose = newPose(), mats = ident(), root = new M4(), qy = new THREE.Quaternion(), sc = new V();
export class Crowd {
  constructor(scene) {
    this.b = {}; const mk = (k, geos, cap, w) => (this.b[k] = geos.map((g) => new Batch(scene, g, cap, w)));
    for (const t of [0, 1]) {
      Geo.lod = 0.58; for (const h of [0, 1]) { mk('w' + t + h, humanParts({ team: t, tier: h ? 2 : 1, hair: h * 2 + t, skin: h, helm: 2, kind: 'm' }), 40); mk('a' + t + h, humanParts({ team: t, tier: 0, hair: h + 2 + t, skin: h + 1, helm: 1, kind: 'a' }), 30); }
      Geo.lod = 1; mk('spear' + t, [itemGeo('spear')], 70); mk('sh' + t, [itemGeo('mshield' + t)], 70); mk('bow' + t, [itemGeo('bow')], 40);
      mk('g' + t, giantParts(t), 5, 1.5); mk('t' + t, trollParts(t), 5, 1.4); mk('maul' + t, [itemGeo('gmaul')], 5, 1.4); mk('club' + t, [itemGeo('mclub')], 5, 1.4);
      mk('golem' + t, golemParts(t), 5, 2); mk('h' + t, houndParts(t), 6, 1.2); mk('ram' + t, ramParts(t), 5, 1.2); mk('cat' + t, catParts(t), 5, 1.2);
    }
  }
  /** u: {type, team, x,y,z,yaw, spd, ph, at, st, id, die(0..1), climb} */
  draw(u, t) {
    const T = u.team, ty = u.type; qy.setFromEuler(e.set(u.die ? -u.die * 1.5 : 0, u.yaw, 0, 'YXZ'));
    const S = ty === 8 ? 5.5 : ty === 2 ? 4.15 : ty === 3 ? 3.55 : ty === 4 ? 1.25 : 1 + ((u.id * 7) % 10) * 0.008; const sq = u.born < 1 ? 0.3 + 0.7 * u.born : 1; root.compose(v1.set(u.x, u.y + (u.die ? 0.15 * u.die : 0), u.z), qy, sc.setScalar(S * sq));
    const s = { spd: u.spd, ph: u.ph, t: t + u.id, seed: u.id % 7, anim: 0, at: u.at, climb: u.climb };
    if (ty <= 1 || ty === 7) {
      const ar = ty !== 0, v = (u.id >> 1) & 1; s.bowHeld = ar; if (u.st && ar) s.aim = 1; if (u.st && !ar) s.anim = [10, 3, 2][u.id % 3]; poseHuman(pose, s); if (!ar && !u.st) { pose.aR = 0.75 + pose.aR * 0.3; pose.eR = 0.75; pose.wr = 0; }
      if (!ar) { pose.aL = Math.max(pose.aL, 0.7); pose.eL = 0.9; }
      solve(HUMAN, pose, root, mats); const B = this.b[(ar ? 'a' : 'w') + T + v]; for (let i = 0; i < 10; i++) B[i].push(mats[i]);
      if (ar) { bowMat(mats, pose, off); this.b['bow' + T][0].push(off); } else { weaponMat(mats, pose, HUMAN.la, off); this.b['spear' + T][0].push(off); shieldMat(mats, pose, off, 0.95); this.b['sh' + T][0].push(off); }
    } else if (ty === 2 || ty === 3) {
      s.anim = u.st; poseBrute(pose, s, ty === 3); const D = ty === 2 ? GIANT_D : TROLL_D; solve(D, pose, root, mats); const B = this.b[(ty === 2 ? 'g' : 't') + T]; for (let i = 0; i < 10; i++) B[i].push(mats[i]);
      weaponMat(mats, pose, D.la, off); this.b[(ty === 2 ? 'maul' : 'club') + T][0].push(off);
    } else if (ty === 8) { s.anim = u.st; poseGolem(pose, s, u.duck || 0); solve(GOLEM_D, pose, root, mats); const B = this.b['golem' + T]; for (let i = 0; i < 10; i++) B[i].push(mats[i]); } else if (ty === 4) drawHound(this.b['h' + T], root, u, t); else if (ty === 5) drawRam(this.b['ram' + T], root, u, t); else if (ty === 6) drawCat(this.b['cat' + T], root, u, t);
  }
  flush() { for (const k in this.b) for (const b of this.b[k]) b.flush(); }
}
const Rx = new M4();
export function weaponMat(m, p, la, out) { out.makeTranslation(0, -la, 0); Rx.makeRotationX(-p.wr * Math.PI / 2); return out.multiply(Rx).premultiply(m[5]); }
export function shieldMat(m, p, out, s = 1) { // carried on the left arm, squared to the front when blocking
  hand.copy(m[3]); v1.set(0, -0.2, 0).applyMatrix4(hand); const k = p.block; qy.setFromRotationMatrix(off2.extractRotation(m[0])); q.setFromEuler(e.set(k ? 0.08 : 0.05, k ? 0.25 : 0.75, 0, 'YXZ')); qy.multiply(q); v2.set(k ? 0.02 : -0.08, k ? 0.1 : 0, -0.11).applyQuaternion(qy); const S = m[0].getMaxScaleOnAxis() * s; return out.compose(v1.addScaledVector(v2, S), qy, sc.setScalar(S));
}
export function bowMat(m, p, out) { v1.set(0, -0.27, 0).applyMatrix4(m[3]); qy.setFromRotationMatrix(off2.extractRotation(m[0])); q.setFromEuler(e.set(0, p.aLy, 0.12)); qy.multiply(q); const S = m[0].getMaxScaleOnAxis(); return out.compose(v1, qy, sc.setScalar(S)); }
const off2 = new M4(), v2 = new V();

// ---------------------------------------------------------------- hound, ram, catapult
function houndParts(team) { // body, head, 4 legs, tail
  const tc = TEAM[team], G = Array.from({ length: 7 }, () => new Geo()), c = 0x1f6b4a, c2 = 0x3fae6c, d = 0x154a38, [B, H, a, b, l, r, T] = G;
  B.cap(0.27, 0.75, { p: [0, 0, 0], r: [1.57, 0, 0], c, c2 }); B.sph(0.34, { p: [0, 0.05, -0.42], s: [0.95, 1.05, 1], c, c2 }); for (let i = 0; i < 12; i++) B.cone(0.1, 0.36, 5, { p: [((i % 3) - 1) * 0.12, 0.26, -0.6 + i * 0.09], r: [1.1, 0, ((i % 3) - 1) * -0.4], c: i % 2 ? c2 : d }); for (let i = 0; i < 8; i++) B.cone(0.09, 0.3, 5, { p: [Math.sin(i * 0.8) * 0.25, 0.05 + Math.cos(i * 0.8) * 0.2, -0.62], r: [2.2, 0, Math.sin(i * 0.8)], c: i % 2 ? c2 : d }); B.torus(0.27, 0.04, { p: [0, 0.14, -0.66], r: [0.4, 0, 0], c: tc.main }, 6.283, 6, 16);
  H.sph(0.23, { p: [0, 0.05, -0.1], s: [0.95, 0.95, 1.1], c, c2 }); H.cyl(0.085, 0.15, 0.36, 8, { p: [0, 0, -0.38], r: [-1.57, 0, 0], c: c2 }); H.sph(0.05, { p: [0, 0.05, -0.57], c: 0x141820 }, 7, 5); H.cyl(0.06, 0.1, 0.26, 7, { p: [0, -0.12, -0.31], r: [-1.35, 0, 0], c: d }); for (const s of [-1, 1]) { H.cone(0.08, 0.28, 4, { p: [s * 0.13, 0.28, 0.0], r: [0.2, 0, -s * 0.25], c: d }); H.sph(0.045, { p: [s * 0.1, 0.11, -0.28], c: 0xff5a3c }, 7, 5); H.sph(0.018, { p: [s * 0.1, 0.115, -0.32], c: 0xfff0b0 }, 5, 4); for (const z of [-0.34, -0.46]) H.cone(0.02, 0.08, 4, { p: [s * 0.065, -0.06, z], r: [Math.PI, 0, 0], c: 0xffffff }); }
  for (const g of [a, b, l, r]) { g.cap(0.1, 0.22, { p: [0, -0.14, 0], c }); g.cap(0.065, 0.28, { p: [0, -0.46, 0.03], c: d }); g.sph(0.1, { p: [0, -0.68, -0.05], s: [0.9, 0.6, 1.4], c: c2 }, 8, 6); }
  T.tube([[0, 0, 0], [0.05, 0.12, 0.3], [0.2, 0.35, 0.45], [0.25, 0.6, 0.35], [0.08, 0.68, 0.2]], 0.08, { c: c2 }, 12, 6); return G.map((g) => g.build());
}
const J = new M4();
function drawHound(B, root, u, t) { const m = Math.min(1, u.spd / 3), S = Math.sin(u.ph * 0.9), C = Math.cos(u.ph * 0.9), at = u.st ? strike(u.at, 0, 1, 0, 0.15, 0.4) : 0; B[0].push(joint(J, root, 0, 0.78 + Math.abs(S) * 0.12 * m, at * -0.35, -S * 0.12 * m - at * 0.2, 0, 0)); const body = J.clone(); B[1].push(joint(J, body, 0, 0.2, -0.72, -0.1 + Math.sin(t * 2 + u.id) * 0.06 - at * 0.4, 0, 0)); B[2].push(joint(J, body, -0.18, -0.05, -0.45, S * 0.9 * m, 0, 0)); B[3].push(joint(J, body, 0.18, -0.05, -0.45, (S * 0.8 + C * 0.3) * m, 0, 0)); B[4].push(joint(J, body, -0.17, -0.05, 0.4, -S * 0.9 * m, 0, 0)); B[5].push(joint(J, body, 0.17, -0.05, 0.4, (-S * 0.8 - C * 0.3) * m, 0, 0)); B[6].push(joint(J, body, 0, 0.12, 0.62, 0.2, Math.sin(t * 7) * 0.4, 0)); }
const wheel = (R) => { const g = new Geo(); g.cyl(R, R, 0.16, 14, { r: [0, 0, 1.57], c: 0x8a6240 }); g.torus(R, 0.05, { r: [0, 1.57, 0], c: 0x3f3d49 }, 6.283, 5, 18); g.cyl(0.12, 0.12, 0.24, 8, { r: [0, 0, 1.57], c: GOLD }); for (let i = 0; i < 3; i++) g.box(0.19, R * 1.8, 0.1, { r: [i * 1.047, 0, 0], c: 0x6a4630 }); return g.build(); };
function ramParts(team) {
  const tc = TEAM[team], F = new Geo(), L = new Geo(), w = 0x7a5233, w2 = 0x9b6c43;
  for (const s of [-1, 1]) { F.box(0.28, 0.3, 4.4, { p: [s * 1.1, 0.72, 0], c: w }); for (const z of [-1.7, 0, 1.7]) { F.box(0.2, 2.0, 0.22, { p: [s * 1.1, 1.8, z], c: w2 }); } for (const z of [-0.85, 0.85]) F.box(0.12, 2.3, 0.14, { p: [s * 1.12, 1.75, z], r: [z > 0 ? 0.75 : -0.75, 0, 0], c: w }); for (let i = 0; i < 5; i++) F.box(0.1, 1.62, 0.86, { p: [s * 0.72, 3.1, -1.85 + i * 0.92], r: [0, 0, s * 0.95], c: i % 2 ? tc.roof : shade(tc.roof, 0.8) }); }
  for (const z of [-1.7, 1.7]) { F.box(2.4, 0.2, 0.2, { p: [0, 2.75, z], c: w }); F.box(2.5, 0.2, 0.2, { p: [0, 0.7, z], c: w }); } F.box(0.2, 0.2, 4.9, { p: [0, 3.6, 0], c: 0x5a3e30 }); for (const z of [-2.3, 2.3]) F.cone(0.16, 0.5, 5, { p: [0, 3.9, z], c: GOLD });
  L.cyl(0.27, 0.27, 4.6, 10, { p: [0, 0, -0.5], r: [1.57, 0, 0], c: 0x8a5a38 }); for (const z of [1.2, 0, -1.4, -2.4]) L.cyl(0.31, 0.31, 0.16, 10, { p: [0, 0, z], r: [1.57, 0, 0], c: 0x3f3d49 }); // a bronze boar-tusk head
  L.sph(0.42, { p: [0, 0, -2.95], s: [0.95, 0.95, 1.15], c: 0xb07a34, c2: 0xe0b060 }); L.cyl(0.2, 0.28, 0.4, 9, { p: [0, -0.06, -3.4], r: [-1.57, 0, 0], c: 0xc99244 }); for (const s of [-1, 1]) { L.cone(0.07, 0.42, 5, { p: [s * 0.26, 0.04, -3.42], r: [-0.5, 0, -s * 0.5], c: 0xf0e6c8 }); L.cone(0.1, 0.26, 4, { p: [s * 0.28, 0.4, -2.75], r: [0, 0, -s * 0.4], c: 0xb07a34 }); L.sph(0.055, { p: [s * 0.24, 0.16, -3.25], c: 0xff5a3c }, 6, 5); } for (const z of [-1.3, 1.1]) for (const s of [-1, 1]) L.cyl(0.03, 0.03, 1.35, 4, { p: [s * 0.2, 0.72, z], r: [0, 0, s * -0.3], c: 0xe9dcc0 });
  return [F.build(), L.build(), wheel(0.55)];
}
function drawRam(B, root, u, t) { B[0].push(root); const sw = u.st ? strike(u.at, 1.15, -0.95, 0, 0.55, 0.68) : Math.sin(t * 2) * 0.05; B[1].push(joint(J, root, 0, 1.55 + Math.abs(sw) * 0.08, sw, 0, 0, 0)); for (const s of [-1, 1]) for (const z of [-1.6, 0, 1.6]) B[2].push(joint(J, root, s * 1.38, 0.55, z, -u.ph * 0.5, 0, 0)); }
function catParts(team) {
  const tc = TEAM[team], F = new Geo(), A = new Geo(), w = 0x7a5233, w2 = 0x9b6c43;
  for (const s of [-1, 1]) { F.box(0.3, 0.34, 3.8, { p: [s * 0.95, 0.8, 0], c: w }); F.box(0.26, 2.0, 0.28, { p: [s * 0.95, 1.8, -0.5], c: w2 }); F.box(0.16, 2.3, 0.18, { p: [s * 0.95, 1.7, 0.35], r: [-0.75, 0, 0], c: w }); F.box(0.16, 1.9, 0.18, { p: [s * 0.95, 1.7, -1.1], r: [0.6, 0, 0], c: w }); F.cyl(0.26, 0.26, 0.2, 10, { p: [s * 1.12, 0.95, 0.4], r: [0, 0, 1.57], c: GOLD }); } F.box(2.4, 0.36, 0.36, { p: [0, 2.85, -0.5], c: tc.main }); for (const z of [-1.7, 1.7]) F.box(2.1, 0.28, 0.28, { p: [0, 0.8, z], c: w }); F.cyl(0.2, 0.2, 2.0, 10, { p: [0, 0.95, 0.4], r: [0, 0, 1.57], c: 0xe9dcc0 }); F.cyl(0.16, 0.16, 2.2, 8, { p: [0, 1.0, 1.65], r: [0, 0, 1.57], c: w2 }); for (let i = 0; i < 4; i++) F.add(new THREE.DodecahedronGeometry(0.24), { p: [-0.45 + (i % 3) * 0.42, 1.15 + (i > 2 ? 0.3 : 0), -1.2], c: 0x8a8c8c });
  A.box(0.24, 3.0, 0.22, { p: [0, 1.4, 0], c: w2 }); A.cyl(0.55, 0.3, 0.34, 10, { p: [0, 3.0, -0.12], r: [-1.57, 0, 0], c: w }); A.torus(0.55, 0.06, { p: [0, 3.0, -0.29], c: GOLD }, 6.283, 5, 16); for (const y of [0.6, 1.4, 2.2]) A.box(0.3, 0.14, 0.28, { p: [0, y, 0], c: 0x3f3d49 });
  return [F.build(), A.build(), wheel(0.62)];
}
function drawCat(B, root, u, t) { B[0].push(root); const a = u.st ? strike(u.at, 1.35, -0.12, 1.2, 0.02, 0.45) : 1.2; B[1].push(joint(J, root, 0, 0.95, 0.4, a, 0, 0)); for (const s of [-1, 1]) for (const z of [-1.25, 1.25]) B[2].push(joint(J, root, s * 1.28, 0.62, z, -u.ph * 0.45, 0, 0)); }

// ---------------------------------------------------------------- players: individual meshes so gear can change
function capeTex(t) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), tc = TEAM[t], hx = (n) => '#' + n.toString(16).padStart(6, '0'); g.fillStyle = hx(tc.main); g.fillRect(0, 0, 128, 128); for (let i = 0; i < 128; i += 42) { g.fillStyle = hx(tc.dark) + 'b0'; g.fillRect(i + 5, 0, 12, 128); g.fillRect(0, i + 5, 128, 12); g.fillStyle = '#f4d46ab0'; g.fillRect(i + 25, 0, 3, 128); g.fillRect(0, i + 25, 128, 3); } const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; return x; }
let gMat; function glowMat() { if (gMat) return gMat; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(190,240,255,.9)'); r.addColorStop(0.4, 'rgba(110,210,255,.35)'); r.addColorStop(1, 'rgba(90,190,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (gMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 })); }
const capeM = [null, null];
function capeMat(t) { return (capeM[t] ||= new THREE.MeshToonMaterial({ map: capeTex(t), side: THREE.DoubleSide, gradientMap: GRAD })); }
export class Hero {
  constructor(scene, team, seed) {
    this.team = team; this.seed = seed; this.g = new THREE.Group(); scene.add(this.g); this.mat = toon({ rim: 0.5, flash: true }); this.parts = []; this.mats = ident(); this.pose = newPose(); this.tier = -1; this.wk = this.sk = null;
    for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(undefined, this.mat), o = new THREE.Mesh(undefined, outlineMat(1)); m.matrixAutoUpdate = o.matrixAutoUpdate = false; m.castShadow = true; m.frustumCulled = o.frustumCulled = false; m.add(o); m.ink = o; this.g.add(m); this.parts.push(m); } this.g.matrixAutoUpdate = false;
    const cg = new THREE.PlaneGeometry(0.62, 0.95, 5, 6); cg.translate(0, -0.475, 0); this.cape0 = cg.attributes.position.array.slice(); this.cape = new THREE.Mesh(cg, capeMat(team)); this.cape.matrixAutoUpdate = false; this.cape.castShadow = true; this.cape.frustumCulled = false; this.g.add(this.cape); this.capeA = 0.15;
    // blob of light for Excalibur
    this.glow = new THREE.Sprite(glowMat());  this.glow.visible = false; this.glow.matrixAutoUpdate = false; this.g.add(this.glow);
  }
  setGeo(i, g) { const p = this.parts[i]; p.visible = !!g; if (g) p.geometry = p.ink.geometry = g; }
  gear(tier, weapon, shield) {
    if (tier !== this.tier) { this.tier = tier; humanParts({ team: this.team, tier, hair: this.seed % 6, skin: (this.seed >> 1) % 4, helm: undefined }).forEach((g, i) => this.setGeo(i, g)); }
    if (weapon !== this.wk) { this.wk = weapon; this.setGeo(10, weapon && itemGeo(weapon)); this.glow.visible = weapon === 'excalibur'; } if (shield !== this.sk) { this.sk = shield; this.setGeo(11, shield && itemGeo(shield)); }
  }
  draw(x, y, z, yaw, s, dt, die = 0, scale = 1.04) {
    qy.setFromEuler(e.set(die ? -die * 1.5 : s.leap ? -0.25 : 0, yaw, 0, 'YXZ')); root.compose(v1.set(x, y + die * 0.12, z), qy, sc.setScalar(scale)); poseHuman(this.pose, s); solve(HUMAN, this.pose, root, this.mats);
    const set = (i, m) => { const p = this.parts[i]; p.matrix.copy(m); p.matrixWorldNeedsUpdate = true; }; for (let i = 0; i < 10; i++) set(i, this.mats[i]);
    if (this.wk) { if (this.wk === 'bow' || this.wk === 'longbow') bowMat(this.mats, this.pose, off); else weaponMat(this.mats, this.pose, HUMAN.la, off); set(10, off); if (this.glow.visible) { v1.set(0, 0, -0.75).applyMatrix4(off); const gs = 1.5 + Math.sin(s.t * 5) * 0.12; this.glow.matrix.makeScale(gs, gs, gs).setPosition(v1); this.glow.matrixWorldNeedsUpdate = true; } }
    if (this.sk) { shieldMat(this.mats, this.pose, off); set(11, off); }
    const want = 0.24 + Math.min(1.15, s.spd * 0.13) + (s.air ? 0.5 : 0); this.capeA += (want - this.capeA) * Math.min(1, dt * 6); const P = this.cape.geometry.attributes.position, A = this.cape0; for (let i = 0; i < P.count; i++) { const X = A[i * 3], Y = A[i * 3 + 1], k = -Y / 0.95; P.setXYZ(i, X * (0.72 + k * 0.55), Y * Math.cos(this.capeA * k), -Y * Math.sin(this.capeA * (0.4 + 0.6 * k)) + Math.sin(s.t * (3 + s.spd * 0.8) - k * 4 + X * 3) * 0.045 * k * (1 + s.spd * 0.12)); } P.needsUpdate = true; this.cape.geometry.computeVertexNormals();
    this.cape.matrix.makeTranslation(0, 0.54, 0.175).premultiply(this.mats[0]); this.cape.matrixWorldNeedsUpdate = true;
  }
  dispose(scene) { scene.remove(this.g); }
}
/** The merchant keeps shop behind the stall and never joins the fight. */
export function merchant(scene, team, x, z, yaw) {
  const h = new Hero(scene, team, 4 + team); h.gear(0, null, null); h.cape.visible = false; const g = new Geo(), tc = TEAM[team]; g.box(0.34, 0.62, 0.05, { p: [0, 0.16, -0.2], c: 0xe9dcc0 }); const ap = inked(g.build(), toon({}), 0.8); ap.matrixAutoUpdate = false; h.g.add(ap); const hat = new Geo(); hat.cyl(0.36, 0.36, 0.03, 18, { p: [0, 0.27, 0], c: 0x3f6b4a }); hat.cyl(0.15, 0.2, 0.22, 14, { p: [0, 0.38, 0], c: 0x3f6b4a }); hat.cyl(0.205, 0.205, 0.05, 14, { p: [0, 0.3, 0], c: GOLD }); hat.cone(0.03, 0.34, 4, { p: [0.19, 0.46, 0], r: [0.3, 0, -0.4], c: 0xd8452e }); const hm = inked(hat.build(), toon({}), 0.8); hm.matrixAutoUpdate = false; h.g.add(hm);
  return (t, dt) => { const s = { spd: 0, ph: 0, t, seed: team, anim: 0, at: 1 }; h.draw(x, 0.32, z, yaw + Math.sin(t * 0.5) * 0.2, s, dt, 0, 1.08); ap.matrix.copy(h.mats[0]); hm.matrix.copy(h.mats[1]); ap.matrixWorldNeedsUpdate = hm.matrixWorldNeedsUpdate = true; };
}
/** geometry for shop icons */
export function siegeGeo(k) { if (k === 'golem') { const p = golemParts(1); const m = ident(); solve(GOLEM_D, poseGolem(newPose(), { t: 0, ph: 0, spd: 0, seed: 0, anim: 0, at: 1 }, 0), new M4(), m); return p.map((g, i) => g.clone().applyMatrix4(m[i])); } if (k === 'ram') { const p = ramParts(1); return [p[0].clone(), p[1].clone().translate(0, 1.55, 0)]; } if (k === 'catapult') { const p = catParts(1); p[1].rotateX(0.9).translate(0, 0.95, 0.4); return [p[0], p[1]]; } if (k === 'hound') { const p = houndParts(1); return [p[1]]; } const p = (k === 'giant' ? giantParts : trollParts)(1); p[1].translate(0, k === 'giant' ? 0.7 : 0.66, 0); return [p[0], p[1]]; }
