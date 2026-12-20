// The Glen Golem: modelled in Blender (tools/export-golem.py packs it into models/golem.bin), rigged and painted here.
// One mesh, eighteen stone "bones". Arms and legs are solved from where the fists and feet are planted, so nothing slides.
import * as THREE from 'three';
const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, UNITS_PER_M = 3200;
const BONES = ['torso', 'head', 'shL', 'shR', 'tree', 'upL', 'upR', 'foL', 'foR', 'haL', 'haR', 'thL', 'thR', 'shinL', 'shinR', 'ftL', 'ftR', 'lev'], IX = Object.fromEntries(BONES.map((b, i) => [b, i]));
const ROWS = ['22273f 394359 58697a 899b9c bbc6b3 f3e5b5', '181d33 2a334d 42516a 66798a 93a6a5 d2d3b7', '101425 1c2138 2b334a 404c60 5c7079 87978e', '512d2a 9b512d cb7937 efa945 ffda70 fff1ac', '182b35 28463f 50683d 889342 b4b84f e5d574', '101c2e 142d37 215045 387254 619453 b3bd61', '102635 1a433e 315f4b 547851 8f9d4a d2cd6a', '391e44 602859 8c3676 b64b9a e177ba ffafca', '231b31 352437 583440 845044 bd7950 ecb869', '2f0b52 551591 8527d5 b445ff dc82ff f5caff', ...['101627', 'ad38ff', 'ebaeff'].map((c) => Array(6).fill(c).join(' '))];
const PAL = ROWS.flatMap((r) => r.split(' ').map((h) => new THREE.Color('#' + h))), CUTS = [-0.62, -0.19, 0.21, 0.57, 0.89], KEY = new V(0.54, 0.77, -0.46).normalize();

// ---------------------------------------------------------------- the model
let raw = null, geoC = null, geoI = null;
export const golemReady = (async () => { for (let i = 0; i < 4 && !raw; i++) { try { const r = await fetch('/golem.bin'); if (r.ok) raw = await r.arrayBuffer(); } catch { /* try again */ } if (!raw) await new Promise((k) => setTimeout(k, 600 * (i + 1))); } if (raw) unpack(raw); })();
function unpack(buf) {
  const [cv, ct, iv, it] = new Uint32Array(buf, 0, 4); let o = 16;
  const part = (nv, nt) => { const idx = new Uint32Array(buf, o, nt * 3); o += nt * 12; const pos = new Int16Array(buf, o, nv * 3); o += nv * 6; const bone = new Uint8Array(buf, o, nv); o += nv; const paint = new Uint8Array(buf, o, nt); o += nt; o += (4 - ((o - 16) % 4)) % 4; return { idx, pos, bone, paint, nv, nt }; };
  const C = part(cv, ct), I = part(iv, it), a = new V(), b = new V(), c = new V();
  const normal = (P, i) => { a.fromArray(P.pos, P.idx[i] * 3); b.fromArray(P.pos, P.idx[i + 1] * 3); c.fromArray(P.pos, P.idx[i + 2] * 3); return b.sub(a).cross(c.sub(a)); };
  { const n = C.nt * 3, pos = new Int16Array(n * 4), nor = new Int8Array(n * 4), pnt = new Uint8Array(n * 4); for (let f = 0; f < C.nt; f++) { const N = normal(C, f * 3).normalize(); for (let k = 0; k < 3; k++) { const i = f * 3 + k, v = C.idx[i]; pos[i * 4] = C.pos[v * 3]; pos[i * 4 + 1] = C.pos[v * 3 + 1]; pos[i * 4 + 2] = C.pos[v * 3 + 2]; nor[i * 4] = Math.round(N.x * 127); nor[i * 4 + 1] = Math.round(N.y * 127); nor[i * 4 + 2] = Math.round(N.z * 127); pnt[i * 4] = C.paint[f] >> 4; pnt[i * 4 + 1] = C.paint[f] & 15; pnt[i * 4 + 2] = C.bone[v]; } }
    geoC = new THREE.BufferGeometry(); geoC.setAttribute('position', new THREE.BufferAttribute(pos, 4)); geoC.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); geoC.setAttribute('paint', new THREE.BufferAttribute(pnt, 4)); }
  { const pos = new Int16Array(I.nv * 4), acc = new Float32Array(I.nv * 3), nor = new Int8Array(I.nv * 4), pnt = new Uint8Array(I.nv * 4); for (let i = 0; i < I.nt * 3; i += 3) { const N = normal(I, i).normalize(); for (let k = 0; k < 3; k++) { const v = I.idx[i + k] * 3; acc[v] -= N.x; acc[v + 1] -= N.y; acc[v + 2] -= N.z; } } for (let v = 0; v < I.nv; v++) { a.fromArray(acc, v * 3).normalize(); for (let k = 0; k < 3; k++) { pos[v * 4 + k] = I.pos[v * 3 + k]; nor[v * 4 + k] = Math.round(a.getComponent(k) * 127); } pnt[v * 4 + 2] = I.bone[v]; }
    geoI = new THREE.BufferGeometry(); geoI.setAttribute('position', new THREE.BufferAttribute(pos, 4)); geoI.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); geoI.setAttribute('paint', new THREE.BufferAttribute(pnt, 4)); geoI.setIndex(new THREE.BufferAttribute(I.idx, 1)); }
}
/** A still of the whole golem with its colours baked in, for the shop picture. */
export function golemStill() {
  const g = new THREE.BufferGeometry(); if (!geoC) return new THREE.BoxGeometry(1, 1, 1).deleteAttribute('uv');
  const P = geoC.attributes.position, N = geoC.attributes.normal, A = geoC.attributes.paint, n = P.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), v = new V();
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) pos[i * 3 + k] = P.array[i * 4 + k] / UNITS_PER_M; v.fromBufferAttribute(N, i).toArray(nor, i * 3); const d = v.dot(KEY), t = Math.max(0, Math.min(5, CUTS.filter((c) => d > c).length + A.array[i * 4 + 1] - 6)); PAL[A.array[i * 4] * 6 + t].toArray(col, i * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('onormal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}

// ---------------------------------------------------------------- paint: the file's own six-tone rule, worked out live against the sun
const RIG = `attribute vec4 paint;uniform mat4 uB[${BONES.length}];uniform vec4 uK;`, SKIN = `mat4 bm=uB[int(paint.z+.5)]; vec4 wp=bm*vec4(position/${UNITS_PER_M}.,1.); vec3 wn=normalize(mat3(bm)*normal);
    if(uK.w>.001){ vec3 bd=wp.xyz-uK.xyz; float bl=length(bd)+1e-4; vec3 bn=bd/bl; float r0=${(3.1 * 0.92).toFixed(3)}; float bt=bl>r0?r0+(bl-r0)*.1:r0*(1.-pow(1.-bl/r0,2.4)); wp.xyz=uK.xyz+bn*mix(bl,bt,uK.w); wn=normalize(mix(wn,bn,.45*uK.w)); }`;
const mkPaint = (uB, uK, uL) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uB, uK, uL, uP: { value: PAL } },
  vertexShader: `${RIG}uniform vec3 uL;uniform vec3 uP[${PAL.length}];flat varying vec3 vC;
    #include <common>
    #include <fog_pars_vertex>
    void main(){ ${SKIN} float d=dot(wn,uL)*.92+.1; float k=step(-.62,d)+step(-.19,d)+step(.21,d)+step(.57,d)+step(.89,d)+paint.y-6.;
      vC=uP[int(paint.x*6.+clamp(k,0.,5.)+.5)]; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: `flat varying vec3 vC;
    #include <common>
    #include <fog_pars_fragment>
    void main(){ gl_FragColor=vec4(vC,1.);
      #include <colorspace_fragment>
      #include <fog_fragment>
    }` });
const mkInk = (uB, uK) => new THREE.ShaderMaterial({ fog: true, shadowSide: THREE.DoubleSide, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uB, uK, uC: { value: new THREE.Color('#0e1727') } },
  vertexShader: `${RIG}
    #include <common>
    #include <fog_pars_vertex>
    void main(){ ${SKIN} wp.xyz+=wn*clamp(length(cameraPosition-wp.xyz)*.0026-.02,0.,.12); vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: `uniform vec3 uC;
    #include <common>
    #include <fog_pars_fragment>
    void main(){ gl_FragColor=vec4(uC,1.);
      #include <colorspace_fragment>
      #include <fog_fragment>
    }` });
const mkDepth = (uB, uK) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uB, uK }, vertexShader: `${RIG} void main(){ ${SKIN} gl_Position=projectionMatrix*viewMatrix*wp; }`, fragmentShader: `#include <packing>\nvoid main(){ gl_FragColor=packDepthToRGBA(gl_FragCoord.z); }` });

// ---------------------------------------------------------------- the rig (metres; it faces -z, its right is +x)
const HIP = new V(0, 2.9, 2.2), NECK = new V(0, 4.9, -2.1), TREE = new V(2.2, 5.85, -0.75), LEV = new V(0, 4.5, -0.6);
const SH = new V(2.5, 4.9, -0.8), ARM = [new V(3, 4.7, -0.95), new V(3.9, 3.35, -0.75), new V(3.9, 1.45, -1.85)], LEG = [new V(1.25, 2.75, 2.65), new V(1.6, 1.85, 2.4), new V(1.66, 0.75, 2.8)];
const side = (v, s, o = new V()) => o.set(v.x * s, v.y, v.z), clamp01 = (t) => Math.max(0, Math.min(1, t)), ease = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
/** He stands a little bigger than the castle gate (8 wide, 7 high), so he goes through it curled into a boulder. */
export const SIZE = 0.88, BALL_R = 3.1; const STRIDE = 3.6, DUTY = 0.7; export const GAIT = (Math.PI * 2) / (STRIDE * SIZE); // radians of walk cycle per metre covered
const X = new V(1, 0, 0), e = new THREE.Euler(), t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), mA = new M4(), mB = new M4(), one = new V(1, 1, 1);
const basis = (d, pole, o) => { t1.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); t2.crossVectors(d, t1); return o.makeBasis(t1, d, t2); };
/** two-bone reach: turns a pair of stones so the far joint lands on target, elbow or knee toward pole */
function limb(S, W, pole, rest, pole0, qU, qL, E) {
  const a = rest[0].distanceTo(rest[1]), b = rest[1].distanceTo(rest[2]), d = t3.subVectors(W, S); let l = d.length(); const L = Math.min(l, (a + b) * 0.995); d.divideScalar(l); if (l > L) W.copy(S).addScaledVector(d, L); l = Math.max(L, Math.abs(a - b) + 0.05);
  const c = (a * a + l * l - b * b) / (2 * a * l), h = a * Math.sqrt(Math.max(0, 1 - c * c)); t4.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); E.copy(S).addScaledVector(d, a * c).addScaledVector(t4, h);
  for (const [p, r, q, P, R] of [[S, E, qU, rest[0], rest[1]], [E, W, qL, rest[1], rest[2]]]) { const now = new V().subVectors(r, p).normalize(), was = new V().subVectors(R, P).normalize(); q.setFromRotationMatrix(mA.copy(basis(now, pole, mA)).multiply(basis(was, pole0, mB).transpose())); }
}
const set = (o, p, q, pivot, s = one) => o.compose(p, q, s).multiply(mA.makeTranslation(-pivot.x, -pivot.y, -pivot.z));
const REST = [-1, 1].map((s) => ({ s, arm: ARM.map((v) => side(v, s)), leg: LEG.map((v) => side(v, s)), sh: side(SH, s), elbow0: new V(0.5 * s, 0, 0.58), knee0: new V(0.1 * s, 0, -1) }));
const OFF = { arm: [0.3, 0.8], leg: [0.55, 0.05] }; // each foot lands a quarter cycle before the fist on its own side; fists land on ph = 0 and pi
/** where a planted limb is: forward (-1..1 stride) and lift (0..1), given the cycle */
const step = (p) => { p -= Math.floor(p); const sw = 1 - DUTY; return p < sw ? { z: 1 - 2 * ease(p / sw), up: Math.sin((p / sw) * Math.PI), k: p / sw } : { z: -1 + (2 * (p - sw)) / DUTY, up: 0, k: -1 }; };
const polar = (S, W) => ({ a: Math.atan2(-(W.z - S.z), -(W.y - S.y)), r: Math.hypot(W.z - S.z, W.y - S.y), x: W.x });
const P0 = new V(), P1 = new V(), P2 = new V(), W = new V(), E = new V(), qT = new Q(), q1 = new Q(), q2 = new Q(), q3 = new Q(), q4 = new Q(), MT = new M4();
/** s: {spd, ph, t, seed, anim, at}; writes eighteen matrices in the golem's own space */
export function poseGolem(s, duck, B) {
  const m = clamp01(s.spd / 0.9), w = 0.5, h = 0.66, at = s.anim ? s.at : 1, br = Math.sin(s.t * 1.1 + s.seed), cyc = s.ph / (Math.PI * 2);
  // the blow: rear up (0..w), come down (w..h), gather itself (h..1)
  const up = at < w ? ease(at / w) : at < h ? 1 - ((at - w) / (h - w)) ** 2 : 0, hit = at < w ? 0 : at < h ? ((at - w) / (h - w)) ** 2 : 1 - ease(clamp01((at - h - 0.08) / (0.92 - h))), jolt = at > h && at < 1 ? Math.sin((at - h) * 60) * Math.exp(-(at - h) * 16) : 0;
  const walk = m * (1 - up) * (1 - hit), sway = Math.sin(s.ph), bob = Math.cos(s.ph * 2);
  const pitch = up * 0.74 - hit * 0.2 + duck * -0.06 + bob * 0.014 * walk, body = P0.set(HIP.x + sway * 0.16 * walk, HIP.y - 0.2 * walk + bob * 0.05 * walk + br * 0.035 * (1 - walk) + up * 0.12 - hit * 0.5 - duck * 0.62 + jolt * 0.12, HIP.z - hit * 0.55 + up * 0.25);
  qT.setFromEuler(e.set(pitch, sway * 0.05 * walk, -sway * 0.045 * walk, 'YXZ')); MT.compose(body, qT, one); const inT = (v, o) => o.copy(v).sub(HIP).applyMatrix4(MT);
  set(B[IX.torso], body, qT, HIP);
  q1.copy(qT).multiply(q2.setFromEuler(e.set(-pitch * 0.55 + br * 0.02 + up * 0.1 - hit * 0.1, (Math.sin(s.t * 0.5 + s.seed) * 0.16 - sway * 0.05) * (1 - up), sway * 0.03 * walk, 'YXZ'))); set(B[IX.head], inT(NECK, W), q1, NECK);
  for (const i of [0, 1]) {
    const R = REST[i], sd = R.s, S = new V(), st = step(cyc + OFF.arm[i]);
    inT(R.arm[0], S); S.y += up * 0.45 + st.up * 0.16 * walk;
    // the fist: planted, swung, or raised and brought down
    const G = P1.copy(R.arm[2]); G.x *= 1 - duck * 0.27; G.z += st.z * STRIDE * DUTY * 0.5 * m; G.y += st.up * 0.85 * m; let tilt = -st.up * 0.45 * walk;
    if (at < 1) { const slam = P2.set(sd * 2.35, 1.38, -4.15), g = polar(S, G), u = { a: 2.95, r: 3.55, x: S.x + sd * 0.35 }, d = polar(S, slam); let A = g, C = u, k = up; if (at >= w && at < h) { A = d; } else if (at >= h) { A = g; C = d; k = hit; }
      const a = mix(A.a, C.a, k), r = mix(A.r, C.r, k); G.set(mix(A.x, C.x, k), S.y - Math.cos(a) * r, S.z - Math.sin(a) * r); if (at < w || at >= h) G.y = Math.max(G.y, R.arm[2].y - 0.07); if (at >= h) G.y += Math.sin(clamp01((1 - hit)) * Math.PI) * 0.35; }
    W.copy(G); const pole = new V(0.5 * sd, 0, mix(0.58, -0.25, up)); limb(S, W, pole, R.arm, R.elbow0, q1, q2, E);
    set(B[IX[i ? 'upR' : 'upL']], S, q1, R.arm[0]); set(B[IX[i ? 'foR' : 'foL']], E, q2, R.arm[1]);
    // as it walks the fists turn side-on, palms facing, like a gorilla's
    q3.setFromEuler(e.set(tilt, -sd * Math.PI * 0.5 * m * (1 - up) * (1 - hit), 0, 'YXZ')); q4.copy(q2); set(B[IX[i ? 'haR' : 'haL']], W, q3.slerp(q4, up), R.arm[2]);
    // the shoulder crag rides between body and arm
    const sw = polar(S, W).a - polar(R.arm[0], R.arm[2]).a; q3.copy(qT).multiply(q4.setFromAxisAngle(X, sw * 0.2 - pitch * 0.2)); inT(R.sh, P2); P2.y += up * 0.3 + st.up * 0.14 * walk; set(B[IX[i ? 'shR' : 'shL']], P2, q3, R.sh);
    if (i) { E.copy(TREE).sub(R.sh).applyQuaternion(q3).add(P2); q4.setFromEuler(e.set(-pitch * 0.3 + br * 0.02 + jolt * 0.16 + bob * 0.02 * walk, 0, Math.sin(s.t * 0.8 + s.seed) * 0.025 - sway * 0.05 * walk)); q4.premultiply(q3); set(B[IX.tree], E, q4, TREE, t4.set(1, 1 - duck * 0.3, 1)); }
    // hind legs: hips ride with the body but do not tip with it
    const f = step(cyc + OFF.leg[i]), H = P2.copy(R.leg[0]).add(W.copy(body).sub(HIP)); H.z += up * 0.12; G.copy(R.leg[2]); G.x += -sd * duck * 0.15; G.z += f.z * STRIDE * DUTY * 0.5 * m; const roll = f.k < 0 ? Math.max(0, f.z - 0.35) : (1 - f.k) * 0.65 + 0.1 * f.up; G.y += (f.up * 0.5 + roll * 0.55) * m;
    W.copy(G); limb(H, W, R.knee0, R.leg, R.knee0, q1, q2, E); set(B[IX[i ? 'thR' : 'thL']], H, q1, R.leg[0]); set(B[IX[i ? 'shinR' : 'shinL']], E, q2, R.leg[1]); set(B[IX[i ? 'ftR' : 'ftL']], W, q3.setFromAxisAngle(X, -roll * 0.75 * m), R.leg[2]);
  }
  q1.setFromEuler(e.set(pitch * 0.25, Math.sin(s.t * 0.35 + s.seed) * 0.09, 0)); P2.copy(body).sub(HIP).add(LEV); P2.y += Math.sin(s.t * 1.4 + s.seed) * 0.16 + up * 1.5 - hit * 0.5; set(B[IX.lev], P2, q1, LEV, t4.setScalar(1 + up * 0.08 - duck * 0.14));
  return B;
}

// ---------------------------------------------------------------- the boulder: where every stone tucks itself, as [middle of the stone, its place in the ball, turn, size]
const CORE = new V(0, BALL_R / SIZE, 0), TUCK = {
  torso: [[0, 4.7, 0.4], [0, 3.5, 0.1], [0, 0, 0], 1.04], head: [[0, 4.9, -3], [0, 4.2, -2.3], [-0.35, 0, 0], 1], tree: [[2.9, 7.3, -0.9], [0.9, 5.6, 0.9], [0.5, 0, -0.5], 0.5], lev: [[0, 4.2, -0.7], [0, 3.5, 0], [0, 0, 0], 0.5],
  sh: [[2.7, 5, -0.9], [1.9, 4.7, -0.6], [0.1, 0, -0.35], 0.95], up: [[3.5, 3.8, -0.6], [2.3, 3, 0.2], [0.2, 0, -0.2], 1], fo: [[4, 2.4, -1.2], [1.7, 2.7, -1.9], [0.3, 0.5, -0.5], 1], ha: [[3.8, 1, -1.85], [1.25, 1.35, -1.6], [0.7, 0.3, 0], 0.95],
  th: [[1.35, 2.3, 2.4], [1.5, 2.9, 2.1], [-0.6, 0, 0], 1.05], shin: [[1.65, 1.15, 2.9], [1.5, 1.6, 1.6], [-1, 0, 0], 1.1], ft: [[1.66, 0.4, 2.6], [1.1, 1, 0.5], [0.2, 0, 0], 1.05],
};
const FOLD = BONES.map((b) => { const s = b.endsWith('L') ? -1 : 1, [c, p, r, k] = TUCK[b] || TUCK[b.slice(0, -1)]; return { c: new V(c[0] * s, c[1], c[2]), p: new V(p[0] * s, p[1], p[2]), q: new Q().setFromEuler(new THREE.Euler(r[0], r[1] * s, r[2] * s)), k }; });
const fp = new V(), fq = new Q(), fs = new V(), rollQ = new Q();
/** k: 0 standing .. 1 a ball; ang: how far it has rolled. The stones tuck in turn: limbs first, then head and shoulders. */
export function curl(B, k, ang) {
  const full = Math.PI * 2, rest = Math.round(ang / full) * full; rollQ.setFromAxisAngle(X, -mix(rest, ang, ease(k)));
  for (let i = 0; i < B.length; i++) { const f = FOLD[i], late = i === 0 ? 0 : i >= 11 && i < 17 ? 0.05 : i < 5 ? 0.2 : 0.1, t = ease(clamp01((k - late) / (0.85 - late)));
    B[i].decompose(fp, fq, fs); fp.copy(f.c).applyMatrix4(B[i]).lerp(f.p, t); fq.slerp(f.q, t); fs.lerp(t4.setScalar(f.k), t);
    fp.sub(CORE).applyQuaternion(rollQ).add(CORE); fp.y += Math.sin(k * Math.PI) * 0.5; fq.premultiply(rollQ); B[i].compose(fp, fq, fs).multiply(mA.makeTranslation(-f.c.x, -f.c.y, -f.c.z)); }
}

// ---------------------------------------------------------------- drawing
const sun = new V(0.62, 0.62, 0.34).normalize();
class Figure {
  constructor(scene) {
    const uB = { value: BONES.map(() => new M4()) }; this.B = BONES.map(() => new M4()); this.uB = uB.value; this.uL = { value: new V() }; this.uK = { value: new THREE.Vector4() };
    this.a = new THREE.Mesh(geoC, mkPaint(uB, this.uK, this.uL)); this.o = new THREE.Mesh(geoI, mkInk(uB, this.uK)); this.o.castShadow = true; this.o.customDepthMaterial = mkDepth(uB, this.uK);
    for (const x of [this.a, this.o]) { x.frustumCulled = false; x.matrixAutoUpdate = false; x.visible = false; scene.add(x); }
  }
}
export class Golems {
  constructor(scene, cap = 10) { this.scene = scene; this.cap = cap; this.list = []; this.n = 0; if (geoC) this.list.push(new Figure(scene)); }
  draw(root, s, ball = 0, ang = 0) {
    if (!geoC || this.n >= this.cap) return; const f = (this.list[this.n] ||= new Figure(this.scene)); this.n++; poseGolem(s, 0, f.B); if (ball > 0) curl(f.B, ball, ang); for (let i = 0; i < f.B.length; i++) f.uB[i].multiplyMatrices(root, f.B[i]);
    t1.copy(CORE); t1.y += Math.sin(ball * Math.PI) * 0.5; t1.applyMatrix4(root); f.uK.value.set(t1.x, t1.y, t1.z, ease(clamp01((ball - 0.45) / 0.55)));
    f.uL.value.copy(KEY).transformDirection(root).multiplyScalar(0.75).add(sun).normalize(); // half the painter's light, half the glen's sun
  }
  flush() { this.list.forEach((f, i) => (f.a.visible = f.o.visible = i < this.n)); this.n = 0; }
}
