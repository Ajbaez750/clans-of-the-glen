// Castle visuals: curtain walls, towers, battlements, throne hall and original stained glass.
import * as THREE from 'three';
import { BACK, CHEST, BUTTRESS_D, STAIRS, CANNON, WALL_Y, G, FFA, points, toWorld, faceOut, STAIR_R, STAIR_TURNS } from '../../shared/map.js';
import { Geo, toon, inked, stoneMat, outlineMat, uTime, TEAM, pal, mixc, shade } from './toon.js';

const rng = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296);

// ================================================================ stained glass
const GW = 384, GH = 768;
const JEWEL = ['#d8243c', '#1f5fd0', '#f2b72e', '#1c9a5b', '#8a3bd0', '#ef7a24', '#25b5cf', '#e64c8f'];
function poly(g, pts, fill, lw = 7) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fillStyle = fill; g.fill(); if (lw) { g.lineWidth = lw; g.strokeStyle = '#0d0a12'; g.lineJoin = 'round'; g.stroke(); } }
function curve(g, d, fill, lw = 7, stroke = '#0d0a12') { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (lw) { g.lineWidth = lw; g.strokeStyle = stroke; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } }
function rays(g, x, y, cols, n = 22, r0 = 0, R = 900) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; poly(g, [[x + Math.cos(a) * r0, y + Math.sin(a) * r0], [x + Math.cos(a) * R, y + Math.sin(a) * R], [x + Math.cos(b) * R, y + Math.sin(b) * R], [x + Math.cos(b) * r0, y + Math.sin(b) * r0]], cols[i % cols.length], 4); } }
function disc(g, x, y, r, c, lw = 6) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); if (lw) { g.lineWidth = lw; g.strokeStyle = '#0d0a12'; g.stroke(); } }
function hills(g, y, cols) { curve(g, `M0 ${y}Q80 ${y - 70} 170 ${y - 8}T384 ${y - 36}V768H0Z`, cols[0]); curve(g, `M0 ${y + 60}Q120 ${y + 4} 230 ${y + 62}T384 ${y + 40}V768H0Z`, cols[1]); }
function water(g, y) { const c = ['#1c6fd0', '#2a94dc', '#49bfe6', '#1a56b0', '#1d7fc4']; for (let i = 0; i < 6; i++) { const t = y + i * 34; curve(g, `M0 ${t}Q48 ${t - 22} 96 ${t}T192 ${t}T288 ${t}T384 ${t}V768H0Z`, c[i % 5], 5); } }
function thistle(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); curve(g, 'M-5 40Q-2 120 -6 230H8Q4 120 6 40Z', '#2c8a3e'); for (const m of [-1, 1]) { g.save(); g.scale(m, 1); curve(g, 'M4 190Q40 150 92 160L74 128L104 110L70 104L78 74Q22 104 4 150Z', '#37a64b'); g.restore(); } curve(g, 'M-44 2L-62 -70L-34 -44L-26 -98L-8 -52L0 -108L10 -52L28 -98L34 -44L62 -70L44 2Z', '#b04be0'); curve(g, 'M-46 0Q-56 56 0 64Q56 56 46 0Q0 18 -46 0Z', '#4fbf57'); for (let i = -1; i < 2; i++) curve(g, `M${i * 24 - 12} 14L${i * 24} 46L${i * 24 + 12} 14`, null, 4); g.restore(); }

const SCENES = {
  stag(g) { rays(g, 192, 250, ['#f7c948', '#f59b2d', '#fbe08a', '#ee7c30']); disc(g, 192, 250, 74, '#fff0b8'); hills(g, 520, ['#2f8f55', '#1d6b47']);
    for (const m of [-1, 1]) { g.save(); g.translate(192, 0); g.scale(m, 1); curve(g, 'M18 300Q50 262 60 210Q62 180 48 150L62 146Q80 176 78 206Q104 190 108 158L122 162Q120 210 80 234Q74 268 112 252L116 266Q74 296 38 318Z', '#e9d3a0', 6); curve(g, 'M30 330Q76 306 86 330Q66 356 34 354Z', '#a3592c', 6); g.restore(); }
    curve(g, 'M150 322Q192 290 234 322L224 408Q214 446 192 452Q170 446 160 408Z', '#b86a34'); curve(g, 'M160 400Q110 470 92 610Q192 660 292 610Q274 470 224 400Q192 470 160 400Z', '#96491f'); curve(g, 'M172 440Q192 560 212 440Q192 470 172 440Z', '#f0d9a8', 5); disc(g, 168, 362, 8, '#14101a', 0); disc(g, 216, 362, 8, '#14101a', 0); curve(g, 'M176 428Q192 420 208 428Q204 444 192 446Q180 444 176 428Z', '#2a1a1e', 4); },
  lady(g) { rays(g, 192, 170, ['#274fc0', '#3b7be0', '#5aa8f0', '#1e3d9c', '#7f58d8']); disc(g, 192, 170, 96, '#ffe9a0'); disc(g, 192, 170, 64, '#fffbe0', 4); curve(g, 'M182 70L192 34L202 70L204 400H180Z', '#e8f4ff', 6); curve(g, 'M192 60V400', null, 4); curve(g, 'M134 396Q192 420 250 396L256 420Q192 446 128 420Z', '#f7c12f', 6); curve(g, 'M182 420H202V474H182Z', '#8a2f4a', 6); disc(g, 192, 486, 14, '#f7c12f');
    water(g, 560); curve(g, 'M168 452Q150 470 164 492Q160 540 150 640H236Q226 540 218 492Q232 468 214 450Q192 440 168 452Z', '#f6cfae', 6); curve(g, 'M146 560Q190 590 238 560L262 680H122Z', '#c9f2f0', 6); for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(192, 600 + i * 24, 70 + i * 40, 12 + i * 5, 0, 0, 7); g.lineWidth = 4; g.strokeStyle = '#0d0a12'; g.stroke(); } },
  nessie(g) { rays(g, 280, 190, ['#3a2f8f', '#5b45b8', '#2a2270', '#7a5bd0']); disc(g, 270, 190, 72, '#fdf2c4'); hills(g, 420, ['#2d5f8f', '#24746a']); water(g, 500);
    curve(g, 'M84 600Q60 470 110 400Q150 340 130 290Q118 252 150 236Q196 218 226 262Q232 282 204 284L176 286Q196 350 168 420Q136 500 170 600Z', '#2fae86'); curve(g, 'M112 590Q96 480 138 410Q160 366 152 310', null, 5); disc(g, 172, 258, 8, '#fff6c8', 5); for (const [x, w, h] of [[232, 48, 84], [316, 36, 56]]) curve(g, `M${x - w} 604Q${x - w * 0.8} ${604 - h * 1.5} ${x} ${604 - h * 1.5}Q${x + w * 0.8} ${604 - h * 1.5} ${x + w} 604Z`, '#27977c'); water(g, 604); for (const [x, y] of [[60, 120], [120, 70], [330, 80], [40, 240]]) poly(g, [[x, y - 16], [x + 5, y - 5], [x + 16, y], [x + 5, y + 5], [x, y + 16], [x - 5, y + 5], [x - 16, y], [x - 5, y - 5]], '#ffe27a', 4); },
  thistle(g) { rays(g, 192, 260, ['#f3e3b2', '#e7c878', '#f9f0cf', '#dfae55']); hills(g, 600, ['#3a9a52', '#257a46']); thistle(g, 192, 262, 1.55); thistle(g, 82, 430, 0.85); thistle(g, 302, 430, 0.85); },
  cross(g) { rays(g, 192, 270, ['#0f6f72', '#17969a', '#0b5560', '#2bb8a6']); hills(g, 620, ['#4a8f3a', '#2f6f37']); poly(g, [[160, 110], [224, 110], [214, 226], [320, 214], [320, 282], [214, 270], [232, 640], [152, 640], [170, 270], [64, 282], [64, 214], [170, 226]], '#f0b63a'); g.lineWidth = 34; g.strokeStyle = '#0d0a12'; g.beginPath(); g.arc(192, 248, 92, 0, 7); g.stroke(); g.lineWidth = 22; g.strokeStyle = '#d8394c'; g.stroke(); disc(g, 192, 248, 36, '#c22c44'); disc(g, 192, 248, 16, '#ffe9a0'); for (let i = 0; i < 6; i++) { const y = 340 + i * 48; poly(g, [[192, y - 20], [212, y], [192, y + 20], [172, y]], ['#c22c44', '#1f5fd0'][i % 2], 5); } for (const [x, y] of [[192, 150], [108, 248], [276, 248]]) poly(g, [[x, y - 18], [x + 18, y], [x, y + 18], [x - 18, y]], '#1f5fd0', 5); },
  unicorn(g) { rays(g, 120, 150, ['#e86a8f', '#f29cb0', '#c64a86', '#f7c3c0']); disc(g, 110, 150, 60, '#fff3c0'); hills(g, 560, ['#3d9a62', '#237050']);
    curve(g, 'M236 198L300 60L262 206Z', '#f7c12f', 6); curve(g, 'M96 640Q90 480 160 396Q196 344 196 280L208 226L230 250Q276 262 296 322L312 372Q300 396 268 384Q244 366 236 366Q262 450 262 520Q268 590 280 640Z', '#f7f6ff'); curve(g, 'M208 226Q150 250 152 310Q112 330 122 392Q78 420 90 480Q52 510 66 590Q92 520 124 500Q122 440 160 420Q156 360 190 340Q188 290 214 262Z', '#6f8df0', 6); disc(g, 248, 300, 9, '#2a2050', 0); curve(g, 'M288 366Q296 372 304 366', null, 4); curve(g, 'M134 520Q196 560 262 520L264 546Q196 586 130 546Z', '#e0b030', 5); },
};
function shatter(c, seed, n, round) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(seed), img = g.getImageData(0, 0, w, h), D = img.data, cs = Math.sqrt(w * h / n), cw = Math.ceil(w / cs), ch = Math.ceil(h / cs), S = [];
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) S.push([(i + 0.1 + R() * 0.8) * cs, (j + 0.1 + R() * 0.8) * cs, 0.78 + R() * 0.5, (R() - 0.5) * 26]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ci = x / cs | 0, cj = y / cs | 0; let a = 1e9, b = 1e9, k = null;
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) { if (i < 0 || j < 0 || i >= cw || j >= ch) continue; const s = S[j * cw + i], d = (s[0] - x) ** 2 + (s[1] - y) ** 2; if (d < a) { b = a; a = d; k = s; } else if (d < b) b = d; }
    const e = Math.sqrt(b) - Math.sqrt(a), o = (y * w + x) * 4; let m = k[2] * (0.93 + 0.1 * Math.sin(x * 0.07 + y * 0.23 + k[3])); m *= 1 + 0.22 * Math.max(0, 1 - Math.sqrt(a) / (cs * 0.6)); if (e < 2.6) m = 0.1; else if (e < 4.2) m *= 0.7;
    D[o] = Math.min(255, D[o] * m + k[3] * (m > 0.2)); D[o + 1] = Math.min(255, D[o + 1] * m); D[o + 2] = Math.min(255, D[o + 2] * m - k[3] * (m > 0.2));
  }
  g.putImageData(img, 0, 0);
}
const glassCache = {};
export function glassTex(name) {
  if (glassCache[name]) return glassCache[name];
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  if (name.startsWith('rose')) {
    c.width = c.height = 640; const r = 320, warm = name === 'rose1'; g.translate(r, r); const P = warm ? ['#e0263c', '#f7b52c', '#f07a26', '#8e2be0', '#ffd975'] : ['#1f62dc', '#27b9d8', '#7b40dc', '#f7c43a', '#d82f62'];
    disc(g, 0, 0, r, '#140f1a', 0);
    for (let k = 0; k < 24; k++) { const a = k / 24 * 6.2832, b = (k + 1) / 24 * 6.2832; g.beginPath(); g.arc(0, 0, 306, a, b); g.arc(0, 0, 244, b, a, true); g.closePath(); g.fillStyle = JEWEL[(k * 3) % 8]; g.fill(); g.lineWidth = 8; g.strokeStyle = '#0d0a12'; g.stroke(); }
    for (let k = 0; k < 12; k++) { g.save(); g.rotate(k / 12 * 6.2832); curve(g, 'M0 -84Q-52 -150 -34 -206Q0 -252 34 -206Q52 -150 0 -84Z', P[k % 3], 9); curve(g, 'M0 -120Q-22 -166 0 -206Q22 -166 0 -120Z', P[3 + k % 2], 6); disc(g, 64, -222, 14, P[4], 6); g.restore(); }
    for (let k = 0; k < 8; k++) { g.save(); g.rotate(k / 8 * 6.2832); curve(g, 'M0 -18Q-34 -58 0 -96Q34 -58 0 -18Z', P[(k % 2) + 1], 7); g.restore(); } disc(g, 0, 0, 34, P[4], 8); for (let k = 0; k < 3; k++) { g.save(); g.rotate(k * 2.0944); curve(g, 'M0 0Q22 -6 16 -22Q4 -32 -6 -20', null, 6); g.restore(); }
    g.setTransform(1, 0, 0, 1, 0, 0); shatter(c, warm ? 5 : 9, 520);
  } else {
    c.width = GW; c.height = GH; g.save(); SCENES[name](g); g.restore();
    const bw = 34; let k = name.length; // jewelled border
    for (let y = 0; y < GH; y += 48) for (const x of [0, GW - bw]) { g.fillStyle = JEWEL[(k++ * 3) % 8]; g.fillRect(x, y, bw, 48); g.lineWidth = 6; g.strokeStyle = '#0d0a12'; g.strokeRect(x, y, bw, 48); poly(g, [[x + bw / 2, y + 8], [x + bw - 6, y + 24], [x + bw / 2, y + 40], [x + 6, y + 24]], '#fbe7a0', 4); }
    for (let x = bw; x < GW - bw; x += 45.2) for (const y of [0, GH - bw]) { g.fillStyle = JEWEL[(k++ * 3) % 8]; g.fillRect(x, y, 45.2, bw); g.strokeRect(x, y, 45.2, bw); }
    shatter(c, name.length * 13 + name.charCodeAt(0), 300);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return (glassCache[name] = t);
}
const archPts = (w, h, n = 8) => { const p = [[-w / 2, 0], [w / 2, 0]], y = h - w * 0.95; for (let i = 0; i <= n; i++) { const a = i / n; p.push([w / 2 * Math.cos(a * Math.PI / 2) ** 0.8, y + (h - y) * Math.sin(a * Math.PI / 2)]); } for (let i = n - 1; i >= 0; i--) { const a = i / n; p.push([-w / 2 * Math.cos(a * Math.PI / 2) ** 0.8, y + (h - y) * Math.sin(a * Math.PI / 2)]); } return p; };
function lancetGeo(w, h) { const s = new THREE.Shape(archPts(w, h).map((p) => new THREE.Vector2(...p))), g = new THREE.ShapeGeometry(s), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / w + 0.5, P.getY(i) / h); return g; }

// ================================================================ castle
export function buildCastles(scene, W, quality) {
  const out = points.map((_, t) => buildCastle(scene, W, t, quality)); return out;
}
function buildCastle(world, W, t, quality) {
  // drawn once in the first castle's place, then turned: half a circle for blue, quarter turns in a free for all
  const scene = new THREE.Group(); scene.rotation.y = faceOut(t); world.add(scene); const odd = t % 2;
  const C = { t, gates: [], cannons: [] }, s = 1, tc = TEAM[pal(t)], Z = (d) => G + d, [B0, B1] = BACK, [S1, S2] = STAIRS.map((q) => q[1]);
  const S = new Geo(), P = new Geo(), I = new Geo(), E = new Geo(); // stone, painted parts, interior stone, things that glow
  const [base, lite, dark] = tc.stone || (t === 0 ? [0xa08c7c, 0xbba794, 0x7d6a5e] : [0x8f939c, 0xaab0b8, 0x6c717c]);
  const ext = (g, x0, x1, d0, d1, y0, y1, c) => { const a = Z(d0), b = Z(d1); g.ext(x0, x1, y0, y1, Math.min(a, b), Math.max(a, b), c); };
  const crenX = (x0, x1, d0, d1, y, g = S) => { ext(g, x0, x1, d0, d1, y, y + 0.55, lite); const L = x1 - x0, n = Math.max(1, Math.round(L / 2.1)), st = L / n; for (let i = 0; i < n; i++) ext(g, x0 + i * st + st * 0.2, x0 + i * st + st * 0.82, d0, d1, y + 0.55, y + 1.45, base); };
  const crenD = (d0, d1, x0, x1, y, g = S) => { ext(g, x0, x1, d0, d1, y, y + 0.55, lite); const L = d1 - d0, n = Math.max(1, Math.round(L / 2.1)), st = L / n; for (let i = 0; i < n; i++) ext(g, x0, x1, d0 + i * st + st * 0.2, d0 + i * st + st * 0.82, y + 0.55, y + 1.45, base); };
  const corbels = (x0, x1, d, y) => { const n = Math.round((x1 - x0) / 1.25); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; ext(S, x - 0.2, x + 0.2, d - 0.35, d + 0.05, y - 0.75, y - 0.1, dark); } ext(S, x0 - 0.2, x1 + 0.2, d - 0.4, d + 0.05, y - 0.12, y + 0.08, lite); };
  const corbelsD = (d0, d1, x, sx, y) => { const n = Math.round((d1 - d0) / 1.25); for (let i = 0; i <= n; i++) { const d = d0 + (d1 - d0) * i / n; ext(S, Math.min(x, x + sx * 0.35), Math.max(x, x + sx * 0.35), d - 0.2, d + 0.2, y - 0.75, y - 0.1, dark); } ext(S, Math.min(x, x + sx * 0.4), Math.max(x, x + sx * 0.4), d0, d1, y - 0.12, y + 0.08, lite); };
  const crown = (x, d, r, y, door) => { const n = Math.round(r * 3.6); S.cyl(r + 0.35, r + 0.02, 0.7, 26, { p: [x, y - 0.35, Z(d)], c: dark }); for (let i = 0; i < n * 2; i++) { const a = (i + 0.5) / (n * 2) * Math.PI * 2; if (door !== undefined && Math.abs(Math.atan2(Math.sin(a - door), Math.cos(a - door))) < 0.34) continue; const hi = i % 2 === 0, L = Math.PI * 2 * r / (n * 2) * 1.06; S.box(L, hi ? 1.45 : 0.55, 0.55, { p: [x + Math.cos(a) * (r - 0.05), y + (hi ? 0.72 : 0.27), Z(d) + Math.sin(a) * (r - 0.05)], r: [0, -a + Math.PI / 2, 0], c: hi ? base : lite }); } };
  const slit = (x, y, z, ry) => { P.box(0.26, 1.5, 0.12, { p: [x, y, z], r: [0, ry, 0], c: 0x221c26 }); P.box(0.75, 0.22, 0.12, { p: [x, y + 0.1, z], r: [0, ry, 0], c: 0x221c26 }); };
  const tower = (x, d, r, h, o = {}) => { S.cyl(r, r * (o.flare ?? 1.05), h, 28, { p: [x, h / 2, Z(d)], c: base }); S.cyl(r * 1.06, r * 1.16, 1.4, 28, { p: [x, 0.5, Z(d)], c: dark }); if (h > 11) S.cyl(r * 1.03, r * 1.03, 0.35, 28, { p: [x, h * 0.55, Z(d)], c: lite }); };
  const coneRoof = (x, d, r, y, h, g = P) => { g.cyl(r + 0.5, r + 0.55, 0.3, 22, { p: [x, y, Z(d)], c: 0x5a3e30 }); const n = 5; for (let k = 0; k < n; k++) { const a = k / n, b = (k + 1) / n; g.cyl((r + 0.55) * (1 - b) + 0.02, (r + 0.75) * (1 - a), h / n, 22, { p: [x, y + 0.15 + h * (a + b) / 2, Z(d)], c: shade(tc.roof, 0.92 + (k % 2) * 0.16) }, true); } g.cyl(0.05, 0.07, 2.2, 5, { p: [x, y + h + 0.9, Z(d)], c: 0x3a3036 }); g.sph(0.17, { p: [x, y + h + 0.1, Z(d)], c: 0xe9b93c }, 8, 6); C.flags.push([x, y + h + 1.65, Z(d), 1.7]); };
  C.flags = []; C.torch = [];

  // ---- curtain wall
  ext(S, -32, -4, 0, 5, -0.5, WALL_Y, base); ext(S, 4, 32, 0, 5, -0.5, WALL_Y, base); ext(S, -4, 4, 0, 5, 7, WALL_Y, base);
  ext(S, -32, -27, 5, B0, -0.5, WALL_Y, base); ext(S, 27, 32, 5, B0, -0.5, WALL_Y, base); ext(S, -32, -3.5, B0, B1, -0.5, WALL_Y, base); ext(S, 3.5, 32, B0, B1, -0.5, WALL_Y, base); ext(S, -3.5, 3.5, B0, B1, 6.5, WALL_Y, base);
  for (const x of [-12.7, 12.7]) { ext(S, x - 1, x + 1, -0.8, 0, -0.5, 6.4, base); S.box(2, 0.9, 1.1, { p: [x, 6.5, Z(-0.3)], r: [s * 0.7, 0, 0], c: lite }); }
  for (const d of BUTTRESS_D) for (const x of [-32, 32]) ext(S, Math.min(x, x * 1.03), Math.max(x, x * 1.03), d - 1, d + 1, -0.5, 6.6, base);
  crenX(-29, 29, 0, 0.5, WALL_Y); crenX(-29, -15, B1 - 0.5, B1, WALL_Y); crenX(15, 29, B1 - 0.5, B1, WALL_Y); crenD(3, B1 - 3, -32, -31.5, WALL_Y); crenD(3, B1 - 3, 31.5, 32, WALL_Y);
  crenX(-27, 27, 4.5, 5, WALL_Y); crenX(-27, -5, B0, B0 + 0.5, WALL_Y); crenX(5, 27, B0, B0 + 0.5, WALL_Y); crenD(5, S1 - 1.7, -27.5, -27, WALL_Y); crenD(S1 + 1.7, B0, -27.5, -27, WALL_Y); crenD(5, S2 - 1.7, 27, 27.5, WALL_Y); crenD(S2 + 1.7, B0, 27, 27.5, WALL_Y);
  corbels(-28, -12, 0, WALL_Y); corbels(12, 28, 0, WALL_Y); corbelsD(4, B1 - 4, -32, -1, WALL_Y); corbelsD(4, B1 - 4, 32, 1, WALL_Y);
  for (const x of [-25, -17, 17, 25]) slit(x, 5.6, Z(-0.03), 0); for (const d of [10, 22, 37]) for (const x of [-32.03, 32.03]) slit(x, 5.6, Z(d), Math.PI / 2);
  // a crow-stepped gable over the throne room gate
  for (let i = 0; i < 5; i++) ext(S, -5 + i * 0.95, 5 - i * 0.95, B0, B0 + 0.6, WALL_Y + (i ? 1.7 + i * 0.75 : 0), WALL_Y + 2.45 + i * 0.75, i % 2 ? lite : base); P.sph(0.3, { p: [0, 15.75, Z(B0 + 0.3)], c: 0xe9b93c });
  // hoardings and ivy
  const R = rng(5 + t * 9); for (let i = 0; i < 26; i++) { const side = i % 3, u = R(), hgt = 2.5 + R() * 5.5; const x = side === 0 ? (R() < 0.5 ? -1 : 1) * (13 + u * 13) : (side === 1 ? -32.05 : 32.05), d = side === 0 ? -0.05 : 7 + Math.floor(u * 3) * 12 + R() * 4; const n = Math.round(hgt * 3.2); for (let k = 0; k < n; k++) { const f = k / n, w = (1 - f) * 1.1 + 0.15, o = (R() - 0.5) * 2 * w, r = 0.3 - f * 0.12 + R() * 0.1; P.ico(r, 0, { p: side === 0 ? [x + o, 0.2 + f * hgt, Z(d)] : [x, 0.2 + f * hgt, Z(d + o)], r: [R() * 3, R() * 3, 0], s: side === 0 ? [1, 1, 0.5] : [0.5, 1, 1], c: [0x3c6b2c, 0x4c7e33, 0x5f9340][k % 3], c2: [0x5f9340, 0x7fa544, 0x8db24a][k % 3] }); } }
  // steps to the front cannon towers and the keep roof
  for (const sx of [-1, 1]) for (const e0 of [0.5, B1 - 2.4]) for (let i = 0; i < 10; i++) { const a = (23.4 + i * 0.6) * sx, b = (i === 9 ? 30 : 24 + i * 0.6) * sx; ext(S, Math.min(a, b), Math.max(a, b), e0, e0 + 1.9, WALL_Y, WALL_Y + 0.25 * (i + 1), lite); }
  for (let i = 0; i < 7; i++) ext(S, -2.2, 2.2, 45.9 + i * 0.3, 48, WALL_Y + 0.25 * i, WALL_Y + 0.25 * (i + 1), lite);
  // ---- four corner towers, two gate pillars
  for (const sx of [-1, 1]) {
    tower(34 * sx, -2, 6, 12.5); crown(34 * sx, -2, 6, 12.5, Math.atan2(3.6 * s, -sx * 5)); S.cyl(1.35, 1.6, 1.1, 14, { p: [CANNON.x * sx, 13, Z(CANNON.d)], c: dark });
    for (const a of [-0.9, 0, 0.9]) slit(34 * sx + Math.sin(a + sx * 0.5) * 6.2, 7, Z(-2) - s * Math.cos(a + sx * 0.5) * 6.2, -s * (a + sx * 0.5) * 1);
    const bd = B1 + 2; tower(34 * sx, bd, 6, 12.5); crown(34 * sx, bd, 6, 12.5, Math.atan2(-3.6, -sx * 5)); S.cyl(1.35, 1.6, 1.1, 14, { p: [CANNON.x2 * sx, 13, Z(CANNON.d2)], c: dark });
    for (const a of [-0.8, 0, 0.8]) slit(34 * sx + Math.sin(a + sx * 0.7) * 6.2, 7, Z(bd) + Math.cos(a + sx * 0.7) * 6.2, a + sx * 0.7); C.flags.push([34 * sx + sx * 5, 16.2, Z(bd + 2.4), 1.7]); P.cyl(0.05, 0.07, 4, 5, { p: [34 * sx + sx * 5, 14.6, Z(bd + 2.4)], c: 0x3a3036 });
    tower(8 * sx, -1, 3.5, 14, { flare: 1.08 }); crown(8 * sx, -1, 3.55, 14); for (const y of [5, 10]) slit(8 * sx, y, Z(-1) - s * 3.62, 0);
    // great banners down the gate pillars
    const bx = 8 * sx, bz = Z(-1) - s * 3.75; P.box(2.3, 0.16, 0.2, { p: [bx, 9.0 + 2.6, bz], c: 0x5a3e30 });
    C.drapes = C.drapes || []; C.drapes.push([bx, 11.5, bz - s * 0.06, 2.0, 6.2]);
    // lanterns
    P.box(0.14, 0.14, 1.1, { p: [4.6 * sx, 4.4, Z(-0.4)], c: 0x2a2630 }); E.cyl(0.24, 0.2, 0.55, 6, { p: [4.6 * sx, 4.0, Z(-0.85)], c: 0xffc95a }); P.cone(0.34, 0.3, 6, { p: [4.6 * sx, 4.42, Z(-0.85)], c: 0x2a2630 });
  }
  // gate arch dressing and shield of the clan
  for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; S.box(0.75, 0.95, 0.5, { p: [Math.cos(a) * 4.05, 5.0 + Math.sin(a) * 2.5, Z(-0.12)], r: [0, 0, a - Math.PI / 2], c: i % 2 ? lite : dark }); } ext(S, -4.4, -3.7, -0.35, 0.1, 0, 5.2, lite); ext(S, 3.7, 4.4, -0.35, 0.1, 0, 5.2, lite);
  shieldDecor(P, 0, 9.0, Z(-0.25), s, tc, 1.15);
  // ---- spiral stair towers
  for (const [x, d, side] of STAIRS) {
    const z = Z(d), a0 = Math.atan2(0, -side), n = 28, H = 14; // wall as panels so the two doorways stay open
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * Math.PI * 2, L = 2 * Math.PI * 4.2 / n * 1.03, near = (b, h) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < h; const o = { r: [0, -a + Math.PI / 2, 0], c: base }, px = x + Math.cos(a) * 3.9, pz = z + Math.sin(a) * 3.9;
      const seg = (y0, y1) => S.box(L, y1 - y0, 0.6, { ...o, p: [px, (y0 + y1) / 2, pz] });
      if (near(a0, 0.36)) { seg(3.3, H); } else if (near(a0 + Math.PI, 0.36)) { seg(0, WALL_Y - 0.1); seg(13.2, H); } else if (i % 7 === 3) { seg(0, 5.5); seg(7, H); } else seg(0, H);
    }
    S.cyl(4.5, 4.5, 0.5, 28, { p: [x, H, z], c: lite }); I.cyl(0.55, 0.55, H, 10, { p: [x, H / 2, z], c: lite }); coneRoof(x, d, 4.3, H + 0.25, 5.2);
    const N = 34, tot = STAIR_TURNS * Math.PI * 2; for (let i = 0; i <= N; i++) { const a = a0 + s * (i + 0.5) / N * tot, y = WALL_Y * Math.min(1, (i + 0.6) / N); I.box(3.35, 0.3, 1.32, { p: [x + Math.cos(a) * 2.15, y - 0.15, z + Math.sin(a) * 2.15], r: [0, -a, 0], c: i % 2 ? 0x9c948a : 0x8a8278 }); }
    for (const k of [0.25, 0.7]) { const a = a0 + s * k * tot + 0.4; P.cyl(0.07, 0.05, 0.5, 5, { p: [x + Math.cos(a) * 3.3, WALL_Y * k + 2.2, z + Math.sin(a) * 3.3], c: 0x5a3e30 }); E.ico(0.17, 1, { p: [x + Math.cos(a) * 3.25, WALL_Y * k + 2.55, z + Math.sin(a) * 3.25], s: [1, 1.5, 1], c: 0xffa53a, c2: 0xfff0a0 }); C.torch.push([x + Math.cos(a) * 3.25, WALL_Y * k + 2.7, z + Math.sin(a) * 3.25]); }
    P.box(0.16, 0.16, 2.4, { p: [x - side * 4.35, 3.35, z], c: 0x5a3e30 });
  }
  // ---- the keep
  ext(S, -15, -13.5, B1, 75, -0.5, 12, base); ext(S, 13.5, 15, B1, 75, -0.5, 12, base); ext(S, -15, 15, 48, B1, WALL_Y, 12, base); ext(S, -13.5, 13.5, 73.5, 75, -0.5, 12, base); ext(S, -13.5, 13.5, B1, 73.5, 11.2, 12, dark);
  crenX(-15, -2.2, 48, 48.5, 12); crenX(2.2, 15, 48, 48.5, 12); crenD(48.5, 69.5, -15, -14.5, 12); crenD(48.5, 69.5, 14.5, 15, 12); crenX(-11, 11, 74.5, 75, 12); corbelsD(51, 69, -15, -1, 12); corbelsD(51, 69, 15, 1, 12);
  for (const sx of [-1, 1]) { tower(15 * sx, 73, 4, 18); crown(15 * sx, 73, 4.1, 18); coneRoof(15 * sx, 73, 2.9, 18.6, 6); slit(15 * sx, 13.5, Z(73) - s * 4.1, 0); for (const d of [55.2, 62]) ext(S, Math.min(15 * sx, 16.3 * sx), Math.max(15 * sx, 16.3 * sx), d - 0.6, d + 0.6, -0.5, 10, base); }
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; S.box(0.8, 0.9, 0.5, { p: [Math.cos(a) * 3.55, 4.4 + Math.sin(a) * 2.35, Z(B0 - 0.15)], r: [0, 0, a - Math.PI / 2], c: i % 2 ? lite : dark }); }
  ext(S, -5.2, 5.2, B0 - 1.7, B0, -0.5, 0.06, lite); ext(I, -3.5, 3.5, B0, B1, -0.3, 0.04, 0x8f8478); ext(P, -2.1, 2.1, B0, 49.2, 0.04, 0.09, tc.main);
  for (const sx of [-1, 1]) C.drapes.push([10.6 * sx, 9.6, Z(B0 - 0.12), 1.9, 6.4]);
  // ---- throne hall interior
  const ic = 0xb9ab9a, il = 0xd8ccb8; ext(I, -13.5, 13.5, 49.5, 73.5, -0.3, 0.03, 0x8f8478);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) ext(I, -13.5 + i * 3, -10.5 + i * 3, 49.5 + j * 3, 52.5 + j * 3, 0.0, 0.05, 0xc9bda6);
  ext(P, -2.1, 2.1, 49.2, 66, 0.05, 0.1, tc.main); for (const x of [-2.1, 1.75]) ext(P, x, x + 0.35, 49.2, 66, 0.06, 0.115, 0xe9b93c);
  ext(I, -5, 5, 65.5, 73.5, 0, 0.3, il); ext(I, -4, 4, 66.6, 73.5, 0.3, 0.6, ic); ext(I, -3, 3, 67.7, 73.5, 0.6, 0.9, il); ext(P, -1.6, 1.6, 65.4, 73, 0.9, 0.93, tc.main); for (const [a, y] of [[65.45, 0.0], [66.55, 0.3], [67.65, 0.6]]) ext(P, -1.6, 1.6, a, a + 1.12, y + 0.3, y + 0.33, tc.main);
  for (const sx of [-1, 1]) for (const d of [55, 62, 69]) { const x = 8.2 * sx, z = Z(d); I.cyl(0.5, 0.5, 8, 12, { p: [x, 4, z], c: il }); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; I.cyl(0.14, 0.14, 7.6, 6, { p: [x + Math.cos(a) * 0.5, 4, z + Math.sin(a) * 0.5], c: ic }); } I.cyl(0.95, 0.6, 0.8, 12, { p: [x, 8.1, z], c: ic }); I.cyl(0.7, 0.95, 0.7, 12, { p: [x, 0.35, z], c: ic }); for (let k = 0; k < 8; k++) P.ico(0.17, 0, { p: [x + Math.cos(k * 0.785) * 0.8, 8.2, z + Math.sin(k * 0.785) * 0.8], c: 0xe9b93c });
    // ribs springing to the vault
    for (const [tx, td] of [[0, d], [13.4 * sx, d], [x, d + 3.5], [x, d - 3.5]]) { const mx = (x + tx) / 2, mz = Z((d + td) / 2); I.tube([[x, 8.3, z], [x + (tx - x) * 0.35, 10.1, z + (Z(td) - z) * 0.35], [tx, 11.05, Z(td)]], 0.2, { c: il }, 8, 6); }
    P.box(0.1, 0.1, 0.5, { p: [x - 0.6 * sx, 3.4, z], c: 0x2a2630 }); P.cyl(0.2, 0.1, 0.3, 6, { p: [x - 0.75 * sx, 3.5, z], c: 0x2a2630 }); E.ico(0.18, 1, { p: [x - 0.75 * sx, 3.85, z], s: [1, 1.6, 1], c: 0xffa53a, c2: 0xfff0a0 }); C.torch.push([x - 0.75 * sx, 4.0, z]); }
  // glass
  const win = (name, w, h, x, y, z, ry, inner = true) => { const g = lancetGeo(w, h), m = glassMat(name, inner); const M = new THREE.Mesh(g, m); M.position.set(x, y, z); M.rotation.y = ry; scene.add(M); const fr = archPts(w + 0.16, h + 0.1).map((p) => [p[0], p[1], 0]); fr.push(fr[0]); const G2 = inner ? I : S; G2.at(x, y - 0.05, z, 0, ry, 0); for (let i = 0; i < fr.length - 1; i++) { const a = fr[i], b = fr[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); G2.box(L + 0.16, 0.26, 0.36, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], r: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])], c: inner ? il : lite }); } G2.at(); };
  const names = odd ? [['lady', 'nessie', 'thistle', 'unicorn'], ['cross', 'stag', 'lady', 'nessie']] : [['stag', 'thistle', 'cross', 'lady'], ['unicorn', 'nessie', 'stag', 'thistle']];
  const ds = [51.9, 58.5, 65.5, 71.5]; for (const sx of [-1, 1]) ds.forEach((d, i) => { const n = names[sx < 0 ? 0 : 1][i]; win(n, i === 3 || !i ? 2.7 : 3.7, 7.6, 13.44 * sx, 1.7, Z(d), -sx * Math.PI / 2); if (i < 3) win(n, i ? 3.7 : 2.7, 7.6, 15.06 * sx, 1.7, Z(d), sx * Math.PI / 2, false); if (quality) shaft(13.2 * sx, Z(d), sx, n, i === 0 ? 2.5 : 3.5); });
  const back = s > 0 ? Math.PI : 0; for (const [x, n, w] of [[-11, 'thistle', 2.6], [-7.6, odd ? 'stag' : 'nessie', 2.9], [7.6, odd ? 'unicorn' : 'lady', 2.9], [11, 'cross', 2.6]]) win(n, w, 8, x, 1.9, Z(73.42), back);
  const rose = (n, r, x, y, z, ry, g2) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), glassMat(n, true)); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); g2.torus(r + 0.1, 0.22, { p: [x, y, z], r: [0, ry, 0], c: il }, 6.2832, 7, 30); };
  rose(odd ? 'rose2' : 'rose1', 3.3, 0, 7.5, Z(73.4), back, I); rose(odd ? 'rose1' : 'rose2', 1.95, 0, 9.1, Z(49.58), back + Math.PI, I); rose(odd ? 'rose1' : 'rose2', 1.8, 0, 9.0, Z(B0 - 0.06), back, S);
  for (const sx of [-1, 1]) { win(sx < 0 ? 'thistle' : 'cross', 2.6, 6.8, 8.6 * sx, 2.2, Z(49.56), back + Math.PI); win(sx < 0 ? 'thistle' : 'cross', 2.2, 6, 6.6 * sx, 3, Z(B0 - 0.06), back, false); }
  for (const d of [58.5, 65.5]) { const m = new THREE.Mesh(new THREE.CircleGeometry(2.3, 36), glassMat(d < 60 ? 'rose2' : 'rose1', true)); m.position.set(0, 11.15, Z(d)); m.rotation.x = Math.PI / 2; scene.add(m); I.torus(2.4, 0.2, { p: [0, 11.15, Z(d)], r: [Math.PI / 2, 0, 0], c: 0xe9b93c }, 6.2832, 6, 28); }
  // a painted night sky between the ribs
  ext(E, -13.45, 13.45, 49.55, 73.45, 11.12, 11.2, 0x1d2f86); for (let i = 0; i < 150; i++) { const a = R() * 26 - 13, d = 50 + R() * 23; E.ico(0.07 + R() * 0.1, 0, { p: [a, 11.1, Z(d)], s: [1, 0.3, 1], c: 0xffdc74 }); }
  for (const d of [52, 58.5, 65.5, 72]) ext(I, -13.4, 13.4, d - 0.14, d + 0.14, 10.85, 11.15, il); for (const x of [-8.2, 0, 8.2]) ext(I, x - 0.14, x + 0.14, 49.6, 73.4, 10.85, 11.15, il);
  // chandeliers
  for (const d of [55, 62]) { const z = Z(d); P.cyl(0.04, 0.04, 2.6, 4, { p: [0, 9.8, z], c: 0x2a2630 }); P.torus(1.25, 0.09, { p: [0, 8.4, z], r: [Math.PI / 2, 0, 0], c: 0xd9a62e }, 6.2832, 5, 20); P.torus(0.65, 0.07, { p: [0, 8.9, z], r: [Math.PI / 2, 0, 0], c: 0xd9a62e }, 6.2832, 5, 16); for (let k = 0; k < 8; k++) { const a = k * 0.785; P.cyl(0.06, 0.06, 0.28, 5, { p: [Math.cos(a) * 1.25, 8.58, z + Math.sin(a) * 1.25], c: 0xf5ecd6 }); E.ico(0.09, 0, { p: [Math.cos(a) * 1.25, 8.82, z + Math.sin(a) * 1.25], s: [1, 1.8, 1], c: 0xffb13d, c2: 0xfff3a8 }); } }
  // ---- throne (removed when destroyed)
  { const g = new Geo(), z = 0, gold = 0xf0bd3e, gd = 0xb9802a; g.ext(-1.15, 1.15, 0, 0.75, -0.8, 0.8, 0x4c3026); g.ext(-1.0, 1.0, 0.75, 1.0, -0.6, 0.75, tc.main); g.shape([[-1.15, 0], [1.15, 0], [1.2, 3.1], [0.75, 3.7], [0.45, 3.5], [0, 4.5], [-0.45, 3.5], [-0.75, 3.7], [-1.2, 3.1]], 0.3, { p: [0, 0.4, -0.8], c: gold, c2: 0xffdf7a }); g.shape([[-0.8, 0], [0.8, 0], [0.8, 2.4], [0, 3.1], [-0.8, 2.4]], 0.14, { p: [0, 0.75, -0.6], c: tc.dark, c2: tc.main });
    for (const sx of [-1, 1]) { g.ext(sx * 1.1 - 0.17, sx * 1.1 + 0.17, 0.75, 1.55, -0.6, 0.85, gd); g.sph(0.24, { p: [sx * 1.1, 1.65, 0.85], c: gold }); g.cyl(0.15, 0.2, 4, 8, { p: [sx * 1.25, 2, -0.8], c: gd }); g.sph(0.26, { p: [sx * 1.25, 4.15, -0.8], c: gold }); g.cone(0.15, 0.5, 6, { p: [sx * 1.25, 4.5, -0.8], c: gold }); for (let k = 0; k < 4; k++) g.cone(0.12, 1.5 - k * 0.22, 4, { p: [sx * (1.5 + k * 0.28), 4.0 - k * 0.42, -0.82], r: [0, 0, -sx * (0.5 + k * 0.22)], c: 0xe6ecf4 }); }
    g.ico(0.22, 0, { p: [0, 3.75, -0.58], c: tc.light }); g.sph(0.3, { p: [0, 2.6, -0.5], s: [1, 1, 0.4], c: 0xb04be0 }); g.sph(0.27, { p: [0, 2.3, -0.5], s: [1, 0.8, 0.4], c: 0x4fbf57 });
    const m = inked(g.build(), toon({ rim: 0.5, flash: true }), 1); m.position.set(0, 0.9, Z(70.3)); m.rotation.y = back; scene.add(m); C.throne = m; }
  // ---- courtyard: stall, forge, well, clutter
  { const oak = 0x7a5233, o2 = 0x9b6c43; P.at(0, 0, 5); ext(P, 12, 17, 24, 27, 0, 1.05, oak); ext(P, 11.8, 17.2, 23.8, 27.2, 1.05, 1.2, o2); for (const [x, d] of [[11.9, 23.8], [17.1, 23.8], [11.9, 29.4], [17.1, 29.4]]) P.cyl(0.11, 0.13, 3.8, 6, { p: [x, 1.9, Z(d)], c: oak });
    for (let i = 0; i < 8; i++) { const x = 11.6 + i * 0.73; P.box(0.73, 0.1, 6.9, { p: [x + 0.36, 3.95, Z(26.4)], r: [s * 0.13, 0, 0], c: i % 2 ? 0xf4ead2 : tc.main }); P.cyl(0.36, 0.36, 0.1, 8, { p: [x + 0.36, 3.5 + 0.0, Z(23.0)], r: [Math.PI / 2, 0, 0], c: i % 2 ? 0xf4ead2 : tc.main }); }
    const W2 = [[12.5, 0.18, 0xb8342c], [13.1, 0.14, 0x3f8fd0], [13.6, 0.16, 0x52a54a], [16.4, 0.2, 0xe2b23a]]; for (const [x, r, c] of W2) { P.sph(r, { p: [x, 1.35, Z(24.6)], c }, 8, 6); P.cyl(r * 0.35, r * 0.35, r, 6, { p: [x, 1.35 + r * 1.2, Z(24.6)], c: 0xe9dcc0 }); } P.box(0.9, 0.1, 0.6, { p: [14.9, 1.25, Z(24.7)], r: [0, 0.2, 0], c: 0xe9dcc0 }); P.box(0.13, 0.05, 1.5, { p: [15.7, 1.27, Z(25)], r: [0, 0.5, 0], c: 0xd5dde6 });
    for (const [x, d, r] of [[18.4, 24.4, 0.5], [18.9, 25.6, 0.45], [18.2, 26.4, 0.48]]) { P.cyl(r, r * 0.85, 1.1, 10, { p: [x, 0.55, Z(d)], c: o2 }); for (const y of [0.25, 0.85]) P.cyl(r * 1.02, r * 1.02, 0.09, 10, { p: [x, y, Z(d)], c: 0x39333d }); }
    P.at();
    // forge
    ext(S, -17.2, -13.6, 29.2, 32.2, 0, 1.0, dark); ext(S, -19.6, -17.4, 28.8, 32.6, 0, 3.2, base); S.cyl(0.8, 1.6, 2.8, 4, { p: [-18.5, 4.4, Z(30.7)], r: [0, Math.PI / 4, 0], c: base }); S.cyl(0.75, 0.75, 3, 8, { p: [-18.5, 6.8, Z(30.7)], c: dark }); P.cyl(1.0, 1.0, 0.12, 10, { p: [-15.3, 1.02, Z(30.7)], c: 0x2a2228 }); for (let i = 0; i < 12; i++) E.ico(0.2, 0, { p: [-15.3 + Math.cos(i * 2.4) * 0.6, 1.1, Z(30.7) + Math.sin(i * 2.4) * 0.6], c: i % 3 ? 0xff7a24 : 0xffd04a });
    for (const [x, d] of [[-12.2, 29], [-12.2, 33.2], [-17, 33.2]]) P.cyl(0.12, 0.14, 4.4, 6, { p: [x, 2.2, Z(d)], c: oak }); for (let i = 0; i < 6; i++) P.box(6.3, 0.13, 1.05, { p: [-14.4, 4.45 + i * 0.02, Z(28.6 + i * 0.92)], r: [s * -0.1, 0, 0], c: i % 2 ? shade(tc.roof, 0.8) : tc.roof });
    P.cyl(0.35, 0.42, 0.6, 8, { p: [-12.3, 0.3, Z(30.9)], c: oak }); P.box(0.95, 0.28, 0.42, { p: [-12.3, 0.78, Z(30.9)], c: 0x4d5260 }); P.cone(0.2, 0.5, 6, { p: [-11.65, 0.8, Z(30.9)], r: [0, 0, -Math.PI / 2], c: 0x4d5260 }); P.cyl(0.55, 0.5, 0.8, 10, { p: [-11.4, 0.4, Z(32.8)], c: o2 }); P.cyl(0.48, 0.48, 0.05, 10, { p: [-11.4, 0.78, Z(32.8)], c: 0x4fb4d8 });
    S.torus(2.75, 0.14, { p: [-13.2, 0.06, Z(27.6)], r: [Math.PI / 2, 0, 0], c: 0xd9a62e }, 6.2832, 5, 30); 
    // well
    S.cyl(1.4, 1.5, 1.0, 14, { p: [13, 0.5, Z(10.5)], c: lite }); P.cyl(1.05, 1.05, 0.04, 14, { p: [13, 1.0, Z(10.5)], c: 0x123a4c }); for (const a of [-1.15, 1.15]) P.cyl(0.09, 0.09, 2.6, 5, { p: [13 + a, 1.9, Z(10.5)], c: oak }); P.cyl(0.08, 0.08, 2.4, 5, { p: [13, 2.7, Z(10.5)], r: [0, 0, Math.PI / 2], c: o2 }); for (const a of [-1, 1]) P.box(2.9, 0.1, 1.3, { p: [13, 3.35, Z(10.5) + a * 0.5], r: [a * 0.65, 0, 0], c: tc.roof });
    // the clan chest: oak, iron bands, and a lid on a hinge
    { const b = new Geo(), l = new Geo(), o1 = 0x7a4a2a, iron = 0x3f3d49, gold = 0xe9b93c, w = 2.3, dp = 1.35, hb = 0.78, R = dp / 2;
      b.ext(-w / 2, w / 2, 0.08, hb, -dp / 2, -dp / 2 + 0.12, o1).ext(-w / 2, w / 2, 0.08, hb, dp / 2 - 0.12, dp / 2, o1).ext(-w / 2, -w / 2 + 0.12, 0.08, hb, -dp / 2, dp / 2, o1).ext(w / 2 - 0.12, w / 2, 0.08, hb, -dp / 2, dp / 2, o1).ext(-w / 2, w / 2, 0.02, 0.14, -dp / 2, dp / 2, shade(o1, 0.7));
      for (const x of [-0.82, 0, 0.82]) b.box(0.16, hb, dp + 0.06, { p: [x, hb / 2 + 0.02, 0], c: iron, s: 1 }); b.box(w + 0.06, 0.1, dp + 0.06, { p: [0, 0.07, 0], c: iron });
      b.box(w - 0.26, 0.2, dp - 0.26, { p: [0, hb - 0.2, 0], c: 0x8a5a1e }); for (let i = 0; i < 46; i++) { const a = i * 2.4, r = (i % 9) / 9; b.cyl(0.1, 0.1, 0.035, 9, { p: [Math.cos(a) * r * 0.9, hb - 0.07 + (1 - r) * 0.14 + (i % 3) * 0.02, Math.sin(a) * r * 0.44], r: [Math.sin(i) * 0.5, 0, Math.cos(i * 2) * 0.5], c: i % 4 ? 0xffcc4a : 0xd5dde6 }); } for (const [x, z, c] of [[-0.5, 0.1, 0x6fe6ff], [0.35, -0.2, 0xc79bff], [0.65, 0.2, 0x6fe6ff], [-0.1, 0.25, 0xc79bff]]) b.ico(0.1, 1, { p: [x, hb + 0.06, z], c, c2: 0xffffff });
      l.cyl(R, R, w, 18, { p: [0, 0, -R], r: [0, 0, Math.PI / 2], s: [0.72, 1, 1], c: shade(o1, 1.12), th: 0, tl: Math.PI }); for (const x of [-0.82, 0, 0.82]) l.cyl(R + 0.035, R + 0.035, 0.16, 18, { p: [x, 0, -R], r: [0, 0, Math.PI / 2], s: [0.72, 1, 1], c: iron, th: 0, tl: Math.PI }); l.box(w, 0.06, dp, { p: [0, 0, -R], c: shade(o1, 0.75) });
      l.box(0.34, 0.36, 0.1, { p: [0, -0.04, -dp - 0.03], c: gold }); l.box(0.07, 0.14, 0.03, { p: [0, -0.08, -dp - 0.09], c: 0x221c26 }); l.ico(0.07, 0, { p: [0, 0.1, -dp - 0.08], c: tc.light });
      const cm = toon({ rim: 0.35 }), root = new THREE.Group(), body = inked(b.build(), cm, 1), lid = inked(l.build(), cm, 1); lid.position.set(0, hb, dp / 2); root.add(body, lid); root.scale.setScalar(1.22); root.position.set(CHEST.x, 0, Z(CHEST.d)); root.rotation.y = Math.PI / 2; scene.add(root); C.chest = { lid, open: 0, want: 0 };
      S.box(2.2, 0.12, 3.2, { p: [CHEST.x, 0.03, Z(CHEST.d)], c: lite }); }
    // hay, weapon rack, cart
    for (const [x, d, r] of [[20, 14, 0.3], [21.2, 15.5, 1.1], [20.5, 14.8, 0.6]]) P.box(1.5, 0.95, 1.0, { p: [x + 2, x === 20.5 ? 1.4 : 0.48, Z(d)], r: [0, r, 0], c: 0xd9b44a, c2: 0xf0d678 });
    P.box(3.4, 0.12, 0.12, { p: [-26, 1.4, Z(12)], r: [0, Math.PI / 2, 0], c: oak }); for (let i = 0; i < 5; i++) P.cyl(0.045, 0.045, 2.4, 5, { p: [-26.1, 1.2, Z(10.7 + i * 0.65)], r: [0, 0, 0.14], c: 0xb08a5a }), P.cone(0.1, 0.35, 5, { p: [-26.28, 2.5, Z(10.7 + i * 0.65)], r: [0, 0, 0.14], c: 0xd5dde6 });
    for (const [x, d] of [[-8, 42.6], [8, 42.6], [-6, 8], [6, 8]]) { P.cyl(0.07, 0.1, 1.7, 6, { p: [x, 0.85, Z(d)], c: 0x2a2630 }); P.cyl(0.42, 0.2, 0.4, 8, { p: [x, 1.8, Z(d)], c: 0x2a2630 }); E.ico(0.3, 1, { p: [x, 2.15, Z(d)], s: [1, 1.4, 1], c: 0xff8a2c, c2: 0xffe680 }); C.torch.push([x, 2.4, Z(d)]); } }
  // ---- bridge
  ext(S, -4.4, 4.4, -21.2, -8.8, -0.5, 0.12, lite); for (const x of [-4.6, 4.1]) ext(S, x, x + 0.5, -20.6, -9.6, 0, 1.0, base); for (const x of [-4.35, 4.35]) for (const d of [-20.7, -9.5]) { S.box(0.9, 1.7, 0.9, { p: [x, 0.8, Z(d)], c: lite }); S.sph(0.34, { p: [x, 1.9, Z(d)], c: lite }, 9, 7); } for (const d of [-12.4, -17.6]) { S.box(9.4, 3, 0.9, { p: [0, -1.7, Z(d)], c: dark }); for (const x of [-4.7, 4.7]) S.cone(0.6, 1.4, 4, { p: [x, -0.9, Z(d)], c: dark }); }

  const sm = stoneMat({ moss: 0.85 }), im = stoneMat({ interior: true, block: [1.8, 0.9], moss: 0 }), pm = toon({});
  const stoneMesh = inked(S.build(), sm, 1.1); scene.add(stoneMesh); scene.add(inked(P.build(), pm, 0.9));
  im.emissive = new THREE.Color(0x3a3040); const inner = inked(I.build(), im, 0.7, { cast: false }); scene.add(inner); C.stone = stoneMesh; scene.add(inked(E.build(), new THREE.MeshBasicMaterial({ vertexColors: true }), 0.5, { cast: false, receive: false }));

  // ---- gates: two leaves hung on their outer edges behind a portcullis
  for (const k of [0, 1]) {
    const w = k ? 7 : 8, h = k ? 6.5 : 7, lw = w / 2, oak = k ? 0x6a3b26 : 0x6d4a31, mat = toon({ flash: true }), gate = new THREE.Group(), leaves = [];
    for (const sx of [-1, 1]) { // leaf geometry runs from its hinge towards the middle
      const g = new Geo(), X = (u) => -sx * u; for (let i = 0; i < 5; i++) g.box(lw / 5 * 0.97, h, 0.5, { p: [X((i + 0.5) * lw / 5), h / 2, 0], c: (i + (sx > 0 ? 1 : 0)) % 2 ? oak : shade(oak, 1.18) });
      for (const y of [0.9, h * 0.5, h - 0.9]) { g.box(lw - 0.04, 0.34, 0.66, { p: [X(lw / 2), y, 0], c: k ? 0xe0aa36 : 0x3b3a46 }); for (let i = 0; i < 5; i++) for (const z of [-0.36, 0.36]) g.sph(0.1, { p: [X(0.4 + i * (lw - 0.8) / 4), y, z], c: k ? 0xffe08a : 0x80808f }, 6, 4); }
      g.box(0.08, h, 0.6, { p: [X(lw - 0.04), h / 2, 0], c: 0x241b20 }); g.cyl(0.14, 0.14, h, 7, { p: [X(0.06), h / 2, 0], c: 0x3b3a46 });
      if (k) for (const z of [-0.3, 0.3]) { g.torus(0.8, 0.1, { p: [X(lw / 2), h * 0.72, z], c: 0xf0bd3e }); g.torus(0.42, 0.08, { p: [X(lw / 2), h * 0.72, z], c: 0xf0bd3e }); g.ico(0.22, 0, { p: [X(lw / 2), h * 0.72, z], c: tc.light }); }
      for (const z of [-0.42, 0.42]) g.torus(0.28, 0.06, { p: [X(lw - 0.6), 2.4, z], c: k ? 0xffe08a : 0x9a9aa8 });
      const m = inked(g.build(), mat, 1); m.position.x = sx * lw; gate.add(m); leaves.push(m);
    }
    // iron bars on the outer face, lifting into the arch
    const g = new Geo(), step = (w - 1.2) / 6; for (let i = 0; i < 7; i++) { const x = -w / 2 + 0.6 + i * step; g.box(0.2, h, 0.2, { p: [x, h / 2, 0], c: 0x34333f }); g.cone(0.15, 0.4, 4, { p: [x, 0.1, 0], r: [Math.PI, 0, 0], c: 0x34333f }); } for (let j = 0; j < 5; j++) g.box(w, 0.18, 0.18, { p: [0, 0.8 + j * (h - 1.6) / 4, 0], c: 0x34333f });
    const port = inked(g.build(), mat, 1); port.position.z = k ? -0.62 : -0.75; gate.add(port);
    gate.position.set(0, 0, Z(k ? 48.75 : 2.2)); scene.add(gate); C.gates.push({ mesh: gate, mat, leaves, port, lz: gate.position.z, x: toWorld(t, 0, gate.position.z - G)[0], z: toWorld(t, 0, gate.position.z - G)[1], d: gate.position.z - G, shake: 0, open: 0, want: 0 });
  }
  // ---- cannons
  for (let i = 0; i < 4; i++) { const p = points[t].cannons[i], c = cannonMesh(tc, 1.25); c.root.position.set(p.x, p.y - 0.05, p.z); c.root.rotation.y = faceOut(t); c.yaw = c.want = c.root.rotation.y; world.add(c.root); C.cannons.push(c); }
  // ---- cloth: flags and drapes wave in the vertex shader
  const cloth = (w, h, sx, tex, hang) => { const g = new THREE.PlaneGeometry(w, h, 10, 8); g.translate(hang ? 0 : w / 2, hang ? -h / 2 : 0, 0); const m = new THREE.MeshToonMaterial({ map: tex, side: THREE.DoubleSide, gradientMap: pm.gradientMap }); m.onBeforeCompile = (q) => { q.uniforms.uT = uTime; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 o0=(modelMatrix*vec4(0.,0.,0.,1.)).xyz; float k=${hang ? '-position.y/' + h.toFixed(1) : 'position.x/' + w.toFixed(1)}; transformed.z+=sin(${hang ? 'position.y*1.6+position.x*.8' : 'position.x*4.2'}-uT*${hang ? '1.8' : '6.'}+o0.x)*k*${hang ? '.16' : '.22'};${hang ? '' : 'transformed.y-=k*k*.18;'}`); }; m.customProgramCacheKey = () => 'cloth' + w + hang; return new THREE.Mesh(g, m); };
  const ft = bannerTex(pal(t), false), dt2 = bannerTex(pal(t), true); for (const [x, y, z, w] of C.flags) { const f = cloth(w, w * 0.6, 1, ft, false); f.position.set(x, y, z); f.rotation.y = -0.5; scene.add(f); } for (const [x, y, z, w, h] of C.drapes) { const f = cloth(w, h, 1, dt2, true); f.position.set(x, y, z); if (s > 0) f.rotation.y = Math.PI; f.castShadow = true; scene.add(f); }
  const place = (q) => { const [x, z] = toWorld(t, q[0], q[2] - G); return [x, q[1], z]; };
  C.chest.pos = place([CHEST.x, 0.8, Z(CHEST.d)]); C.torch = C.torch.map(place); C.thronePos = new THREE.Vector3(...place([0, 0.9, Z(70.3)])); // world positions for effects
  return C;

  function shaft(x, z, sx, name, w) {
    const len = 8.5, g = new THREE.BufferGeometry(), y1 = 9, hw = w / 2 * 0.85; // light falling from the window to the floor
    const a = [x, y1, z - hw], b = [x, y1, z + hw], c = [x, 2, z - hw], d = [x, 2, z + hw], X = x - sx * len, X2 = x - sx * 2; const v = [...a, ...b, X, 0.08, z - hw, X, 0.08, z + hw, ...c, ...d, X2, 0.08, z - hw, X2, 0.08, z + hw];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute([1, 1, 0, 0, 1, 1, 0, 0], 1)); g.setIndex([0, 2, 1, 1, 2, 3, 4, 6, 5, 5, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5]);
    const col = { stag: 0xffb84a, thistle: 0xffe09a, cross: 0x40d0c0, lady: 0x6aa0ff, nessie: 0x8a70ff, unicorn: 0xff8fb4 }[name]; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(col) } }, vertexShader: 'attribute float a;varying float vA;void main(){vA=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float vA;uniform vec3 c;void main(){gl_FragColor=vec4(c,.035+.05*vA);}' })); scene.add(m);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(6.2, w).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glassTex(name), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })); pool.geometry.attributes.uv.array.set([0, 1, 0, 0, 1, 1, 1, 0].slice(0, 8)); { const u = pool.geometry.attributes.uv; const P0 = pool.geometry.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, P0.getZ(i) / w + 0.5, 0.5 + P0.getX(i) / 6.2 * sx); } pool.position.set(x - sx * 5.2, 0.12, z); pool.renderOrder = 1; scene.add(pool);
  }
}
const gm = {};
function glassMat(name, inner) { const k = name + inner; return (gm[k] ||= new THREE.MeshBasicMaterial({ map: glassTex(name), color: new THREE.Color(inner ? 1.7 : 0.95, inner ? 1.7 : 0.95, inner ? 1.7 : 0.95), side: THREE.DoubleSide, fog: !inner })); }
function shieldDecor(P, x, y, z, s, tc, k) {
  P.shape([[-1, 1], [1, 1], [1, 0], [0.6, -0.9], [0, -1.3], [-0.6, -0.9], [-1, 0]], 0.2, { p: [x, y, z], s: k, c: 0xe9b93c }); P.shape([[-0.82, 0.84], [0.82, 0.84], [0.82, 0.02], [0.48, -0.76], [0, -1.08], [-0.48, -0.76], [-0.82, 0.02]], 0.28, { p: [x, y, z], s: k, c: tc.main });
  P.box(0.2, 2.1, 0.3, { p: [x, y - 0.05, z - s * 0.02], r: [0, 0, 0.68], s: k, c: 0xf6efe0 }); P.box(0.2, 2.1, 0.3, { p: [x, y - 0.05, z - s * 0.02], r: [0, 0, -0.68], s: k, c: 0xf6efe0 });
}
function bannerTex(t, hang) {
  const c = document.createElement('canvas'), w = (c.width = hang ? 256 : 320), h = (c.height = hang ? 768 : 192), g = c.getContext('2d'), tc = TEAM[t], hx = (n) => '#' + n.toString(16).padStart(6, '0'); g.fillStyle = hx(tc.main); g.fillRect(0, 0, w, h);
  // clan tartan
  const st = 128; for (let i = 0; i < w; i += st) { g.fillStyle = hx(tc.dark) + 'a0'; g.fillRect(i + 20, 0, 34, h); g.fillRect(i + 66, 0, 34, h); g.fillStyle = '#f4d46a90'; g.fillRect(i + 58, 0, 4, h); } for (let j = 0; j < h; j += st) { g.fillStyle = hx(tc.dark) + '90'; g.fillRect(0, j + 20, w, 34); g.fillRect(0, j + 66, w, 34); g.fillStyle = '#f4d46a90'; g.fillRect(0, j + 58, w, 4); }
  if (hang) { g.strokeStyle = '#f0c24a'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14); disc(g, 128, 270, 96, '#f6efe0', 10); thistle(g, 128, 260, 0.62); } else { disc(g, 110, 96, 62, '#f6efe0', 7); thistle(g, 110, 92, 0.4); }
  const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return x;
}
/** A squat siege gun on a riveted iron cradle. */
export function cannonMesh(tc, k = 1) {
  const root = new THREE.Group(), mat = toon({ rim: 0.35, flash: true }), g = new Geo(), ir = 0x5a4a48, rust = 0x8a5238, st = 0x3f3d49;
  g.cyl(1.05, 1.2, 0.5, 16, { p: [0, 0.25, 0], c: rust }); g.cyl(1.12, 1.12, 0.14, 16, { p: [0, 0.5, 0], c: st }); for (let i = 0; i < 12; i++) g.sph(0.07, { p: [Math.cos(i * 0.5236) * 1.16, 0.28, Math.sin(i * 0.5236) * 1.16], c: 0xb98a5c }, 5, 4);
  for (const x of [-0.62, 0.62]) { g.shape([[-0.8, 0], [0.8, 0], [0.55, 1.0], [0.15, 1.3], [-0.3, 1.25], [-0.7, 0.7]], 0.2, { p: [x, 0.5, 0], r: [0, Math.PI / 2, 0], c: ir, c2: rust }); g.cyl(0.24, 0.24, 0.32, 10, { p: [x, 1.35, 0], r: [0, 0, Math.PI / 2], c: 0xc9a14a }); g.torus(0.4, 0.06, { p: [x * 1.35, 0.95, 0.35], r: [0, Math.PI / 2, 0], c: st }, 6.2832, 5, 14); }
  const b = new Geo(); b.cyl(0.36, 0.52, 2.3, 16, { p: [0, 0, -0.7], r: [-Math.PI / 2, 0, 0], c: st }); b.sph(0.52, { p: [0, 0, 0.45], c: st }); b.sph(0.18, { p: [0, 0, 1.0], c: rust }, 8, 6); for (const [z, r] of [[0.3, 0.57], [-0.5, 0.5], [-1.2, 0.46]]) b.cyl(r, r, 0.16, 16, { p: [0, 0, z], r: [Math.PI / 2, 0, 0], c: tc.main }); b.cyl(0.47, 0.42, 0.28, 16, { p: [0, 0, -1.86], r: [-Math.PI / 2, 0, 0], c: 0xc9a14a }); b.cyl(0.26, 0.26, 0.04, 14, { p: [0, 0, -2.0], r: [-Math.PI / 2, 0, 0], c: 0x120e14 });
  const base = inked(g.build(), mat, 1), barrel = inked(b.build(), mat, 1); const piv = new THREE.Group(); piv.position.y = 1.35; piv.rotation.x = 0.12; piv.add(barrel); root.add(base, piv); root.scale.setScalar(k);
  return { root, piv, barrel, mat, recoil: 0, yaw: 0, want: 0, pitch: 0, aimed: -99, dead: false }; // pitch must start as a number: an undefined one turns the barrel's matrix to NaN and it vanishes
}
