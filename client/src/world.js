// The glen itself: sky, terrain, lochs, grass, trees, the two mythic isles.
import * as THREE from 'three';
import { terrain, FFA, G, ISLE_X, ISLES, STONES, ROCKS, smooth, WATER_LOCH } from '../../shared/map.js';
import { Geo, toon, inked, outlineMat, stoneMat, NOISE, uTime, GRAD, mixc } from './toon.js';

const rng = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296);
const noise2 = (x, z) => Math.sin(x * 0.031 + 1.7) * Math.cos(z * 0.027 - 0.6) * 0.5 + Math.sin(x * 0.071 - z * 0.053) * 0.3 + Math.cos(x * 0.13 + z * 0.11 + 2) * 0.2;
/** Visual height: the walkable terrain plus the hills that close the glen in. */
export function vheight(x, z) {
  if (FFA) { // hills behind every isle and every castle
    const ax = Math.abs(x), az = Math.abs(z), D = Math.max(ax, az), L = Math.min(ax, az), k = Math.max(smooth(45, 100, Math.hypot(ax - 88, az - 88)) * smooth(54, 64, L), smooth(192, 262, D)); let h = terrain(x, z);
    if (k > 0) h += k * (30 + 17 * noise2(x, z)) + smooth(0, 0.14, k) * 2.2; return h;
  }
  const ax = Math.abs(x), az = Math.abs(z); let h = terrain(x, z);
  const side = smooth(58.5, 128, ax) * smooth(62, 76, az), end = smooth(176, 250, az);
  const k = Math.max(side, end);
  if (k > 0) h += k * (30 + 17 * noise2(x, z)) + smooth(0, 0.14, k) * 2.2;
  return h;
}

/** Builds the glen of the map in use (see useMap). */
export function buildWorld(scene, quality) {
  const FFA_ = FFA, HX = FFA ? 206 : 140, HZ = FFA ? 206 : 190, kindAt = (k) => ISLES.filter((I) => I.kind === k), vec = (I) => `vec2(${I.x.toFixed(1)},${I.z.toFixed(1)})`; // half the size of the ground; isles of one kind
  const toIsle = (k) => kindAt(k).map((I) => `length(p-${vec(I)})`).reduce((a, b) => `min(${a},${b})`); // shader: how far to the nearest of them
  const W = { tick: [], quality, uWinter: { value: 0 } };
  const R = rng(77);
  // ------------------------------------------------ light & sky
  scene.fog = new THREE.Fog(0xbfe0ea, 90, 430);
  const sun = new THREE.DirectionalLight(0xfff0cf, 2.9); sun.castShadow = quality > 0;
  const SM = quality > 1 ? 2048 : 1536; sun.shadow.mapSize.set(SM, SM); const sc = sun.shadow.camera; sc.left = sc.bottom = -46; sc.right = sc.top = 46; sc.near = 10; sc.far = 190; sun.shadow.bias = -0.0014; sun.shadow.normalBias = 0.16;
  scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(0xbcdcff, 0x93a070, 1.75); scene.add(hemi); W.sun = sun; W.hemi = hemi;
  const SUN = new THREE.Vector3(0.62, 0.62, 0.34).normalize(); W.SUN = SUN;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSun: { value: SUN }, uT: uTime, uW: { value: 0 } },
    vertexShader: 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;uniform vec3 uSun;uniform float uT,uW;${NOISE}
    void main(){vec3 d=normalize(vD);float y=d.y;vec3 c=mix(vec3(.96,.93,.80),vec3(.62,.86,.94),smoothstep(-.02,.16,y));c=mix(c,vec3(.25,.62,.90),smoothstep(.1,.45,y));c=mix(c,vec3(.10,.36,.75),smoothstep(.4,1.,y));
      float s=max(dot(d,normalize(uSun)),0.);c+=vec3(1.,.85,.55)*(smoothstep(.9975,.9982,s)*.9+pow(s,60.)*.28+pow(s,6.)*.10);
      vec2 p=d.xz/(y+.22)*2.1;float ci=fbm(vec2(p.x*.55+uT*.004,p.y*2.3));c=mix(c,vec3(1.,.99,.95),smoothstep(.60,.64,ci)*.45*smoothstep(.12,.35,y));
      c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.82,.9,1.05),uW*.6);
      gl_FragColor=vec4(pow(c,vec3(1.55)),1.);
      #include <colorspace_fragment>
    }` }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); W.sky = sky;
  // painted cumulus
  const cloudTex = [0, 1, 2, 3].map((i) => cloud(rng(11 + i * 7)));
  const clouds = new THREE.Group();
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + R() * 0.2, r = 620 + R() * 120, s = 190 + R() * 190;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.5), new THREE.MeshBasicMaterial({ map: cloudTex[i % 4], transparent: true, depthWrite: false, fog: false }));
    m.position.set(Math.cos(a) * r, 80 + R() * 120 + (i % 3) * 38, Math.sin(a) * r); m.lookAt(0, 40, 0); if (R() < 0.5) m.scale.x = -1, m.material.side = THREE.DoubleSide; m.renderOrder = -8; clouds.add(m);
  }
  scene.add(clouds); W.tick.push((t) => (clouds.rotation.y = t * 0.0022)); W.clouds = clouds;

  // ------------------------------------------------ height + mask texture for grass shader
  const tw = HX * 2, th = HZ * 2, data = new Uint16Array(tw * th * 4), H = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
    const x = i - HX + 0.5, z = j - HZ + 0.5, o = (j * tw + i) * 4; data[o] = H(vheight(x, z)); data[o + 1] = H(grassMask(x, z)); data[o + 2] = H(snowAt(x, z)); data[o + 3] = H(1);
  }
  const htex = new THREE.DataTexture(data, tw, th, THREE.RGBAFormat, THREE.HalfFloatType); htex.minFilter = htex.magFilter = THREE.LinearFilter; htex.needsUpdate = true;
  const GROUND = /* glsl */`
  vec3 grassCol(vec2 p){float n=fbm(p*.045),m=fbm(p*.16+4.);vec3 a=vec3(.14,.36,.07),b=vec3(.235,.47,.09),c=vec3(.42,.60,.14);
    vec3 g=mix(a,b,step(.42,n+m*.18-.06));g=mix(g,c,step(.66,n*.7+m*.42));return g;}`;

  // ------------------------------------------------ ground
  const seg = FFA ? (quality > 0 ? [275, 275] : [206, 206]) : [quality > 0 ? 187 : 140, quality > 0 ? 254 : 190];
  const gg = new THREE.PlaneGeometry(HX * 2, HZ * 2, seg[0], seg[1]).rotateX(-Math.PI / 2); const gp = gg.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, vheight(gp.getX(i), gp.getZ(i)));
  gg.computeVertexNormals();
  const gm = new THREE.MeshToonMaterial({ gradientMap: GRAD });
  gm.customProgramCacheKey = () => 'ground' + FFA_; // the two maps paint their ground differently
  gm.onBeforeCompile = (s) => {
    s.uniforms.uT = uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vWn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vWn;${NOISE}${GROUND}`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p=vW.xz; float ax=abs(p.x),az=abs(p.y); ${FFA ? 'float dg=abs(ax-az)*.7071; { float q=max(ax,az); ax=min(ax,az); az=q; }' : ''} float d=az-${G.toFixed(1)}; float n=fbm(p*.22),n2=vn(p*1.7);
        vec3 c=grassCol(p);
        // the trodden road between the castles, with a spur to each causeway
        float road=${FFA ? 'min(min(ax-3.1,dg-2.),length(p)-8.5)' : 'min(ax-3.1,max(az-2.2,-(ax-3.)))'}+ (n-.5)*3.2+(n2-.5)*.7; ${FFA ? '' : 'if(ax>54.)road=9.;'}
        if(d<-9.){ vec3 dirt=mix(vec3(.50,.36,.20),vec3(.62,.47,.28),step(.5,n2)); dirt=mix(dirt,vec3(.70,.57,.38),step(.78,vn(p*3.1))*.7); c=mix(c,vec3(.29,.40,.12),step(road,.75)); c=mix(c,dirt,step(road,.2)); }
        // castle yard: cobbles and packed earth
        float yard=max(ax-27.5,max(4.-d,d-45.)); if(yard<0.){ vec2 q=p*1.15; q.x+=mod(floor(q.y),2.)*.5+h21(vec2(floor(q.y),2.))*.3; vec2 f=fract(q); vec2 e=min(f,1.-f); float mo=1.-smoothstep(.04,.04+fwidth(q.y)*1.6+.05,min(e.x,e.y)); float tn=h21(floor(q));
          vec3 cob=mix(vec3(.47,.45,.43),vec3(.58,.55,.50),step(.45,tn)); cob*=1.-.35*mo*(1.-smoothstep(.1,.5,fwidth(q.y))); float gr=step(.62,fbm(p*.3+9.))*step(3.2,ax); c=mix(cob,c*.92,gr); }
        else if(d>-10.5&&d<91.&&ax<43.){ float ed=step(.5,n+.1*n2); c=mix(c,vec3(.46,.40,.30),ed*.55);}
        float steep=1.-normalize(vWn).y; float bank=step(.16,steep)*step(vW.y,-.12); c=mix(c,vec3(.42,.36,.28)*(.85+.3*step(.5,n2)),bank); c=mix(c,vec3(.80,.72,.50)*(.9+.15*step(.5,n2)),step(vW.y,-.55)*${FFA ? 'step(length(vec2(ax,az)-88.),42.)*step(50.,ax)' : 'step(60.,ax)*(1.-step(62.,az))'});
        // hills: heather, scree and bare rock
        float hill=step(3.5,vW.y); float hn=fbm(p*.06+3.); c=mix(c,vec3(.50,.28,.44),hill*step(.56,hn)*.75); c=mix(c,mix(vec3(.30,.31,.30),vec3(.38,.38,.36),step(.5,n2)),hill*step(.60,steep+.2*(hn-.5))); 
        // the Cailleach keeps her isle in frost
        float sr=${toIsle(1)}; float sn=step(sr+(n-.5)*9.,21.5); c=mix(c,mix(vec3(.50,.62,.78),vec3(.62,.72,.84),step(.45,n2)),sn*step(-.6,vW.y)); 
        float kr=${toIsle(0)}; c=mix(c,vec3(.16,.52,.36),step(kr+(n-.5)*7.,12.)*.55);
        diffuseColor.rgb=c; }`);
  };
  const ground = new THREE.Mesh(gg, gm); ground.receiveShadow = true; scene.add(ground);

  // ------------------------------------------------ the Highlands: a ring of munros, near and far
  {
    const h2 = (x, z) => { const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return n - Math.floor(n); };
    const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let f = x - i, g = z - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (h2(i, j) * (1 - f) + h2(i + 1, j) * f) * (1 - g) + (h2(i, j + 1) * (1 - f) + h2(i + 1, j + 1) * f) * g; };
    const ridge = (x, z) => { let a = 1, f = 1, s = 0, w = 1; for (let o = 0; o < 5; o++) { let n = 1 - Math.abs(vn(x * f + o * 17.3, z * f - o * 9.1) * 2 - 1); n *= n * w; w = Math.min(1, n * 1.9); s += n * a; a *= 0.5; f *= 2.07; } return s / 1.7; };
    const peaks = [[-290, -60, 150, 150], [-275, 120, 130, 118], [295, 40, 160, 155], [285, -140, 130, 125], [20, 345, 160, 150], [-150, 320, 130, 115], [180, 315, 130, 125], [-20, -350, 165, 150], [165, -320, 130, 118], [-175, -315, 135, 130], [330, 190, 150, 130], [-340, -200, 160, 140]].map(([x, z, r, h]) => { const k = FFA ? Math.max(1, 370 / Math.hypot(x, z)) : 1; return [x * k, z * k, r, h]; });
    W.mheight = (x, z) => {
      const ax = Math.abs(x), az = Math.abs(z), out = FFA ? smooth(198, 345, Math.max(ax, az)) : Math.max(smooth(130, 300, ax), smooth(182, 330, az)); const cx = Math.max(-HX, Math.min(HX, x)), cz = Math.max(-HZ, Math.min(HZ, z)), od = Math.hypot(x - cx, z - cz), edge = vheight(cx, cz) * (1 - smooth(0, 130, od)); if (out <= 0) return Math.max(-6, edge);
      let m = 16 + 66 * ridge(x * 0.0082 + 3.1, z * 0.0082 + 1.7) + 12 * ridge(x * 0.03, z * 0.03); for (const [px, pz, pr, ph] of peaks) { const d = Math.hypot(x - px, z - pz) / pr; if (d < 1) m += ph * (1 - d) ** 1.5 * (0.78 + 0.5 * ridge(x * 0.015, z * 0.015)); }
      const r = Math.hypot(x, z), far = 1 - smooth(430, 560, r) * 0.55; const glen = 1 - 0.55 * Math.exp(-((x - 60 * Math.sin(z * 0.006)) ** 2) / 2600) * smooth(200, 260, az); // the glen runs on between the peaks
      const hh = -6 + out * m * far * glen + smooth(0, 0.1, out) * 4; return Math.max(hh, edge > 0.5 ? edge + out * m * 0.55 : edge);
    };
    const N = quality > 0 ? 170 : 120, RR = 70, pos = [], idx = [];
    // square rings growing outwards: fine near the glen, coarse far away
    const X0 = FFA ? 194 : 126, Z0 = FFA ? 194 : 180, ring = quality > 0 ? 58 : 38; const P2 = N * 2 + 60;
    for (let j = 0; j <= ring; j++) { const k = (j / ring) ** 1.35, ex = X0 + k * 470, ez = Z0 + k * 440; for (let i = 0; i <= P2; i++) { const a = i / P2 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), m = 1 / Math.max(Math.abs(c) / ex, Math.abs(q) / ez); const jx = (h2(i % P2, j) - 0.5) * 5 * (j > 1 ? 1 : 0), jz = (h2(j, i % P2) - 0.5) * 5 * (j > 1 ? 1 : 0); const x = c * m + jx, z = q * m + jz; const b = Math.abs(x) < HX + 0.5 && Math.abs(z) < HZ + 0.5; pos.push(x, b ? vheight(x, z) - 1.6 : W.mheight(x, z), z); } }
    for (let j = 0; j < ring; j++) for (let i = 0; i < P2; i++) { const a = j * (P2 + 1) + i, b = a + P2 + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getY(P2 * 10) < 0) { for (let i = 0; i < idx.length; i += 3) { const q = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = q; } g.setIndex(idx); g.computeVertexNormals(); }
    g = g.toNonIndexed(); g.computeVertexNormals(); // faceted crags
    const mm = new THREE.MeshToonMaterial({ gradientMap: GRAD, fog: false });
    mm.onBeforeCompile = (q) => {
      q.uniforms.uWin = W.uWinter; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vWn=normal;');
      q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vWn;uniform float uWin;${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p=vW.xz; float n=fbm(p*.035),m=fbm(p*.11+vW.y*.05),st=1.-normalize(vWn).y; float y=vW.y+n*26.-13.;
        vec3 c=mix(vec3(.17,.36,.10),vec3(.28,.46,.13),step(.5,n)); c=mix(c,vec3(.43,.22,.40),step(.50,m)*step(4.,y)*step(y,86.)*.9); c=mix(c,vec3(.50,.43,.20),step(.60,n)*step(m,.5)*step(30.,y)*.8);
        vec3 rock=mix(vec3(.34,.35,.40),vec3(.46,.46,.49),step(.5,m)); rock=mix(rock,vec3(.27,.28,.34),step(.8,vn(vec2(p.x*.05+p.y*.05,vW.y*.22)))*.8); float cr=step(.56-smoothstep(45.,150.,y)*.36,st+(m-.5)*.22); c=mix(c,rock,cr);
        float snl=112.-uWin*75.; float sn=step(snl,y)*step(st+(m-.5)*.25,.62); c=mix(c,vec3(.90,.95,1.),sn);
        diffuseColor.rgb=c; }`).replace('#include <opaque_fragment>', `#include <opaque_fragment>
        { float dist=length(vW.xz); float hz=smoothstep(190.,680.,dist)*.78; hz=min(.86,hz+smoothstep(60.,0.,vW.y)*smoothstep(180.,420.,dist)*.35); gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.40,.66,.80),hz); }`);
    };
    const mt = new THREE.Mesh(g, mm); mt.frustumCulled = false; scene.add(mt); W.mountains = mt;
    // mist lying in the corries
    const mc = document.createElement('canvas'); mc.width = 512; mc.height = 128; const q = mc.getContext('2d'); for (let i = 0; i < 40; i++) { const x = 60 + R() * 392, y = 64 + (R() - 0.5) * 34, r = 20 + R() * 34, gr = q.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr; q.fillRect(x - r, y - r, r * 2, r * 2); }
    const mtx = new THREE.CanvasTexture(mc); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + 0.3, r = (FFA ? 290 : 225) + R() * 50, m = new THREE.Mesh(new THREE.PlaneGeometry(220, 46), new THREE.MeshBasicMaterial({ map: mtx, transparent: true, depthWrite: false, fog: false, opacity: 0.85 })); m.position.set(Math.cos(a) * r, 34 + R() * 34, Math.sin(a) * r * 1.15); m.lookAt(0, m.position.y, 0); scene.add(m); const b = m.position.clone(); W.tick.push((t) => { m.position.x = b.x + Math.sin(t * 0.03 + i) * 14; m.position.z = b.z + Math.cos(t * 0.025 + i) * 14; }); }
  }

  // ------------------------------------------------ water (lochs and both moats share one level)
  const wmat = new THREE.ShaderMaterial({
    transparent: true, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 }, uH: { value: null }, uSun: { value: SUN } }]),
    vertexShader: '#include <common>\n#include <fog_pars_vertex>\nvarying vec3 vW;void main(){vW=position;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying vec3 vW;uniform float uT;uniform sampler2D uH;uniform vec3 uSun;${NOISE}
    vec2 cell(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=vec2(h21(i+g),h21(i+g+7.7));o=.5+.42*sin(uT*.9+6.28*o);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b-a);}
    void main(){ vec2 uv=(vW.xz+vec2(${HX}.,${HZ}.))/vec2(${HX * 2}.,${HZ * 2}.); float h=-3.5; if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.)h=texture2D(uH,uv).r; float dep=vW.y-h;
      vec3 V=normalize(cameraPosition-vW); float fr=pow(1.-max(V.y,0.),3.);
      vec3 c=mix(vec3(.12,.52,.60),vec3(.05,.28,.46),smoothstep(.2,2.2,dep)); c=mix(c,vec3(.50,.78,.90),fr*.75);
      vec2 w=cell(vW.xz*.42+vec2(uT*.06,0.)); float far=smoothstep(60.,20.,length(cameraPosition-vW)); float ln=(1.-smoothstep(.02,.07,w.y))*far; c=mix(c,vec3(.75,.95,.98),ln*.55*step(.4,vn(vW.xz*.13+uT*.05)));
      float sp=step(.965,vn(vW.xz*vec2(1.6,.5)+uT*.35))*smoothstep(160.,40.,length(cameraPosition-vW)); c+=sp*.5;
      float fo=dep+.10*sin(uT*1.6+vn(vW.xz*.8)*9.); c=mix(c,vec3(.93,.99,1.),step(fo,.17)+step(abs(fo-.42),.05)*.7);
      gl_FragColor=vec4(c,mix(.80,.96,smoothstep(0.,1.6,dep)));
      #include <colorspace_fragment>
      #include <fog_fragment>
    }` });
  wmat.uniforms.uT = uTime; wmat.uniforms.uH.value = htex; wmat.uniforms.uSun.value = SUN;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(700, FFA ? 700 : 560, 1, 1).rotateX(-Math.PI / 2).translate(0, WATER_LOCH + 0.12, 0), wmat); scene.add(water);

  // ------------------------------------------------ grass: one patch that follows the camera
  const blades = [0, 9000, 22000][quality], PATCH = 66;
  if (blades) {
    const bg = new THREE.BufferGeometry(), P = [], I = [], K = [];
    for (let b = 0; b < 4; b++) { const a = b * 2.4, ox = Math.cos(a) * 0.17 * (b ? 1 : 0), oz = Math.sin(a) * 0.17 * (b ? 1 : 0), h = 0.75 + 0.25 * Math.sin(b * 5.1), w = 0.055, cx = Math.cos(a + 1), cz = Math.sin(a + 1), v = P.length / 3; const lx = Math.cos(a) * 0.13, lz = Math.sin(a) * 0.13;
      P.push(ox - cx * w, 0, oz - cz * w, ox + cx * w, 0, oz + cz * w, ox - cx * w * 0.7 + lx * 0.4, h * 0.5, oz - cz * w * 0.7 + lz * 0.4, ox + cx * w * 0.7 + lx * 0.4, h * 0.5, oz + cz * w * 0.7 + lz * 0.4, ox + lx, h, oz + lz); K.push(0, 0, 0.5, 0.5, 1); I.push(v, v + 1, v + 2, v + 1, v + 3, v + 2, v + 2, v + 3, v + 4); }
    bg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bg.setAttribute('k', new THREE.Float32BufferAttribute(K, 1)); bg.setIndex(I);
    const ig = new THREE.InstancedBufferGeometry(); ig.index = bg.index; ig.attributes.position = bg.attributes.position; ig.attributes.k = bg.attributes.k; ig.instanceCount = blades;
    const off = new Float32Array(blades * 4); for (let i = 0; i < blades; i++) { off[i * 4] = R() * PATCH; off[i * 4 + 1] = R() * PATCH; off[i * 4 + 2] = R(); off[i * 4 + 3] = R() * 6.28; } ig.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4));
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 }, uH: { value: null }, uC: { value: new THREE.Vector3() }, uPl: { value: new THREE.Vector3(0, -99, 0) } }]),
      vertexShader: `attribute vec4 off;attribute float k;uniform float uT;uniform sampler2D uH;uniform vec3 uC,uPl;varying vec3 vC;varying float vK;
      #include <common>\n#include <fog_pars_vertex>\n${NOISE}${GROUND}
      void main(){ float S=${PATCH}.; vec2 w=mod(off.xy-uC.xz,S)-S*.5+uC.xz; vec2 uv=(w+vec2(${HX}.,${HZ}.))/vec2(${HX * 2}.,${HZ * 2}.); vec4 t=texture2D(uH,uv); float g=t.g; float dc=length(w-uC.xz);
        float sc=smoothstep(.35,.75,g)*(.55+.75*off.z)*smoothstep(S*.5,S*.34,dc)*(.75+.5*step(.5,vn(w*.2))); float ca=cos(off.w),sa=sin(off.w); vec3 p=position*vec3(1.25,.72,1.25); p.xz=mat2(ca,-sa,sa,ca)*p.xz;
        float gust=sin(uT*1.7+w.x*.13+w.y*.09)*.5+sin(uT*3.1+w.x*.4)*.2; p.x+=k*k*(gust*.22+.05); p.z+=k*k*gust*.08;
        vec2 aw=w-uPl.xz; float pd=length(aw); p.xz+=k*normalize(aw+1e-4)*smoothstep(1.1,.2,pd)*.45; p.y*=1.-.45*smoothstep(1.,.2,pd);
        p*=sc; vec3 wp=vec3(w.x,t.r-.03,w.y)+p; if(sc<.05)wp.y-=50.;
        vec3 b=grassCol(w); vC=mix(b*.86,b*1.28+vec3(.05,.06,0.),k*k); vC=mix(vC,vC*vec3(1.2,1.1,.6),step(.86,off.z)); vC=mix(vC,mix(vec3(.48,.62,.80),vec3(.86,.93,1.),k),t.b); vK=k; vec4 mvPosition=viewMatrix*vec4(wp,1.); gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`, fragmentShader: `varying vec3 vC;varying float vK;\n#include <common>\n#include <fog_pars_fragment>\nvoid main(){gl_FragColor=vec4(vC*1.12,1.);\n#include <colorspace_fragment>\n#include <fog_fragment>\n}` });
    mat.uniforms.uT = uTime; mat.uniforms.uH.value = htex; const gr = new THREE.Mesh(ig, mat); gr.frustumCulled = false; scene.add(gr); W.grass = mat.uniforms;
  }

  // ------------------------------------------------ scatter: flowers, heather, rocks, pines, birches
  const inst = (geo, mat, list, width = 1, cast = true) => {
    if (list.length > 40) { const q = [[], [], [], [], [], [], [], []]; for (const o of list) q[(o[0] > 0 ? 1 : 0) + 2 * Math.min(3, Math.floor((o[2] + HZ) / (HZ / 2)))].push(o); for (const l of q) if (l.length) inst1(geo, mat, l, width, cast); return; }
    return inst1(geo, mat, list, width, cast); };
  const inst1 = (geo, mat, list, width, cast) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
    list.forEach((o, i) => { M.compose(v.set(o[0], o[1], o[2]), q.setFromEuler(e.set(0, o[4], 0)), s.set(o[3], o[3] * (o[5] || 1), o[3])); m.setMatrixAt(i, M); }); m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m);
    if (width) { const k = new THREE.InstancedMesh(geo, outlineMat(width), list.length); k.instanceMatrix = m.instanceMatrix; k.boundingSphere = m.boundingSphere; scene.add(k); } return m;
  };
  const spots = (n, ok, s0, s1, sink = 0) => { const L = []; let tries = 0; while (L.length < n && tries++ < n * 60) { const x = (R() - 0.5) * HX * 2, z = (R() - 0.5) * HZ * 2; if (!ok(x, z)) continue; L.push([x, vheight(x, z) - sink, z, s0 + R() * (s1 - s0), R() * 6.28, 0.85 + R() * 0.35]); } return L; };
  const fmat = toon({ side: THREE.DoubleSide, soft: true });
  const flower = (c, mid) => { const g = new Geo(); for (let k = 0; k < 3; k++) { const a = k * 2.1, x = Math.cos(a) * 0.16, z = Math.sin(a) * 0.16, h = 0.42 + k * 0.1; g.cyl(0.012, 0.016, h, 3, { p: [x, h / 2, z], c: 0x4c7a2a }); g.ico(0.085, 0, { p: [x, h, z], s: [1.2, 0.6, 1.2], c, c2: mixc(c, 0xffffff, 0.35) }); g.ico(0.035, 0, { p: [x, h + 0.05, z], c: mid }); } return g.build(); };
  const meadow = (x, z) => snowAt(x, z) < 0.1 && grassMask(x, z) > 0.8 && vheight(x, z) < 6;
  const patchy = (k, t) => (x, z) => meadow(x, z) && Math.sin(x * 0.09 + k) + Math.cos(z * 0.11 - k * 2) + Math.sin((x + z) * 0.05 + k) > t; const fq = [0.25, 0.6, 1][quality] * (FFA ? 1.5 : 1);
  inst(flower(0xf7f3ea, 0xf2c230), fmat, spots(1000 * fq, patchy(1, 0.5), 0.7, 1.15), 0, false);
  inst(flower(0xe8452f, 0x40201a), fmat, spots(650 * fq, patchy(4, 0.7), 0.75, 1.2), 0, false);
  const heather = new Geo(); for (let k = 0; k < 5; k++) { const a = k * 1.26, r = 0.12 + (k % 3) * 0.1; heather.cyl(0.045, 0.02, 0.4, 3, { p: [Math.cos(a) * r, 0.22, Math.sin(a) * r], r: [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4], c: 0x6d8a3a, c2: 0xd07fd0 }); heather.ico(0.085, 0, { p: [Math.cos(a) * r * 1.5, 0.42 + (k % 2) * 0.05, Math.sin(a) * r * 1.5], s: [1, 1.3, 1], c: k % 2 ? 0xd98adf : 0xb866cf, c2: 0xf0b8ee }); }
  inst(heather.build(), fmat, spots(1700 * fq, (x, z) => (patchy(8, 0.4)(x, z) || (vheight(x, z) > 2.5 && vheight(x, z) < 24)) && (FFA ? offRoad(x, z) > 9 : Math.abs(x) > 12), 0.9, 1.9), 0, false);
  const thistle = new Geo(); thistle.cyl(0.02, 0.03, 0.8, 5, { p: [0, 0.4, 0], c: 0x5c8a4a }).sph(0.11, { p: [0, 0.84, 0], c: 0x4f7a3c }, 8, 6).cone(0.13, 0.2, 8, { p: [0, 0.98, 0], r: [Math.PI, 0, 0], c: 0xb45be0, c2: 0x8a3fc4 }); for (const a of [0, 2.1, 4.2]) thistle.cone(0.06, 0.45, 4, { p: [Math.cos(a) * 0.17, 0.35, Math.sin(a) * 0.17], r: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9], c: 0x5c8a4a });
  inst(thistle.build(), fmat, spots(160 * fq, (x, z) => meadow(x, z) && (FFA ? offRoad(x, z) > 6 : Math.abs(x) > 7), 0.9, 1.4), 0.6, false);
  const rock = (sd) => { const q = rng(sd), g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, mp = new Map(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`; if (!mp.has(k)) mp.set(k, 0.78 + q() * 0.36); const f = mp.get(k); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.8, p.getZ(i) * f); } g.computeVertexNormals(); return new Geo().add(g, { c: 0x77777a, cf: (c, i, t) => { if (g.attributes.normal.getY(i) > 0.75) c.set(0x7f9a4a); else if (g.attributes.normal.getY(i) > 0.2) c.set(0x9a988f); } }).build(); };
  const rmat = toon({}); const rk = [rock(1), rock(2), rock(3)]; W.rockGeo = rk;
  ROCKS.forEach(([x, z, r], i) => { const m = inked(rk[i % 3], rmat, 1.3); m.position.set(x, vheight(x, z) + r * 0.15, z); m.scale.set(r, r * 1.05, r); m.rotation.y = i * 1.9; scene.add(m); });
  inst(rk[0], rmat, spots(130, (x, z) => (meadow(x, z) && (FFA ? offRoad(x, z) > 11 : Math.abs(x) > 14 && Math.abs(z) < 48)) || vheight(x, z) > 5, 0.2, 0.7), 1); inst(rk[1], rmat, spots(70, (x, z) => vheight(x, z) > 8, 1.2, 3.4, 0.6), 1.2);
  // Scots pine
  const pineG = new Geo(); pineG.tube([[0, -0.6, 0], [0.12, 2.4, 0.05], [-0.1, 5, 0], [0.18, 7.8, 0.08]], 0.24, { c: 0x8a5238 }, 8, 7); pineG.tube([[0, 4.6, 0], [0.9, 5.4, 0.3], [1.7, 5.9, 0.5]], 0.1, { c: 0x9a5c3a }, 5, 5); pineG.tube([[0, 5.4, 0], [-0.9, 6.0, -0.4], [-1.5, 6.6, -0.5]], 0.1, { c: 0x9a5c3a }, 5, 5);
  for (const [x, y, z, r, c] of [[0.2, 8.6, 0, 1.9, 1], [1.8, 6.5, 0.6, 1.35, 0], [-1.6, 7.1, -0.5, 1.45, 0], [0.5, 7.4, -1.4, 1.3, 0], [-0.4, 7.6, 1.4, 1.35, 1], [0.1, 9.6, 0.1, 1.2, 2]]) pineG.ico(r, 1, { p: [x, y, z], s: [1.15, 0.62, 1.15], c: [0x2f6a3a, 0x2c6238, 0x3d7c42][c], c2: [0x5d9a48, 0x4f8c44, 0x7cb554][c] });
  const fir = new Geo(); fir.cyl(0.16, 0.26, 2, 7, { p: [0, 0.6, 0], c: 0x6b4632 }); for (let k = 0; k < 5; k++) fir.cone(2.0 - k * 0.36, 2.2, 9, { p: [0, 2 + k * 1.35, 0], r: [0, k, 0], c: 0x1f5238, c2: 0x3f8a4e });
  const birch = new Geo(); birch.tube([[0, -0.5, 0], [0.15, 2, 0], [0, 4, 0.1], [0.1, 5.4, 0]], 0.15, { c: 0xe9e4d6 }, 7, 6); for (let k = 0; k < 4; k++) birch.cyl(0.165, 0.165, 0.09, 6, { p: [0.08, 0.9 + k * 0.9, 0.02], c: 0x3a3436 }); for (const [x, y, z, r, a] of [[0, 5.9, 0, 1.6, 1], [1.1, 4.9, 0.4, 1.15, 0], [-1, 5.0, -0.5, 1.2, 0], [0.1, 4.7, 1, 1.05, 1]]) birch.ico(r, 1, { p: [x, y, z], s: [1, 0.85, 1], c: a ? 0x7fae3a : 0x6b9c34, c2: a ? 0xd2de62 : 0xb5cf52 });
  const rowan = new Geo(); rowan.tube([[0, -0.5, 0], [-0.1, 1.6, 0], [0.12, 3.2, 0.1]], 0.15, { c: 0x6a4a3a }, 6, 6); for (const [x, y, z, r] of [[0, 4, 0, 1.5], [1, 3.5, 0.3, 1.1], [-1, 3.5, -0.3, 1.1], [0.1, 3.4, 1, 1]]) rowan.ico(r, 1, { p: [x, y, z], s: [1, 0.8, 1], c: 0xb8442c, c2: 0xf08a3c });
  const tmat = toon({}); const wood = (x, z) => { const ax = Math.abs(x), az = Math.abs(z), h = vheight(x, z); if (h < 0.15 || h > 30) return false; if (FFA) return Math.min(ax, az) > 55 && Math.hypot(ax - 88, az - 88) > 45 && ax + az > 176 || Math.max(ax, az) > 193; return (ax > 60 && az > 64) || az > 178 || false; };
  const edge = (x, z) => { const ax = Math.abs(x), az = Math.abs(z); if (FFA) { const D = Math.max(ax, az), L = Math.min(ax, az); return D > 59 && D < 66.5 && L > 15 && L < 38 && vheight(x, z) > -0.3; } return (ax > 47 && ax < 54.5 && az > 9 && az < 46 && vheight(x, z) > -0.3); };
  const tf = [0.5, 0.8, 1][quality] * (FFA ? 1.4 : 1);
  inst(pineG.build(), tmat, [...spots(130 * tf, wood, 0.9, 1.5), ...spots(16, edge, 0.75, 1.1)], 1.1); inst(fir.build(), tmat, spots(150 * tf, wood, 0.9, 1.7), 1.1); inst(birch.build(), tmat, [...spots(50 * tf, (x, z) => wood(x, z) && vheight(x, z) < 12, 0.9, 1.4), ...spots(12, edge, 0.8, 1.1)], 1.1); inst(rowan.build(), tmat, [...spots(34 * tf, (x, z) => wood(x, z) && vheight(x, z) < 14, 0.9, 1.4), ...spots(8, edge, 0.9, 1.2)], 1.1);
  // a low drystane dyke marks the edge of the field
  const dyke = []; if (!FFA) for (let z = -58; z <= 58; z += 1.5) for (const s of [-1, 1]) if (Math.abs(z) > 5 && Math.abs(Math.sin(z * 0.6 + s)) > 0.25) dyke.push([s * 55.2, terrain(s * 55.2, z) + 0.12, z, 0.62, R() * 6, 0.8]); if (dyke.length) inst(rk[2], rmat, dyke, 1);

  buildIsles(scene, W);
  return W;
}

/** Free for all: how far a spot is from the middle of the nearest road. */
const offRoad = (x, z) => { const ax = Math.abs(x), az = Math.abs(z); return Math.min(ax, az, Math.abs(ax - az) * 0.7071); };
function snowAt(x, z) { if (FFA) return Math.max(...ISLES.map((I) => (I.kind ? smooth(21, 16, Math.hypot(x - I.x, z - I.z)) : 0))); return smooth(21, 16, Math.hypot(x - ISLE_X, z)); }
function grassMask(x, z) {
  let ax = Math.abs(x), az = Math.abs(z); const dg = Math.abs(ax - az) * 0.7071; if (FFA) [ax, az] = [Math.min(ax, az), Math.max(ax, az)]; const d = az - G, h = terrain(x, z); if (h < -0.35) return 0;
  if (FFA ? ax < 4.6 || (dg < 3.6 && ax < 76) || Math.hypot(x, z) < 10 : ax < 4.6 || (az < 4 && ax < 55)) return 0; if (d > -11 && d < 91 && ax < 43) { if ((d > 4 && d < 46 && ax < 27.5) || (d > 45 && d < 76 && ax < 15)) return 0; if (d > 60 || (d > 50 && ax < 27)) return 0.85; return ax > 32 && ax < 43 && d > 6 ? 0.85 : d < 0 && d > -10 && ax > 12 && ax < 27 ? 0.7 : 0; }
  if (vheight(x, z) > 14) return 0.45; return 1;
}
function cloud(r) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), L = [];
  for (let i = 0; i < 26; i++) { const x = 180 + r() * 664, k = 1 - Math.abs(x - 512) / 420; L.push([x, 400 - r() * 240 * Math.max(0.12, k), 40 + r() * 88 * Math.max(0.35, k)]); }
  for (let i = 0; i < 12; i++) L.push([130 + i * 70, 405 - r() * 20, 34 + r() * 34]);
  const pass = (col, dx, dy, s) => { g.fillStyle = col; for (const [x, y, q] of L) { g.beginPath(); g.arc(x + dx * q, y + dy * q, q * s, 0, 7); g.fill(); } };
  pass('#b9c6dc', 0, 0.05, 1); pass('#d8dfe9', 0.04, -0.06, 0.94); pass('#f7f0e4', 0.1, -0.16, 0.84); pass('#fffdf6', 0.2, -0.28, 0.62);
  g.globalCompositeOperation = 'destination-out'; const lg = g.createLinearGradient(0, 385, 0, 450); lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = lg; g.fillRect(0, 385, 1024, 130);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function buildIsles(world, W) {
  const plain = toon({}), stone = stoneMat({ block: [40, 40], moss: 0.8 });
  W.isle = ISLES.map(() => ({}));
  // causeways
  const cw = new Geo();
  if (!FFA) for (const s of [-1, 1]) { const x0 = s < 0 ? -80 : 53, x1 = s < 0 ? -53 : 80; cw.ext(x0, x1, -0.5, 0.45, -2.6, 2.6, 0xa39c8e); for (let i = 0; i < 6; i++) for (const z of [-2.35, 2.35]) cw.box(0.6, 1.1, 0.5, { p: [x0 + 2.2 + i * 4.6, 0.95, z], c: 0x8f897d }); for (let i = 0; i < 5; i++) cw.cyl(0.9, 1.2, 4, 8, { p: [x0 + 3 + i * 5.2, -2.3, 0], c: 0x7d776c, s: [1, 1, 2] }); }
  const deck = stoneMat({ block: [1.2, 0.8], moss: 0.7 }); if (!FFA) world.add(inked(cw.build(), deck, 1));
  STONES.forEach((L, n) => {
    // free for all: each isle is drawn about its own middle, then turned until its causeway meets the field
    const I = ISLES[n], i = I.kind, scene = FFA ? new THREE.Group() : world; if (FFA) { scene.position.set(I.x, 0, I.z); scene.rotation.y = I.turn; world.add(scene); const q = new Geo(), o = i ? -1 : 1, X = (u) => o * u; q.ext(Math.min(X(17.6), X(39.6)), Math.max(X(17.6), X(39.6)), -0.5, 0.47, -2.6, 2.6, 0xa39c8e); for (let k = 0; k < 5; k++) { for (const z of [-2.35, 2.35]) q.box(0.6, 1.1, 0.5, { p: [X(19.6 + k * 4.6), 0.95, z], c: 0x8f897d }); if (k < 4) q.cyl(0.9, 1.2, 4, 8, { p: [X(22 + k * 5.2), -2.3, 0], c: 0x7d776c, s: [1, 1, 2] }); } scene.add(inked(q.build(), deck, 1)); }
    const g = new Geo(), glow = new Geo(), sx = i ? 1 : -1;
    for (const s of L) {
      const h = s.y1 - 0.5, tilt = Math.sin(s.k * 3.3) * 0.07, ry = -s.a;
      g.at(FFA ? s.lx : s.x, 0.3, FFA ? s.lz : s.z, tilt, ry, tilt * 0.6); g.add(new THREE.CylinderGeometry(s.r * 0.72, s.r * 1.05, h, 6, 4), { p: [0, h / 2 - 0.2, 0], s: [0.62, 1, 1.15], c: i ? 0x8f9bb0 : 0x7f8a80, c2: i ? 0xc9d6ea : 0xa3ad98 }); if (i) g.ico(s.r * 0.9, 1, { p: [0, h - 0.2, 0], s: [0.62, 0.22, 1.1], c: 0xf4f9ff });
      glow.at(FFA ? s.lx : s.x, 0.3, FFA ? s.lz : s.z, tilt, ry, tilt * 0.6); const gc = i ? 0xb98bff : 0x5ff0ff; for (let k = 0; k < (i ? 4 : 2); k++) { const y = h * (0.3 + k * 0.17); glow.torus(0.2, 0.032, { p: [-s.r * 0.6, y, 0], r: [0, Math.PI / 2, 0], c: gc }, k % 2 ? 4.4 : 6.28, 5, 12); glow.box(0.04, 0.3, 0.05, { p: [-s.r * 0.6, y + 0.26, 0.04], r: [k, 0, 0], c: gc }); }
    }
    g.at(); glow.at(); const cx = FFA ? 0 : sx * ISLE_X;
    const glowM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35 }); W.isle[n].glow = glowM;
    if (i === 0) {
      // the Kelpie: a water-horse rearing out of its pool
      g.cyl(2.1, 2.5, 1.0, 14, { p: [cx, 0.9, 0], c: 0x76837a }); g.torus(2.1, 0.22, { p: [cx, 1.4, 0], r: [Math.PI / 2, 0, 0], c: 0x93a08f }, 6.283, 6, 18);
      const k = new Geo(), c1 = 0x1d6f86, c2 = 0x7fe9ee; k.at(cx, 1.2, 0, 0, Math.PI * 0.12, 0);
      k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.7, -0.4, 0], [-0.75, 0.9, 0], [-0.1, 2.0, 0], [0.45, 2.9, 0], [0.75, 3.4, 0]].map((p) => new THREE.Vector3(...p))), 18, 0.62, 10), { c: c1, c2 });
      k.sph(0.95, { p: [-0.75, 0.4, 0], s: [1, 1.15, 0.9], c: c1, c2: 0x3fa9b8 }); k.sph(0.5, { p: [0.95, 3.45, 0], s: [1.15, 0.95, 0.85], c: 0x4fc0cc, c2 }); k.cap(0.3, 0.75, { p: [1.6, 3.12, 0], r: [0, 0, 1.12], c: 0x4fc0cc, c2 }); k.sph(0.3, { p: [2.02, 2.9, 0], s: [1, 0.85, 1], c: 0x3aa5b5 });
      for (const z of [-0.2, 0.2]) { k.cone(0.12, 0.45, 5, { p: [0.72, 4.0, z], r: [0, 0, 0.25], c: 0x4fc0cc }); k.sph(0.09, { p: [1.22, 3.55, z * 2.1], c: 0xffffff }, 6, 5); k.tube([[-0.2, 1.1, z * 2.4], [0.8, 1.5, z * 3], [1.5, 1.0, z * 3], [1.6, 0.3, z * 3]], 0.19, { c: c1, c2 }, 10, 6); k.sph(0.22, { p: [1.6, 0.2, z * 3], c: 0x15505f }, 7, 6); }
      for (let j = 0; j < 9; j++) { const t = j / 8, x = -1.15 + t * 1.6 + Math.sin(j) * 0.05, y = 0.9 + t * 3.0; k.cone(0.2, 1.25, 5, { p: [x - 0.35, y, Math.sin(j * 2.3) * 0.2], r: [0, 0, 1.75 + Math.sin(j) * 0.2], c: 0xbffaff, c2: 0x6fe6f0 }); }
      const km = inked(k.build(), toon({ rim: 0.7, emissive: 0x0c3b46 }), 1.2); scene.add(km); W.tick.push((t) => { km.position.y = Math.sin(t * 0.9) * 0.12; });
      const pool = new THREE.Mesh(new THREE.CircleGeometry(2.0, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3fd6e6 })); pool.position.set(cx, 1.43, 0); scene.add(pool);
    } else {
      // the Cailleach: winter's hag in stone, hooded, staff in hand
      g.cyl(1.7, 2.3, 1.3, 10, { p: [cx, 0.9, 0], c: 0x8c96a8 }); const f = 0x7d889d, l = 0xb9c6dc; g.at(cx, 1.5, 0, 0, -Math.PI / 2, 0);
      g.lathe([[1.35, 0], [1.15, 0.8], [0.85, 2.0], [0.75, 2.7], [0.95, 3.1], [0.6, 3.5], [0, 3.6]], 14, { c: f, c2: l }); g.sph(0.62, { p: [0, 3.95, 0.12], s: [1, 1.15, 1.05], c: f, c2: l }); g.cone(0.55, 0.9, 10, { p: [0, 4.65, -0.2], r: [-0.5, 0, 0], c: l }); g.sph(0.42, { p: [0, 3.85, 0.38], s: [0.9, 1.1, 0.8], c: 0x2a2c3c }); g.cone(0.09, 0.4, 5, { p: [0, 3.82, 0.85], r: [1.75, 0, 0], c: l });
      for (const s of [-1, 1]) g.tube([[s * 0.75, 2.95, 0], [s * 1.25, 2.4, 0.5], [s * 1.2, 2.2, 1.05]], 0.24, { c: f, c2: l }, 8, 7); g.tube([[1.25, -0.4, 1.1], [1.22, 2.2, 1.08], [1.2, 4.4, 1.0], [0.95, 5.0, 0.95], [0.75, 4.8, 0.95]], 0.09, { c: 0x5b5468 }, 14, 6); for (let j = 0; j < 8; j++) g.cone(0.07, 0.5 + (j % 3) * 0.2, 5, { p: [Math.cos(j * 0.8) * 0.95, 2.5 - (j % 2) * 0.3, Math.sin(j * 0.8) * 0.95], r: [Math.PI, 0, 0], c: 0xe6f4ff }); g.at();
      glow.at(cx, 1.5, 0, 0, -Math.PI / 2, 0); for (const s of [-1, 1]) glow.sph(0.075, { p: [s * 0.15, 3.95, 0.72], c: 0xd8b6ff }, 6, 5); glow.ico(0.2, 0, { p: [0.78, 4.55, 0.95], c: 0xc79bff }); glow.at();
      // frost crystals and a dead thorn
      for (let j = 0; j < 22; j++) { const a = j * 2.4, r = 5 + (j * 7 % 13), s = 0.25 + (j % 4) * 0.16; g.cone(s * 0.45, s * 3, 5, { p: [cx + Math.cos(a) * r, 0.7 + s, Math.sin(a) * r], r: [Math.sin(j) * 0.4, 0, Math.cos(j) * 0.4], c: 0x9fd0f5, c2: 0xf2fbff }); }
      for (const [tx, tz] of [[10, -11], [-11, 9]]) { g.at(cx + tx, 0.4, tz); g.tube([[0, 0, 0], [0.2, 1.6, 0], [-0.3, 3, 0.2], [0.4, 4.4, 0]], 0.2, { c: 0x4a4250 }, 8, 6); for (let j = 0; j < 6; j++) { const a = j * 1.3; g.tube([[0, 1.8 + j * 0.4, 0], [Math.cos(a) * 0.9, 2.6 + j * 0.4, Math.sin(a) * 0.9], [Math.cos(a + 0.4) * 1.6, 2.9 + j * 0.45, Math.sin(a + 0.4) * 1.6]], 0.07, { c: 0x4a4250 }, 5, 4); } g.at(); }
    }
    scene.add(inked(g.build(), i ? plain : stone, 1.2)); scene.add(new THREE.Mesh(glow.build(), glowM));
    // pillar of light while the event runs
    const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: uTime, uA: { value: 0 }, uC: { value: new THREE.Color(i ? 0xa56bff : 0x39dcf2) } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 vU;uniform float uT,uA;uniform vec3 uC;${NOISE}void main(){float n=vn(vec2(vU.x*14.,vU.y*9.-uT*1.4));float a=(1.-vU.y)*(.25+.5*step(.5,n));gl_FragColor=vec4(uC,a*uA*.5);}` });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 3.4, 90, 20, 1, true), bm); beam.position.set(cx, 45, 0); beam.visible = false; scene.add(beam); W.isle[n].beam = beam; W.isle[n].a = 0; W.isle[n].on = false;
    W.tick.push((t, dt) => { const I = W.isle[n]; I.a += ((I.on ? 1 : 0) - I.a) * Math.min(1, dt * 1.5); bm.uniforms.uA.value = I.a; beam.visible = I.a > 0.02; glowM.opacity = 0.35 + I.a * 0.65 * (0.75 + 0.25 * Math.sin(t * 3)); });
  });
}
