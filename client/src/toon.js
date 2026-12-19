// Cel-shading toolkit: stepped lighting, inked outlines and a small geometry builder.
import * as THREE from 'three';
import { FFA, G } from '../../shared/map.js';

const grad = (steps) => { const t = new THREE.DataTexture(new Uint8Array(steps.flatMap((v) => [v, v, v, 255])), steps.length, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
export const GRAD = grad([118, 118, 178, 255, 255]);
export const GRAD_SOFT = grad([120, 150, 205, 255]);
export const uTime = { value: 0 };

const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}
`;
export { NOISE };

/** Flat vertex-coloured cel material; rim adds the bright anime edge light. */
export function toon({ rim = 0, side = THREE.FrontSide, soft = false, emissive = 0x000000, color = 0xffffff, flash = false, map = null, vertexColors = true } = {}) {
  const m = new THREE.MeshToonMaterial({ vertexColors, gradientMap: soft ? GRAD_SOFT : GRAD, side, emissive, color, map });
  if (rim || flash) {
    const u = (m.userData.u = { uRim: { value: rim }, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) } });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRim;uniform vec4 uFlash;')
        .replace('#include <opaque_fragment>', `float rimv=1.-max(dot(normalize(normal),normalize(vViewPosition)),0.);
        outgoingLight+=diffuseColor.rgb*step(.66,rimv)*uRim; outgoingLight=mix(outgoingLight,uFlash.rgb,uFlash.a);\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'toonrim';
  }
  return m;
}

/** Painted masonry: blocks, mortar, moss at the foot, rain streaks under the parapet. */
export function stoneMat({ block = [1.5, 0.62], moss = 1, interior = false } = {}) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: GRAD }), hall = { value: new THREE.Vector3(G + 49.4, G + 73.6, FFA ? 1 : 0) }; // where the throne rooms lie
  m.onBeforeCompile = (s) => {
    s.uniforms.uHall = hall;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 muv;varying vec2 vMuv;varying vec3 vWp;varying vec3 vWn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMuv=muv;vWp=(modelMatrix*vec4(position,1.)).xyz;vWn=mat3(modelMatrix)*normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vMuv;varying vec3 vWp;varying vec3 vWn;uniform vec3 uHall;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 b=vec2(${block[0].toFixed(2)},${block[1].toFixed(2)}); vec2 q=vMuv/b; float row=floor(q.y); q.x+=h21(vec2(row,3.1))*.9+mod(row,2.)*.5;
        vec2 id=floor(q),f=fract(q); float w=.35+.65*h21(id+9.); 
        vec2 d=min(f,1.-f)*b; float fw=fwidth(vMuv.y)+fwidth(vMuv.x)*.5; float fade=1.-smoothstep(.05,.22,fw);
        float edge=min(d.x,d.y); float mortar=1.-smoothstep(.025,.05+fw,edge);
        float tone=h21(id*1.7+2.); float big=fbm(vWp.xz*.11+vWp.y*.13);
        vec3 c=diffuseColor.rgb; c*=mix(1.,.86+.26*step(.35,tone)*w+.1*step(.8,tone),fade);
        c=mix(c,c*vec3(1.1,1.02,.9),step(.55,big)*.7); c=mix(c,c*vec3(.86,.93,1.04),step(big,.42)*.8);
        c*=1.-.42*mortar*fade; float hl=step(f.y,1.-.0)*(1.-smoothstep(.0,.07,abs(d.y-.09)))*step(.5,f.y)*fade; c*=1.+.1*hl;
        ${interior ? '' : `float mn=fbm(vMuv*vec2(.5,.8)+vWp.xz*.1); float up=step(.6,vWn.y);
        float ms=step(vWp.y+mn*4.2-1.6+up*-0.0,1.1)+step(.64,mn)*step(.5,fbm(vWp.xz*.35+vWp.y*.2))*.8; c=mix(c,vec3(.33,.47,.2)*(.8+.4*step(.5,vn(vMuv*3.))),clamp(ms,0.,1.)*.72*${moss.toFixed(2)});
        float st=step(.72,vn(vec2(vMuv.x*1.1,vMuv.y*.07)))*(1.-up); c*=1.-.13*st;`}
        ${interior ? '' : `vec2 hp=abs(vWp.xz); if(uHall.z>.5)hp=vec2(min(hp.x,hp.y),max(hp.x,hp.y)); float hall=step(hp.x,13.62)*step(uHall.x,hp.y)*step(hp.y,uHall.y)*step(vWp.y,11.6); if(hall>.5){ c=diffuseColor.rgb*(.97+.1*step(.5,tone)*fade); c*=1.-.22*mortar*fade; c=mix(c,vec3(.80,.72,.60),.6); }`}
        diffuseColor.rgb=c; }`);
  };
  m.customProgramCacheKey = () => 'stone' + block + moss + interior;
  return m;
}

/** Ink line: back faces pushed along smoothed normals, width steady on screen. */
const outlineCache = new Map();
export function outlineMat(width = 1, color = 0x1d1822) {
  const key = width + '_' + color; if (outlineCache.has(key)) return outlineCache.get(key);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uW: { value: width }, uC: { value: new THREE.Color(color) } }]),
    vertexShader: `attribute vec3 onormal;uniform float uW;
      #include <common>
      #include <fog_pars_vertex>
      void main(){ vec3 p=position; vec3 n=onormal;
      #ifdef USE_INSTANCING
        mat4 im=instanceMatrix; vec4 wp=modelMatrix*im*vec4(p,1.); vec3 wn=normalize(mat3(modelMatrix)*mat3(im)*n+1e-5);
      #else
        vec4 wp=modelMatrix*vec4(p,1.); vec3 wn=normalize(mat3(modelMatrix)*n+1e-5);
      #endif
        float dist=length(cameraPosition-wp.xyz); wp.xyz+=wn*uW*clamp(dist*.0021,.008,.11);
        vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 uC;
      #include <common>
      #include <fog_pars_fragment>
      void main(){ gl_FragColor=vec4(uC,1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  outlineCache.set(key, m); return m;
}

// ---------------------------------------------------------------- geometry builder
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _c = new THREE.Color(), _n3 = new THREE.Matrix3();
const cache = new Map();
const prim = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

export class Geo {
  static lod = 1;
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.base = new THREE.Matrix4(); }
  at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { this.base.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(s, s, s)); return this; }
  /** o: {p:[x,y,z], r:[rx,ry,rz], s:[sx,sy,sz]|n, c:color, c2: top colour} */
  add(g, o = {}, muv = null) {
    const p = o.p || [0, 0, 0], r = o.r || [0, 0, 0], s = typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s || [1, 1, 1];
    _m.compose(_v.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(r[0], r[1], r[2])), new THREE.Vector3(s[0], s[1], s[2])).premultiply(this.base);
    _n3.getNormalMatrix(_m); const flip = _m.determinant() < 0;
    const P = g.attributes.position, N = g.attributes.normal, b = this.p.length / 3; g.computeBoundingBox?.call(g); const bb = g.boundingBox;
    const c1 = new THREE.Color(o.c ?? 0xffffff), c2 = o.c2 !== undefined ? new THREE.Color(o.c2) : null;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i); const ty = c2 ? (_v.y - bb.min.y) / (bb.max.y - bb.min.y || 1) : 0; const uv = muv ? muv(_v, i, N) : [0, 0];
      _v.applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize(); this.n.push(_v.x, _v.y, _v.z);
      _c.copy(c1); if (c2) _c.lerp(c2, ty); if (o.cf) o.cf(_c, i, ty); this.c.push(_c.r, _c.g, _c.b); this.u.push(uv[0], uv[1]);
    }
    const I = g.index; const cnt = I ? I.count : P.count;
    for (let i = 0; i < cnt; i += 3) { const a = I ? I.getX(i) : i, d = I ? I.getX(i + 1) : i + 1, e = I ? I.getX(i + 2) : i + 2; flip ? this.i.push(b + a, b + e, b + d) : this.i.push(b + a, b + d, b + e); }
    return this;
  }
  box(w, h, d, o = {}) {
    return this.add(prim('box', () => new THREE.BoxGeometry(1, 1, 1)), { ...o, s: [w, h, d] }, (v, i, N) => { const p = o.p || [0, 0, 0]; const X = p[0] + v.x * w, Y = p[1] + v.y * h, Z = p[2] + v.z * d; return Math.abs(N.getY(i)) > 0.5 ? [X, Z] : Math.abs(N.getX(i)) > 0.5 ? [Z, Y] : [X, Y]; });
  }
  /** box given by extents */
  ext(x0, x1, y0, y1, z0, z1, c, o = {}) { return this.box(x1 - x0, y1 - y0, z1 - z0, { p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], c, ...o }); }
  cyl(rt, rb, h, seg = 12, o = {}, open = false) {
    const g = prim(`c${rt}_${rb}_${h}_${seg}_${open}_${o.th || 0}_${o.tl || 0}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open, o.th || 0, o.tl || Math.PI * 2)); const R = Math.max(rt, rb), y = (o.p || [0, 0, 0])[1];
    return this.add(g, o, (v, i, N) => Math.abs(N.getY(i)) > 0.9 ? [v.x, v.z] : [g.attributes.uv.getX(i) * R * (o.tl || Math.PI * 2), v.y + y]);
  }
  sph(r, o = {}, ws = 12, hs = 9) { ws = Math.max(5, Math.round(ws * Geo.lod)); hs = Math.max(4, Math.round(hs * Geo.lod)); return this.add(prim(`s${r}_${ws}_${hs}`, () => new THREE.SphereGeometry(r, ws, hs)), o); }
  ico(r, d = 1, o = {}) { return this.add(prim(`i${r}_${d}`, () => { const g = new THREE.IcosahedronGeometry(r, d); g.computeVertexNormals(); return g; }), o); }
  cap(r, l, o = {}, seg = 9) { seg = Math.max(5, Math.round(seg * Geo.lod)); const cs = Geo.lod < 1 ? 2 : 4; return this.add(prim(`k${r}_${l}_${seg}_${cs}`, () => new THREE.CapsuleGeometry(r, l, cs, seg)), o); }
  cone(r, h, seg = 12, o = {}) { return this.cyl(0.001, r, h, seg, o); }
  torus(r, t, o = {}, arc = Math.PI * 2, a = 6, b = 18) { return this.add(prim(`t${r}_${t}_${arc}_${a}_${b}`, () => new THREE.TorusGeometry(r, t, a, b, arc)), o); }
  lathe(pts, seg = 12, o = {}) { return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg), o); }
  tube(pts, r, o = {}, seg = 14, rs = 7) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, rs), o); }
  shape(pts, depth, o = {}) { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))); return this.add(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2), o); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('muv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i);
    // smoothed normals for the outline hull so hard corners do not split
    const map = new Map(), P = this.p, N = this.n, key = (i) => `${Math.round(P[i] * 500)},${Math.round(P[i + 1] * 500)},${Math.round(P[i + 2] * 500)}`;
    for (let i = 0; i < P.length; i += 3) { const k = key(i); let a = map.get(k); if (!a) map.set(k, (a = [0, 0, 0])); a[0] += N[i]; a[1] += N[i + 1]; a[2] += N[i + 2]; }
    const on = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { const a = map.get(key(i)), l = Math.hypot(...a) || 1; on[i] = a[0] / l; on[i + 1] = a[1] / l; on[i + 2] = a[2] / l; }
    g.setAttribute('onormal', new THREE.BufferAttribute(on, 3)); g.computeBoundingSphere(); return g;
  }
}
/** mesh + its outline */
export function inked(geo, mat, width = 1, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive;
  if (width) { const o = new THREE.Mesh(geo, outlineMat(width)); o.matrixAutoUpdate = false; m.add(o); m.userData.ink = o; }
  return m;
}
export const shade = (hex, f) => { const c = new THREE.Color(hex); c.multiplyScalar(f); return c.getHex(); };
export const mixc = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
export const TEAM = [
  { name: 'Red', main: 0xc2303a, dark: 0x7d1a2a, light: 0xf0736a, css: '#ff6a5e', roof: 0x9c3a3c },
  { name: 'Blue', main: 0x2f62c4, dark: 0x1b3478, light: 0x79b4ff, css: '#6bb0ff', roof: 0x3d5a94 },
  // the four castles of a free for all
  { name: 'Purple', main: 0x7b35b5, dark: 0x43196b, light: 0xc48bf0, css: '#cb92ff', roof: 0x65408c, stone: [0x9a90a2, 0xb4aabd, 0x746b7e] },
  { name: 'Green', main: 0x2a9440, dark: 0x145226, light: 0x7edc82, css: '#74e07c', roof: 0x3a7848, stone: [0x909a8e, 0xabb5a7, 0x6c766a] },
  { name: 'Orange', main: 0xe2661a, dark: 0x8c340c, light: 0xffa866, css: '#ff9a4d', roof: 0xb0562c, stone: [0xa38f7e, 0xbfa995, 0x7f6c5d] },
  { name: 'Yellow', main: 0xecc41e, dark: 0x9a7208, light: 0xfff08a, css: '#ffe84d', roof: 0xc09a2e, stone: [0xa39c86, 0xbfb8a0, 0x7f7866] },
];
/** Which entry of TEAM a clan wears on the map in use. */
export const pal = (t) => t + (FFA ? 2 : 0);
