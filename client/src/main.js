import * as THREE from 'three';
import { Tutorial } from './tutorial.js';
import { golemReady, GAIT, BALL_R } from './golem.js';
import { buildWorld, vheight } from './world.js';
import { buildCastles } from './castle.js';
import { Crowd, Hero, merchant, itemGeo, humanParts, siegeGeo } from './chars.js';
import { uTime, TEAM, pal, toon, outlineMat, inked, Geo } from './toon.js';
import { FX } from './fx.js';
import { Net, readUnit } from './net.js';
import { clock, UI, load, save } from './ui.js';
import { initAudio, play, setVolume, setEar } from './audio.js';
import { stepPlayer, newBody, solidAt, K } from '../../shared/physics.js';
import { points, terrain, TEAM_SIGN, SWORDS, swordBox, ISLES, ISLE_X, ISLE_R, G as CG, FFA, useMap, toWorld, turn, depthOf, acrossOf, faceOut } from '../../shared/map.js';
import { WEAPONS, SHIELDS, RANGED, PICKS, UNITS, GENS, GENS_FFA, nextSpawn, FORGE, SWORD, PLAYER_HP } from '../../shared/items.js';

const DT = 1 / 30, $ = (id) => document.getElementById(id), lerp = (a, b, t) => a + (b - a) * t, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** The player's own hotbar order: which item (1 blade ... 7 haggis) sits on each key. Falls back to the standard order if what was saved is not all seven. */
function hotbar(v) { const a = String(v || '').split(',').map(Number); return a.length === 7 && [1, 2, 3, 4, 5, 6, 7].every((n) => a.includes(n)) ? a : [1, 2, 3, 4, 5, 6, 7]; }
const opt = { sens: +(load('sens') || 1), vol: +(load('vol') ?? 0.5), q: +(load('q') ?? 1), inv: load('inv') === 'true', hb: hotbar(load('hb')) };
setVolume(opt.vol);

// ---------------------------------------------------------------- renderer and world
const canvas = $('gl'), renderer = new THREE.WebGLRenderer({ canvas, antialias: opt.q > 0, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = opt.q > 0; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(68, 1, 0.12, 1400), ov = $('ov'), ox = ov.getContext('2d');
let VW = 1, VH = 1, resScale = [0.75, 1, 1.5][opt.q];
function resize() { VW = innerWidth; VH = innerHeight; const pr = Math.min(devicePixelRatio || 1, resScale); renderer.setPixelRatio(pr); renderer.setSize(VW, VH, false); cam.aspect = VW / VH; cam.updateProjectionMatrix(); const d = Math.min(devicePixelRatio || 1, 2); ov.width = VW * d; ov.height = VH * d; ox.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', () => (needSize = true)); resize();

const app = { opt, S: null, act, setOpt(k, v) { opt[k] = v; save(k, v); if (k === 'vol') setVolume(v); if (k === 'q') { resScale = [0.75, 1, 1.5][v]; needSize = true; ui.toast('Grass and shadows change after a page reload.'); } } };
let W, C, crowd, fx, merchants, piles, ui, net, icons;
/** The two glens. Each is built the first time it is needed (the free-for-all one when somebody opens such a lobby) and kept; only one is shown. */
const glens = {};
function enter(id) {
  useMap(id); let g = glens[id];
  if (!g) { const root = new THREE.Group(); scene.add(root); W = buildWorld(root, opt.q); scene.fog = root.fog; C = buildCastles(root, W, opt.q); g = glens[id] = { root, W, C, crowd: new Crowd(root, points.map((_, t) => pal(t))), merchants: points.map((p, t) => merchant(root, pal(t), p.merchant.x, p.merchant.z, faceOut(t))), piles: forgePiles(root) }; }
  ({ W, C, crowd, merchants, piles } = g); for (const k in glens) glens[k].root.visible = k === id; mapBg = null;
}
/** A clan's colour on screen. */
const css = (t) => TEAM[pal(t)].css, soft = (t) => (FFA ? (t >= 0 ? css(t) : '#fff') : t ? '#8cc4ff' : '#ff958b');
/** everything we know about the match */
const S = (app.S = fresh());
function fresh() { return { on: false, you: 0, myTeam: 0, size: 1, time: 0, players: new Map(), info: new Map(), units: new Map(), dying: [], props: new Map(), picks: new Map(), g: null, max: null, f: points.map(() => [0, 0, 0, 0]), surge: ISLES.map(() => 0), out: 0, watch: 0, sword: { st: 0, x: 0, z: 0, t: -99 }, pulls: new Map(), inv: { fe: 0, au: 0, pe: 0, ru: 0, wep: 0, sh: 0, arm: 0, rng: 0, pick: 0, con: { arrows: 0, bolts: 0, bomb: 0, wall: 0, ladder: 0, haggis: 0 } }, team: { up: {} }, slot: 1, cd: 0, cdMax: 1, hurt: 0, prompt: '', off: null, pend: [], q: 0, body: newBody(0, 0, 0), prev: [0, 0, 0], err: [0, 0, 0], yaw: 0, pitch: 0, acc: 0, over: null, nums: [], killer: '', alarm: [0, 0, 0, 0] }; }

// ---------------------------------------------------------------- boot
setTimeout(async () => {
  await new Promise((r) => requestAnimationFrame(r)); await golemReady;
  enter('duel'); fx = new FX(scene); buildStone();
  ui = new UI(app); ui.icons = makeIcons();
  net = app.net = new Net({ open() { ui.err(''); if (!S.on) ui.home([]); }, closed() { if (ui.view === 'home') ui.err('Cannot reach the server. Trying again.'); else ui.toast('Connection lost. Reconnecting.'); }, msg, units: unitMsg });
  ui.home([]); net.connect(load('name') || ''); document.body.dataset.ready = '1'; requestAnimationFrame(frame);
}, 30);
setInterval(() => { if (net && !S.on && ui.view === 'home') net.send({ t: 'list' }); }, 4000);

function makeIcons() {
  const o = {}, rt = 128, sc = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, 1, 0.1, 100), sun = new THREE.DirectionalLight(0xfff2d8, 3); sun.position.set(-2, 3, 4); sc.add(sun, new THREE.HemisphereLight(0xcfe4ff, 0x8f8a78, 1.8)); const mat = toon({ rim: 0.4 });
  const t = new THREE.WebGLRenderTarget(rt, rt, { samples: 4 }); t.texture.colorSpace = THREE.SRGBColorSpace; const px = new Uint8Array(rt * rt * 4), cv = document.createElement('canvas'); cv.width = cv.height = rt; const g = cv.getContext('2d'), im = g.createImageData(rt, rt);
  const shot = (k, geos, rx, ry, rz, zoom = 1) => { const G = new THREE.Group(); for (const q of geos) { const m = new THREE.Mesh(q, mat), l = new THREE.Mesh(q, outlineMat(1.6)); G.add(m, l); } G.rotation.set(rx, ry, rz, 'YXZ'); sc.add(G); G.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(G), s = b.getBoundingSphere(new THREE.Sphere()); c.position.set(s.center.x, s.center.y, s.center.z + s.radius * 4.05 / zoom); c.lookAt(s.center); renderer.setRenderTarget(t); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, c); renderer.readRenderTargetPixels(t, 0, 0, rt, rt, px); renderer.setRenderTarget(null); for (let y = 0; y < rt; y++) im.data.set(px.subarray((rt - 1 - y) * rt * 4, (rt - y) * rt * 4), y * rt * 4); g.putImageData(im, 0, 0); o[k] = cv.toDataURL(); sc.remove(G); };
  const bl = [0.9, 0.55, 0.75, 1.25]; for (const w of WEAPONS) shot(w.id, [itemGeo(w.id)], 1.15, 0.5, -0.75, 1.2); for (const s of SHIELDS) shot(s.id, [itemGeo(s.id)], 0.1, Math.PI - 0.5, 0, 1.15); for (const r of RANGED) if (r) shot(r.id, [itemGeo(r.id)], 0.35, r.id === 'ballista' ? 0.9 : 1.3, 0.3, 1.15); for (const p of PICKS) if (p) shot(p.id, [itemGeo(p.id)], 0.2, 1.35, 0.8, 1.15);
  ['armor0', 'armor1', 'armor2', 'armor3', 'armor4'].forEach((k, i) => shot(k, [humanParts({ team: 1, tier: i, hair: 0, skin: 0 })[0]], 0, Math.PI - 0.35, 0, 1.2));
  shot('arrows', [itemGeo('arrow')], 0.5, 0.7, 0.5, 1.2); shot('bolts', [itemGeo('bolt')], 0.5, 0.7, 0.5, 1.2); shot('bomb', [itemGeo('bomb')], 0.2, 0.4, 0, 1.15); shot('wall', [itemGeo('wallh')], 0.1, 2.6, 0, 1.15); shot('ladder', [itemGeo('ladderh')], 1.1, 0.4, -0.4, 1.2); shot('haggis', [itemGeo('haggis')], 0.4, 0.5, 0, 1.15);
  shot('armor', [humanParts({ team: 1, tier: 3, hair: 0, skin: 0 })[1]], 0, Math.PI - 0.4, 0, 1.15); shot('damage', [itemGeo('sword1')], 1.15, 0.5, -0.75, 1.2); shot('pillar', [itemGeo('longbow')], 0.2, 1.3, 0.3, 1.15); shot('mdmg', [itemGeo('spear')], 1.1, 0.5, -0.75, 1.2); shot('mhp', [itemGeo('mshield1')], 0.1, Math.PI - 0.5, 0, 1.15); shot('mwave', [humanParts({ team: 1, tier: 2, hair: 2, skin: 0, helm: 2, kind: 'm' })[1]], 0, Math.PI - 0.4, 0, 1.15);
  const fire = new Geo(); for (let i = 0; i < 4; i++) fire.cyl(0.07, 0.07, 0.9, 7, { p: [0, 0.07, 0], r: [1.57, i * 0.8, 0], c: 0x6a4630 }); for (const [x, y, s, c1] of [[0, 0.45, 0.32, 0xff7a24], [-0.2, 0.32, 0.2, 0xff7a24], [0.2, 0.32, 0.22, 0xff7a24], [0, 0.35, 0.2, 0xffd04a]]) fire.ico(s, 2, { p: [x, y, c1 === 0xffd04a ? 0.2 : 0], s: [0.8, 1.5, 0.8], c: c1, c2: 0xffe680 }); shot('hearth', [fire.build()], 0.25, 0.3, 0, 1.1);
  const anv = new Geo(); anv.box(0.9, 0.28, 0.4, { p: [0, 0.55, 0], c: 0x6a7080 }).cone(0.2, 0.5, 7, { p: [0.65, 0.57, 0], r: [0, 0, -1.57], c: 0x6a7080 }).box(0.36, 0.3, 0.3, { p: [0, 0.28, 0], c: 0x555a68 }).box(0.7, 0.16, 0.44, { p: [0, 0.08, 0], c: 0x555a68 }).box(0.3, 0.1, 0.14, { p: [-0.1, 0.75, 0], c: 0xffb03a }); shot('forge', [anv.build()], 0.3, 0.5, 0, 1.1);
  for (const k of ['giant', 'troll', 'hound', 'ram', 'catapult', 'golem', 'irongiant']) { const q = siegeGeo(k); shot(k, q, 0.1, Math.PI - (k === 'ram' || k === 'catapult' ? 0.8 : 0.5), 0, k === 'golem' ? 1.5 : 1.12); }
  t.dispose(); return o;
}

// ---------------------------------------------------------------- menu actions
const tut = new Tutorial({ get S() { return S; }, get ui() { return ui; }, play: (k) => play(k) });
function act(a, v) {
  initAudio(); play('coin', null, 0.5); const nm = $('nm'); if (nm) net.send({ t: 'name', name: nm.value });
  switch (a) {
    case 'mode': ui.mode = v === 'ffa' ? v : +v; save('mode', v); ui.home(); break;
    case 'quick': net.send({ t: 'quick', size: +ui.mode || 1, ffa: ui.mode === 'ffa' }); break; case 'create': net.send({ t: 'create', size: +ui.mode || 1, ffa: ui.mode === 'ffa', pub: false }); break;
    case 'join': { const c = $('code').value.trim(); if (c.length !== 4) ui.err('Match codes have four letters.'); else net.send({ t: 'join', code: c }); break; } case 'joinroom': net.send({ t: 'join', code: v }); break;
    case 'team': net.send({ t: 'team', team: +v }); break; case 'addbot': net.send({ t: 'bot', team: +v }); break; case 'rmbot': net.send({ t: 'bot', rm: +v }); break; case 'fill': net.send({ t: 'bot', fill: 1 }); break; case 'start': net.send({ t: 'start' }); break;
    case 'leave': case 'quit': net.send({ t: 'leave' }); ui.close(); endMatch(); break; case 'lobby': net.send({ t: 'lobby' }); ui.close(); break;
    case 'copy': navigator.clipboard?.writeText(document.querySelector('.code').textContent).catch(() => {}); break;
    case 'help': ui.help(); break; case 'settings': ui.settings(false); break; case 'close': ui.close(); if (S.on && !S.over) lock(); break;
  }
}

// ---------------------------------------------------------------- messages
function msg(o) {
  switch (o.t) {
    case 'rooms': if (!S.on && ui.view !== 'lobby') ui.home(o.l, o.online); break;
    case 'err': ui.err(o.m); break;
    case 'room': if (o.state === 'lobby') { endMatch(); ui.close(); ui.lobby(o); const id = o.ffa ? 'ffa' : 'duel'; if (glens[id]) enter(id); else setTimeout(() => { if (!S.on && ui.view === 'lobby') enter(id); }, 120); } break; // let the lobby show first: raising four castles takes a moment
    case 'left': endMatch(); enter('duel'); ui.home([]); break;
    case 'full': startMatch(o); break;
    case 'info': for (const p of o.p) S.info.set(p.id, p); break;
    case 'inv': { const was = S.inv; S.inv = o; if (o.rng && o.rng !== was.rng && S.on) S.slot = S.slot === 1 ? 1 : S.slot; if (!hasSlot(S.slot)) S.slot = 1; if (ui.open === 'shop') ui.shop(); if (ui.open === 'chest') ui.chest(); break; }
    case 'team': S.team = o; if (ui.open === 'shop') ui.shop(); if (ui.open === 'chest') ui.chest(); break;
    case 's': snap(o); break; case 'ev': for (const e of o.l) event(e); break; case 'chat': ui.chat(o); break;
  }
}
function startMatch(o) {
  endMatch(); enter(o.ffa ? 'ffa' : 'duel'); Object.assign(S, fresh()); if (FFA) S.winter = 0; $('hud').classList.remove('spec'); S.on = true; S.you = o.you; S.size = o.size; S.max = o.max; S.g = o.max.map((m) => m.slice()); S.surge = o.surge; S.sword = { st: o.sword[0], x: o.sword[1], z: o.sword[2] || 0, t: -99 }; C.forEach((c, i) => (c.chest.want = o.lid[i])); S.time = o.time;
  for (const p of o.props) addProp(p); for (const p of o.pickups) addPick(p); for (const c of C) { for (const g of c.gates) { g.mesh.visible = true; g.open = g.want = 0; g.hit = -9; } c.throne.visible = true; for (const k of c.cannons) { k.dead = false; k.recoil = k.pitch = 0; k.aimed = -99; k.root.rotation.z = 0; k.piv.rotation.x = 0.12; k.mat.color.set(0xffffff); } } W.uWinter.value = 0; W.sky.material.uniforms.uW.value = 0;
  S.surge.forEach((u, i) => (W.isle[i].on = !!u)); ui.game(S); tut.begin(); initAudio(); play('pipes'); lock();
}
function endMatch() { if (!S.on) return; S.on = false; tut.stop(); for (const p of S.players.values()) p.hero.dispose(scene); for (const p of S.props.values()) scene.remove(p.m); for (const p of S.picks.values()) scene.remove(p.m); S.players.clear(); S.units.clear(); S.props.clear(); S.picks.clear(); S.dying = []; fx.clear(); W.isle.forEach((i) => (i.on = false)); if (document.pointerLockElement) document.exitPointerLock(); ox.clearRect(0, 0, VW, VH); $('vig').style.opacity = 0; $('hud').hidden = true; }

const now = () => performance.now() / 1000;
function sync(tick) { const o = tick - now() * 30; if (S.off === null || Math.abs(o - S.off) > 15) S.off = o; else S.off += (o - S.off) * (o > S.off ? 0.2 : 0.04); }
const viewTick = () => now() * 30 + S.off - 4;
function unitMsg(d) {
  if (!S.on) return; const tick = d.getUint32(1, true), n = d.getUint8(5); sync(tick); let o = 6; const seen = new Set();
  for (let i = 0; i < n; i++, o += 14) {
    const { id, type, team, x, y, z, yaw, hp, max, roll, st } = readUnit(d, o);
    if (FFA && type === 4 && team !== S.myTeam && !S.out) continue; // a rival's hound: nothing to see here
    seen.add(id); let u = S.units.get(id);
    if (!u) {
      u = { id, type, team, h: [], x, y, z, yaw, spd: 0, ph: id * 1.7, at: 1, st: 0, born: 0, hurt: 0 }; S.units.set(id, u); if (big3(u.type)) fx.puff(x, y + 1, z, u.type === 8 ? 34 : 16, u.type === 3 ? 0x8fa86a : 0xd8cbb0, u.type === 8 ? 2.2 : 1.1, u.type === 8 ? 8 : 4); }
    u.h.push({ k: tick, x, y, z, yaw }); if (u.h.length > 8) u.h.shift();
    if (hp < u.hp) u.hurt = 2.5;
    if (hp !== u.hp || max !== u.max) u.hpText = big3(type) ? `${hp} / ${max}` : String(hp);
    u.hp = hp; u.max = max; u.roll = roll; if (u.roll && !u.was) play('wood', [x, y, z], 0.9); u.was = u.roll; if (st && !u.st) u.at = 0; u.st = st;
  }
  for (const [id, u] of S.units) if (!seen.has(id)) { if (!u.gone) S.units.delete(id); }
}
function snap(o) {
  if (!S.on) return; S.time = o.T; for (let t = 0; t < C.length; t++) for (const i of [0, 1]) if (o.g[t][i] < S.g[t][i]) C[t].gates[i].hit = now(); S.g = o.g; S.f = o.f; S.tick = o.k; const seen = new Set();
  for (const a of o.p) {
    const id = a[0]; seen.add(id); let p = S.players.get(id); const inf = S.info.get(id); if (!inf) continue;
    if (!p) { p = { id, h: [], hero: new Hero(scene, pal(inf.team), id), x: a[1], y: a[2], z: a[3], yaw: a[4], spd: 0, ph: id, animN: a[10], at: 1, die: 0 }; S.players.set(id, p); }
    const f = a[7]; p.team = inf.team; p.name = inf.name; p.h.push({ k: o.k, x: a[1], y: a[2], z: a[3], yaw: a[4], pitch: a[5] }); if (p.h.length > 8) p.h.shift(); p.hp = a[6]; p.alive = f & 1; p.inv = f & 2; p.block = f & 4; p.ground = f & 8; p.leap = f & 16; p.sprint = f & 32; p.climb = f & 64; p.stun = f & 128; p.slot = a[8]; p.resp = a[11];
    if (a[10] !== p.animN) { p.animN = a[10]; if (a[9] && id !== S.you) startAnim(p, a[9]); else if (a[9] && id === S.you && a[9] >= 6) startAnim(p, a[9]); }
    if (id === S.you) { S.myTeam = inf.team; if (!S.gotYaw) { S.gotYaw = 1; S.yaw = faceOut(inf.team); } }
  }
  for (const [id, p] of S.players) if (!seen.has(id)) { p.hero.dispose(scene); S.players.delete(id); }
  // reconcile our own body with the server, then replay what it has not seen yet
  const m = o.me, b = S.body, ox0 = b.x, oy0 = b.y, oz0 = b.z; [b.x, b.y, b.z, b.vx, b.vy, b.vz, b.onGround, b.stam, b.tired, b.leapCd, b.leaping, b.stun] = m.b; b.onGround = !!b.onGround; S.pend = S.pend.filter((i) => i.q > m.q); const me = S.players.get(S.you); if (me && me.alive) for (const i of S.pend) { S.slotTmp = i.s; stepPlayer(b, i, DT, ctx(i.s)); } else S.pend.length = 0;
  const dx = ox0 - b.x, dy = oy0 - b.y, dz = oz0 - b.z; if (Math.hypot(dx, dy, dz) < 3) { S.err[0] += dx; S.err[1] += dy; S.err[2] += dz; S.prev[0] -= dx; S.prev[1] -= dy; S.prev[2] -= dz; } else { S.err = [0, 0, 0]; S.prev = [b.x, b.y, b.z]; }
}
const animLen = (p, a) => { const i = S.info.get(p.id) || {}; const w = WEAPONS[i.wep || 0]; return a <= 3 ? w.cd * 1.15 : a === 4 ? w.cd * 1.9 : a === 5 ? 0.72 : a === 6 ? 0.45 : a === 7 ? 0.5 : 0.8; };
function startAnim(p, a) { p.anim = a; p.at = 0; p.al = animLen(p, a); p.arc = a <= 5; if (a === 6) play('bow', [p.x, p.y, p.z]); }
function ctx(slot) { const me = S.myTeam, b = []; for (let en = 0; en < points.length; en++) if (en !== me) for (const g of [0, 1]) if (S.g[en][g] > 0) b.push(points[en].gates[g]); for (const p of S.props.values()) if (p.o.type === 'wall') b.push(p.o.box); if (S.sword.st === 2) b.push(swordBox(S.sword.x, S.sword.z)); const ex = S.inv.wep === 4 && slot === 1; return { boxes: b, ladders: S.ladders || [], canBlock: S.inv.wep !== 4 && slot === 1, leap: ex, speed: ex ? 1.18 : 1 }; }

function nm(id) { const i = S.info.get(id); return i ? `<span style="color:${soft(i.team)}">${i.name}</span>` : 'Someone'; }
function event(e) {
  if (!S.on) return; const pl = e.id && S.players.get(e.id), mine = e.id === S.you, pos = pl && [pl.x, pl.y + 1, pl.z];
  switch (e.e) {
    case 'spawn': if (pl) { pl.die = 0; pl.h.length = 0; } if (mine) { S.yaw = e.yaw; S.pitch = 0; S.pend.length = 0; S.killer = ''; } if (pos) fx.ring(pl.x, pl.y, pl.z, 2, 0xfff0a0); break;
    case 'swing': if (pl && e.hit) play(e.s ? 'wood' : 'hit', pos); break;
    case 'hit': { if (e.n > 0) { S.nums.push({ x: e.x, y: e.y + 0.2, z: e.z, n: e.n, t: 0, k: e.k, dx: (Math.random() - 0.5) * 30, kill: e.kill }); if (S.nums.length > 30) S.nums.shift(); ui.bumpHit(); const st = e.k === 'gate' || e.k === 'throne' || e.k === 'cannon' || e.k === 'prop'; if (st) { fx.puff(e.x, S.body.y + 1.2, e.z, 4, e.k === 'cannon' ? 0xb0aab0 : 0xb08a5a, 0.14, 2.5); play(e.k === 'cannon' ? 'clash' : 'wood', null, 0.7); } else { fx.spark(e.x, e.y - 0.9, e.z, 7, 0xfff0b0, 0.2, 5); S.shake = Math.max(S.shake || 0, 0.12); } } else S.nums.push({ x: e.x, y: e.y, z: e.z, n: 'Immune', t: 0, k: 'im', dx: 0 }); break; }
    case 'hurt': if (pl) { pl.flash = 1; fx.spark(pl.x, pl.y + 1.2, pl.z, 4, 0xffffff, 0.16, 4); if (mine) { const tap = e.n < 5; S.hurt = Math.max(S.hurt, tap ? 0.16 : Math.min(0.9, 0.35 + e.n / 80)); if (!tap) S.shake = 0.3; play('hit', null, tap ? 0.3 : 0.8); } } break;
    case 'block': if (pl) { const f = [pl.x - Math.sin(pl.yaw) * 0.6, pl.y + 1.2, pl.z - Math.cos(pl.yaw) * 0.6]; fx.spark(...f, e.parry ? 16 : 6, e.parry ? 0x9fe4ff : 0xffd04a, e.parry ? 0.35 : 0.18, 7); play(e.parry ? 'parry' : 'clash', f); if (e.parry && mine) ui.toast('Parried'); } break;
    case 'die': { const u = S.units.get(e.id & 0xffff); if (u) { S.units.delete(u.id); u.die = 0.001; S.dying.push(u); if (big3(u.type)) { fx.puff(u.x, u.y + 1.5, u.z, 20, 0xd8cbb0, 1.2, 5); play('slam', [u.x, u.y, u.z]); } } break; }
    case 'pdie': if (pl) { pl.die = 0.001; fx.puff(pl.x, pl.y + 1, pl.z, 10, 0xfff3d8, 0.4, 3); play('die', pos); if (mine) S.killer = e.by; ui.feed(`<span style="color:${soft(e.kt)}">${e.by.replace(/[<>&]/g, '')}</span> felled ${nm(e.id)}`, e.kt); } break;
    case 'pr': if (e.o !== S.you) play('bow', e.p); else if (e.k !== 'bomb') play('bow'); fx.shoot(e); break; case 'pr-': fx.endShot(e.id, e.p, !e.h); fx.puff(...e.p, 2, 0xe8dcc0, 0.1, 1); play(e.h ? 'hit' : 'stone', e.p, 0.5); break;
    case 'boom': fx.endShot(e.id); fx.boom(...e.p); play('boom', e.p); shakeAt(e.p, 0.9); break;
    case 'lob': fx.lob(e, e.v && (e.v[0] ? S.players : S.units).get(e.v[1])); if (e.k === 'ball') { const c = C[e.c[0]].cannons[e.c[1]]; c.pitch = Math.max(-0.8, Math.atan2(e.b[1] - e.a[1], Math.hypot(e.b[0] - e.a[0], e.b[2] - e.a[2])) + 0.1); c.aimed = now(); c.want = e.c[2]; c.yaw = e.c[2]; c.recoil = 1; fx.puff(...e.a, 7, 0xe4dfe4, 0.4, 2.5); fx.add(...e.a, { c: 0xffd36a, k: 1, r: 1.2, r1: 0.2, T: 0.14, sp: 0, vy: 0 }); play('cannon', e.a); } else if (e.k === 'boulder') play('leap', e.a, 0.8); break;
    case 'slam': { const p = [e.x, e.y, e.z]; fx.ring(e.x, e.y, e.z, e.r, e.k === 'ex' ? 0x8fe6ff : 0xffe0a0); if (e.k === 'ex') { fx.spark(e.x, e.y + 0.3, e.z, 20, 0x9fe4ff, 0.4, 10); play('boom', p, 0.7); } else { fx.puff(e.x, e.y + 0.3, e.z, 16, 0xc8b48a, 0.6, 6); play(e.k === 'ram' ? 'wood' : 'slam', p, 1.2); } if (e.k === 'golem') { fx.boom(e.x, e.y + 0.4, e.z, 1.5); fx.puff(e.x, e.y + 0.3, e.z, 26, 0x9a98a4, 1.3, 11); fx.spark(e.x, e.y + 0.5, e.z, 18, 0xb445ff, 0.4, 11); fx.ring(e.x, e.y, e.z, e.r * 0.6, 0xb445ff); play('boom', p, 1.1); } shakeAt(p, e.k === 'golem' ? 1.5 : 0.8); if (e.k === 'giant' || e.k === 'ram') shakeGates(e.x, e.z); break; }
    case 'got': if (mine) { if (e.c === 'pe' || e.c === 'ru') play('orb'); else play('coin', null, 0.6); S.gotN = S.gotN || []; S.gotN.push({ c: e.c, n: e.n, t: 0 }); if (S.gotN.length > 6) S.gotN.shift(); } break;
    case 'lid': C[e.team].chest.want = e.on; play('lid', C[e.team].chest.pos, e.on ? 1 : 0.7); break; case 'chestend': if (ui.open === 'chest') { ui.close(); if (S.players.get(S.you)?.alive) lock(); } break;
    case 'toast': ui.toast(e.m); if (e.bad) play('no'); break; case 'bought': if (mine) play('buy'); break;
    case 'heal': if (pl) { for (let i = 0; i < 8; i++) fx.add(pl.x + (Math.random() - 0.5), pl.y + Math.random() * 1.6, pl.z + (Math.random() - 0.5), { c: 0x9fe86a, k: 1, r: 0.16, vy: 1.6, sp: 0.4, T: 0.8 }); play('heal', pos); } break;
    case 'prop+': addProp(e.o); play('wood', [e.o.x, e.o.y, e.o.z]); break; case 'prop-': { const p = S.props.get(e.id); if (p) { scene.remove(p.m); fx.puff(p.o.x, p.o.y + 1, p.o.z, 9, 0xa87a4a, 0.3, 3); play('wood', [p.o.x, p.o.y, p.o.z]); S.props.delete(e.id); props(); } break; }
    case 'pk+': addPick(e); fx.spark(e.x, e.y, e.z, 10, e.c === 'bag' ? 0xffd86a : e.c === 'pe' ? 0x7fefff : 0xd0a8ff, 0.3, 4); break; case 'pk-': { const p = S.picks.get(e.id); if (p) { scene.remove(p.m); S.picks.delete(e.id); if (e.by) fx.spark(p.x, p.y, p.z, 8, 0xffffff, 0.25, 4); } break; }
    case 'alert': if (e.k === 'cannon') { S.alarm[e.c] = now() + 5; ui.alert(e.m, 'warn', '', 5000); play('horn', null, 0.9); } else { ui.alert(e.m, 'warn'); play('horn', null, 0.5); } break; case 'feed': ui.feed(e.m, e.team); break; case 'teamup': if (e.team === S.myTeam) { ui.feed(e.m.replace(/[<>&]/g, ''), e.team); play('buy'); } break;
    case 'surge': { const q = GENS[ISLES[e.i].kind], twin = ISLES.some((I, i) => i !== e.i && I.kind === ISLES[e.i].kind && S.surge[i]); // in a free for all both isles of a kind surge at once: one banner for the pair
      W.isle[e.i].on = !!e.on; S.surge[e.i] = e.on; if (e.on && !twin) { ui.alert(`A surge in the ${q.word} generator is happening!`, 'good', `${q.word === 'rune' ? 'Runes' : 'Pearls'} are pouring out on ${FFA ? `both ${q.word} isles. See your map` : `the ${q.isle} isle`}`, 5500); play('horn'); } break; }
    case 'summon': { const foe = e.team !== S.myTeam;
      if (FFA) { // only the two it concerns get the banner
        if (e.dest === S.myTeam) { ui.alert(`${plain(e.team)} has sent a ${e.name} against you!`, e.monster ? 'monster' : 'warn', e.monster ? 'It walks straight for your gate' : '', 6000, e.team); play(e.monster ? 'monster' : 'horn'); S.shake = 0.5; } else if (!foe) { ui.alert(`Your ${e.name} ${e.type === 4 ? 'hunts' : 'marches on'} ${plain(e.dest)}`, 'good', e.type === 4 ? 'No rival player can see it, hurt it or is told about it' : '', 4200, e.dest); play('horn', null, 0.6); }
        ui.feed(`${clan(e.team)} sent a ${e.name} to ${clan(e.dest)}`, e.team); break;
      } if (e.monster) { ui.alert(e.m, foe ? 'monster' : 'good', foe ? ['', '', 'It walks straight for your gate', 'It will crush your warriors, then your gate', 'It hunts warriors and players', '', '', '', 'Slow as stone. Keep clear of its fists'][e.type] : '', foe ? 6000 : 4200); play('monster', null, foe ? 1 : 0.6); if (foe) S.shake = 0.6; } else { ui.alert(e.m, foe ? 'warn' : 'good'); play('horn', null, 0.6); } ui.feed(e.m, e.team); break; }
    case 'sword': S.sword = { st: e.st, x: e.x, z: e.z || 0, t: now() };
      if (e.st === 1) { ui.alert('Excalibur rises in 30 seconds!', 'good', FFA ? 'Watch the roads to the isles. Four spots are marked on your map' : 'Watch the cross road. Two spots are marked on your map', 7000); play('horn'); }
      if (e.st === 2) { ui.alert('Excalibur has risen!', 'good', `Hold E at the stone for ${SWORD.pull} seconds without being hurt`, 7000); play('pipes'); play('slam', [e.x, 0, e.z || 0], 1.3); S.shake = Math.max(S.shake || 0, 0.5); } break;
    case 'pull': if (e.on) { S.pulls.set(e.id, now()); if (e.say) ui.feed(`${nm(e.id)} is pulling Excalibur!`, S.info.get(e.id)?.team ?? 0); if (mine) play('lid', null, 0.7); } else S.pulls.delete(e.id); break;
    case 'excalibur': ui.alert(e.m, e.team === S.myTeam ? 'good' : 'monster', e.team === S.myTeam ? '' : FFA ? 'Keep your distance' : 'Stay together'); play('parry'); play('horn'); break;
    case 'winter': ui.alert("The Cailleach's winter sets in", 'good', '', 6000); ui.toast('Gates and thrones grow more brittle every minute.'); S.winter = 1; play('horn'); break;
    case 'deep': ui.alert('Deep winter', 'good', 'The frost is splitting every gate in the glen. Front gates go first', 7000); play('horn'); break;
    case 'down': down(e); break; case 'wave': if (e.n === 1) play('horn'); break;
    case 'out': if (pl) pl.resp = -1; if (mine) { S.out = e.place; S.gotN = []; S.nums = []; mb = 0; tut.stop(); $('hud').classList.add('spec'); if (ui.open && ui.open !== 'settings' && ui.open !== 'help') ui.close(); nextWatch(); } break;
    case 'over': S.over = { w: e.winner, t: now(), lost: FFA ? e.placed[1] : 1 - e.winner, placed: e.placed }; play('pipes'); $('hud').classList.remove('spec'); $('dead').hidden = true; if (document.pointerLockElement) document.exitPointerLock(); setTimeout(() => { if (S.on && S.over) ui.end(S, e.winner); }, 3800); break;
  }
}
function shakeGates(x, z) { for (const c of C) for (const g of c.gates) if (FFA ? Math.hypot(g.x - x, g.z - z) < 7 : Math.abs(g.z - z) < 3) g.shake = 1; }
function shakeAt(p, k) { const d = Math.hypot(p[0] - S.body.x, p[2] - S.body.z); S.shake = Math.max(S.shake || 0, k * Math.max(0, 1 - d / 26)); }
const clean = (t) => String(t).replace(/[<>&]/g, '');
/** Free for all: the name of whoever holds castle t, plain or in its colour. */
function plain(t) { for (const i of S.info.values()) if (i.team === t) return i.name; return TEAM[pal(t)].name; }
const clan = (t) => `<span style="color:${css(t)}">${clean(plain(t))}</span>`;
/** Out of the war: look over the shoulder of whoever is still in it. */
function nextWatch() { const L = [...S.players.values()].filter((p) => p.id !== S.you && !(S.info.get(p.id)?.out) && p.resp !== -1); if (!L.length) return; const i = L.findIndex((p) => p.id === S.watch); S.watch = L[(i + 1) % L.length].id; }
function down(e) {
  if (FFA && e.k === 'throne' && e.team === S.myTeam) e.m = 'Your throne is destroyed! You are out of the war.';
  const c = C[e.team]; if (!FFA || e.team === S.myTeam || e.k === 'throne') ui.alert(e.m, e.team === S.myTeam ? 'warn' : 'good', '', 5000); ui.feed(e.m, FFA ? e.team : 1 - e.team); play('boom', null, FFA && e.team !== S.myTeam ? 0.5 : 0.9);
  if (e.k === 'gate') { const g = c.gates[e.idx]; for (let i = 0; i < 5; i++) { const [x, z] = toWorld(e.team, (Math.random() - 0.5) * 6, g.d); fx.boom(x, 1 + Math.random() * 4, z, 1); } if (FFA) shakeAt([g.x, 0, g.z], 0.6); else S.shake = Math.max(S.shake || 0, 0.5); }
  if (e.k === 'cannon') { const k = c.cannons[e.idx]; fx.boom(k.root.position.x, k.root.position.y, k.root.position.z, 1.4); }
  if (e.k === 'throne') { const p = c.thronePos; for (let i = 0; i < 6; i++) setTimeout(() => fx.boom(p.x + (Math.random() - 0.5) * 3, p.y + Math.random() * 3, p.z, 1.3), i * 180); }
}

// ---------------------------------------------------------------- props and pickups
const propMat = toon({}); let wallG, ladG;
function addProp(o) {
  wallG ??= (() => { const g = new Geo(); for (let i = 0; i < 7; i++) { const h = 1.75 + (i % 3) * 0.16; g.box(0.36, h, 0.16, { p: [-1.16 + i * 0.387, h / 2, 0], c: i % 2 ? 0x8a6240 : 0x9b6c43 }); g.cone(0.2, 0.28, 4, { p: [-1.16 + i * 0.387, h + 0.13, 0], r: [0, 0.785, 0], c: 0x7a5233 }); } for (const y of [0.45, 1.3]) g.box(2.7, 0.16, 0.26, { p: [0, y, 0.05], c: 0x5a3e30 }); for (const s of [-1, 1]) g.box(0.14, 1.7, 0.14, { p: [s * 0.8, 0.75, 0.42], r: [0.55, 0, 0], c: 0x6a4630 }); return g.build(); })();
  ladG ??= (() => { const g = new Geo(); for (const s of [-1, 1]) g.box(0.13, 11.6, 0.13, { p: [s * 0.45, 5.7, 0], c: 0x8a6240 }); for (let i = 0; i < 22; i++) g.box(0.95, 0.09, 0.1, { p: [0, 0.4 + i * 0.52, 0], c: i % 2 ? 0x9b6c43 : 0xa87a4a }); for (const s of [-1, 1]) g.torus(0.2, 0.05, { p: [s * 0.45, 11.5, 0.2], r: [0, 1.57, 0], c: 0x3f3d49 }, 3.1, 5, 10); return g.build(); })();
  const m = inked(o.type === 'wall' ? wallG : ladG, propMat, 1); m.position.set(o.x, o.y, o.z); if (o.type === 'wall') m.rotation.y = o.along ? Math.PI / 2 : 0; else { m.position.x += o.nx * 0.35; m.position.z += o.nz * 0.35; m.rotation.set(-0.045, Math.atan2(o.nx, o.nz), 0, 'YXZ'); }
  scene.add(m); S.props.set(o.id, { o, m }); props();
}
function props() { S.ladders = [...S.props.values()].filter((p) => p.o.type === 'ladder').map((p) => p.o); }
const pearlG = new Geo().ico(0.3, 2, { c: 0x3fc9e6, c2: 0xe6ffff }).torus(0.42, 0.035, { c: 0xbff8ff }, 6.283, 5, 20).build(), runeG = new Geo().add(new THREE.OctahedronGeometry(0.4), { s: [0.75, 1.2, 0.35], c: 0x8a5ae0, c2: 0xe6d2ff }).torus(0.16, 0.03, { p: [0, 0, 0.13], c: 0xffffff }, 4.4, 5, 12).torus(0.16, 0.03, { p: [0, 0, -0.13], c: 0xffffff }, 4.4, 5, 12).build();
const bagG = (() => { const g = new Geo(); g.lathe([[0, -0.42], [0.36, -0.42], [0.47, -0.2], [0.42, 0.06], [0.2, 0.25], [0.15, 0.31], [0.24, 0.42], [0.1, 0.4]], 14, { c: 0x8a6238, c2: 0xc39a62 }); g.torus(0.165, 0.035, { p: [0, 0.29, 0], r: [1.57, 0, 0], c: 0xe9b93c }, 6.283, 6, 14); g.cyl(0.19, 0.19, 0.05, 12, { p: [0, -0.1, -0.41], r: [1.45, 0, 0], c: 0xffcc4a }); for (let i = 0; i < 7; i++) g.cyl(0.09, 0.09, 0.03, 8, { p: [Math.cos(i * 0.95) * 0.5, -0.4, Math.sin(i * 0.95) * 0.5], r: [Math.sin(i) * 0.3, 0, 0], c: i % 3 ? 0xffcc4a : 0xd5dde6 }); return g.build(); })();
const bagM = toon({ rim: 0.5 });
const pearlM = toon({ rim: 1, emissive: 0x125a70 }), runeM = toon({ rim: 1, emissive: 0x3a1a78 });
function addPick(o) { const m = o.c === 'bag' ? inked(bagG, bagM, 1) : inked(o.c === 'pe' ? pearlG : runeG, o.c === 'pe' ? pearlM : runeM, 1, { receive: false }); m.position.set(o.x, o.y, o.z); scene.add(m); S.picks.set(o.id, { ...o, m }); }
// the sword in the stone: an outcrop that heaves itself out of the road, with Excalibur standing in it
let stone; function buildStone() {
  const g = new Geo(), root = new THREE.Group(), R = (n) => Math.abs(Math.sin(n * 91.7) * 4375.5) % 1; g.add(new THREE.DodecahedronGeometry(1.0), { p: [0, 0.35, 0], s: [1.15, 1.0, 1.05], r: [0.3, 0.5, 0.1], c: 0x8a8d99, c2: 0xb9bcc8 }); g.box(0.95, 0.4, 0.85, { p: [0, 1.12, 0], r: [0.03, 0.4, -0.04], c: 0xa4a7b4 }); g.box(0.6, 0.12, 0.55, { p: [0, 1.34, 0], r: [0, 0.1, 0.02], c: 0xc3c6d1 });
  for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 1.05 + R(i) * 0.5; g.add(new THREE.DodecahedronGeometry(0.24 + R(i + 3) * 0.24), { p: [Math.cos(a) * r, 0.08 + R(i + 5) * 0.12, Math.sin(a) * r], r: [i, i * 2, 0], c: i % 2 ? 0x7f828e : 0x9598a4 }); } for (let i = 0; i < 8; i++) { const a = i * 2.4; g.ico(0.14 + R(i) * 0.08, 1, { p: [Math.cos(a) * 0.85, 0.7 + R(i + 1) * 0.3, Math.sin(a) * 0.8], s: [1.2, 0.5, 1.2], c: 0x6d8f45, c2: 0x9cc063 }); }
  const gl = new Geo(); for (let i = 0; i < 5; i++) { const a = i * 1.257; gl.torus(0.15, 0.025, { p: [Math.sin(a) * 1.12, 0.6, Math.cos(a) * 1.05], r: [-0.25, a, 0], c: 0x8fe6ff }, i % 2 ? 4.4 : 6.283, 5, 12); } gl.box(0.16, 0.02, 0.4, { p: [0, 1.405, 0], c: 0xdff8ff });
  const sword = inked(itemGeo('excalibur'), toon({ rim: 1, emissive: 0x1c4a5e }), 1); sword.rotation.x = -Math.PI / 2; sword.scale.setScalar(1.7); sword.position.y = 2.75;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.3, 70, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0x9fe4ff, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); beam.position.y = 38.6;
  root.add(inked(g.build(), toon({ rim: 0.4 }), 1.3), new THREE.Mesh(gl.build(), new THREE.MeshBasicMaterial({ vertexColors: true })), sword, beam); root.visible = false; scene.add(root); stone = { root, sword, beam, up: 0 };
}
function stoneFx(n, dt) {
  const w = S.on ? S.sword : { st: 0, x: 0, z: 0 }, up = w.st === 2 || (w.st === 3 && n - w.t < 3.5), y0 = terrain(w.x, w.z); stone.up = w.st < 2 ? 0 : clamp(stone.up + (up ? dt / 3 : -dt / 2.5), 0, 1); if (w.st === 2 && w.t < 0) stone.up = 1; stone.root.visible = stone.up > 0; if (!stone.up) return;
  const k = 1 - (1 - stone.up) ** 2, moving = stone.up < 1; stone.root.position.set(w.x + (moving ? Math.sin(n * 41) * 0.05 : 0), y0 - 4.4 * (1 - k), w.z + (moving ? Math.cos(n * 37) * 0.05 : 0)); stone.sword.visible = w.st === 2; stone.beam.visible = w.st === 2; stone.beam.material.opacity = 0.16 + 0.05 * Math.sin(n * 3);
  let most = 0; for (const t0 of S.pulls.values()) most = Math.max(most, clamp((n - t0) / SWORD.pull, 0, 1)); stone.sword.position.y = 2.75 + most * 0.55; stone.sword.rotation.z = most ? Math.sin(n * 34) * 0.02 : 0;
  if (moving && Math.random() < dt * 40) fx.puff(w.x + (Math.random() - 0.5) * 2.6, y0 + 0.2, w.z + (Math.random() - 0.5) * 2.6, 2, 0xb8a582, 0.6, 3); if (w.st === 2 && Math.random() < dt * (most ? 40 : 9)) fx.add(w.x + (Math.random() - 0.5) * 1.4, y0 + 1.3 + Math.random() * 1.6, w.z + (Math.random() - 0.5) * 1.4, { c: 0xa8ecff, k: 1, r: 0.16, vy: 1.2, sp: 0.4, T: 0.9 });
}
function forgePiles(scene) {
  const ig = new Geo().shape([[-0.16, 0], [0.16, 0], [0.11, 0.11], [-0.11, 0.11]], 0.46, { c: 0xaab4c2, c2: 0xeaf0f6 }).build(), gg = new Geo().shape([[-0.14, 0], [0.14, 0], [0.09, 0.1], [-0.09, 0.1]], 0.4, { c: 0xe0a52c, c2: 0xffe680 }).build(); const mat = toon({ rim: 0.5 });
  const put = (d, t, f, x, y, z, ry) => { const q = FFA ? turn(t, x, z) : [x, z]; d.position.set(f.x + q[0], y, f.z + q[1]); d.rotation.y = ry + (FFA ? faceOut(t) : 0); }; // a free for all turns the whole pile with its castle
  return points.map((_, t) => [ig, gg, pearlG, runeG].map((g, k) => { const n = [40, 12, FORGE.cap.pe, FORGE.cap.ru][k], m = new THREE.InstancedMesh(g, k < 2 ? mat : k === 2 ? pearlM : runeM, n), o = new THREE.InstancedMesh(g, outlineMat(0.7), n), f = points[t].forge, d = new THREE.Object3D(); for (let i = 0; i < n; i++) { if (k > 1) { put(d, t, f, k === 2 ? -1.5 + (i % 5) * 0.36 : 0.75 + (i % 3) * 0.36, 0.22, -(FFA ? 1 : TEAM_SIGN[t]) * (1.15 + Math.floor(i / (k === 2 ? 5 : 3)) * 0.4), i); d.scale.setScalar(0.5); d.updateMatrix(); m.setMatrixAt(i, d.matrix); continue; } const ly = k ? Math.floor(i / 4) : Math.floor(i / 10), j = k ? i % 4 : i % 10; put(d, t, f, k ? 1.3 + (j % 2) * 0.42 : -0.95 + (j % 5) * 0.4, 0.06 + ly * 0.115, k ? (j > 1 ? 0.25 : -0.25) : (j > 4 ? 0.28 : -0.28), ly % 2 ? 0.12 : -0.06); d.updateMatrix(); m.setMatrixAt(i, d.matrix); } o.instanceMatrix = m.instanceMatrix; m.frustumCulled = o.frustumCulled = false; m.castShadow = true; m.count = o.count = 0; scene.add(m, o); return { m, o, n }; }));
}

// ---------------------------------------------------------------- input
const keys = new Set(); let mb = 0, heavy = false; const typing = () => document.activeElement?.tagName === 'INPUT' && document.activeElement.type === 'text';
const lock = () => { try { const p = canvas.requestPointerLock(); p?.catch?.(() => {}); } catch {} };
const locked = () => document.pointerLockElement === canvas;
canvas.addEventListener('mousedown', (e) => { if (!S.on || S.over) return; initAudio(); if (!locked()) { lock(); return; } if (S.out) { if (e.button === 0) nextWatch(); return; } mb |= e.button === 0 ? 1 : e.button === 2 ? 2 : 0; }); addEventListener('mouseup', (e) => (mb &= ~(e.button === 0 ? 1 : e.button === 2 ? 2 : 0))); addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => { if (!locked() || !S.on) return; const k = 0.0023 * opt.sens; S.yaw -= clamp(e.movementX, -300, 300) * k; S.pitch = clamp(S.pitch - clamp(e.movementY, -300, 300) * k * (opt.inv ? -1 : 1), -1.35, 1.35); });
addEventListener('wheel', (e) => { if (!S.on || !locked()) return; let s = S.slot, k = opt.hb.indexOf(s); for (let i = 0; i < 7; i++) { k = (k + (e.deltaY > 0 ? 1 : 6)) % 7; s = opt.hb[k]; if (hasSlot(s)) break; } pick(s); }, { passive: true });
addEventListener('blur', () => { keys.clear(); mb = 0; });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) { mb = 0; keys.clear(); } });
function hasSlot(s) { const i = S.inv; return s === 1 || (s === 2 && i.rng) || (s === 3 && i.pick) || (s === 4 && i.con.bomb) || (s === 5 && i.con.wall) || (s === 6 && i.con.ladder) || (s === 7 && i.con.haggis); }
function pick(s) { if (hasSlot(s)) S.slot = s; else ui.toast(['', '', 'No bow. Buy one from the merchant.', 'No pickaxe. Buy one from the merchant.', 'No powder kegs.', 'No barricades.', 'No ladders.', 'No haggis.'][s]); }
addEventListener('keydown', (e) => {
  if (!ui || !S.on) { if (e.key === 'Escape' && ui?.open) ui.close(); return; }
  const ci = $('chatin');
  if (document.activeElement === ci) { if (e.key === 'Enter') { const v = ci.value.trim(); if (v) net.send({ t: 'chat', m: v.replace(/^\//, ''), team: v[0] === '/' }); } if (e.key === 'Enter' || e.key === 'Escape') { ci.value = ''; ci.hidden = true; ci.blur(); lock(); } return; }
  if (e.code === 'Tab') { e.preventDefault(); ui.score(true, S); return; } if (e.code === 'Space' && !ui.open) e.preventDefault(); if (e.repeat) return;
  if (e.code === 'Enter' && !ui.open) { e.preventDefault(); keys.clear(); ci.hidden = false; ci.focus(); document.exitPointerLock?.(); return; }
  if (e.code === 'Escape') { if (ui.open && ui.open !== 'end') { ui.close(); lock(); } else if (!ui.open) ui.settings(true); return; }
  if (e.code === 'KeyE' && S.out) return;
  if (e.code === 'KeyE') { if (!ui.open && nearStone()) { keys.add('KeyE'); return; } if (ui.open === 'shop' || ui.open === 'chest') { ui.close(); lock(); } else if (atChest() && !ui.open) { document.exitPointerLock?.(); mb = 0; keys.clear(); ui.chest(); net.send({ t: 'chest', open: 1 }); } else if (points.some((_, t) => t !== S.myTeam && nearChest(t)) && !ui.open) ui.toast(FFA ? 'Locked. Only its owner can open this chest.' : 'Locked. Only the other clan can open this chest.'); else if (nearShop() && !ui.open) { document.exitPointerLock?.(); mb = 0; keys.clear(); ui.shop(); } else if (!ui.open) ui.toast('Your merchant is in the courtyard, to the side of the main path.'); return; }
  if (e.code === 'KeyF') heavy = true; if (/^Digit[1-7]$/.test(e.code)) pick(opt.hb[+e.code[5] - 1]); keys.add(e.code);
});
addEventListener('keyup', (e) => { if (e.code === 'Tab') ui?.score(false); keys.delete(e.code); });
const big3 = (ty) => ty >= 2 && ty !== 7; // monsters and siege engines
const nearStone = () => S.sword.st === 2 && Math.hypot(S.body.x - S.sword.x, S.body.z - S.sword.z) < SWORD.reach;
const nearChest = (t) => { const c = points[t].chest; return Math.hypot(S.body.x - c.x, S.body.z - c.z) < 3.3 && S.body.y < 2.5; };
// the stall and the chest stand side by side: within reach of both, E goes to the one you are looking at
const atChest = () => {
  if (!nearChest(S.myTeam)) return false; if (!nearShop()) return true;
  const c = C[S.myTeam].chest.pos, m = points[S.myTeam].merchant, look = (x, z) => { const dx = x - S.body.x, dz = z - S.body.z; return (dx * -Math.sin(S.yaw) + dz * -Math.cos(S.yaw)) / (Math.hypot(dx, dz) || 1); };
  return look(c[0], c[2]) > look(m.x, m.z);
};
const nearShop = () => { const m = points[S.myTeam].shop; return Math.hypot(S.body.x - m.x, S.body.z - m.z) < 6.4 && S.body.y < 3; };
// Esc releases the pointer without a keydown in most browsers, so open the menu from the lock change as well
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && S.on && !S.over && !ui.open && $('chatin').hidden && document.hasFocus()) setTimeout(() => { if (!document.pointerLockElement && !ui.open && S.on && !S.over && $('chatin').hidden) ui.settings(true); }, 60); });

function aim() { // what is under the crosshair, and the angles that send a shot there
  const o = cam.position, d = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion); let t = 90; const c = { boxes: ctx(1).boxes };
  for (let s = 3.2; s < 90; s += 0.4) if (solidAt(o.x + d.x * s, o.y + d.y * s, o.z + d.z * s, c)) { t = s; break; }
  const test = (x, y, z, r, h) => { for (let s = 3; s < t; s += 0.5) { const px = o.x + d.x * s, py = o.y + d.y * s, pz = o.z + d.z * s; if (py > y - 0.2 && py < y + h + 0.2 && (px - x) ** 2 + (pz - z) ** 2 < (r + 0.25) ** 2) { t = s; return; } } };
  for (const u of S.units.values()) if (u.team !== S.myTeam) test(u.x, u.y, u.z, UNITS[u.type].r, UNITS[u.type].h); for (const p of S.players.values()) if (p.team !== S.myTeam && p.alive) test(p.x, p.y, p.z, 0.5, 1.9);
  points.forEach((en, o) => { if (o !== S.myTeam) en.cannons.forEach((k, i) => { if (S.g[o][3 + i] > 0) test(k.x, k.y, k.z, 1.3, 2); }); });
  const x = o.x + d.x * t - S.body.x, y = o.y + d.y * t - (S.body.y + 1.5), z = o.z + d.z * t - S.body.z, h = Math.hypot(x, z), sp = S.slot === 2 && S.inv.rng ? RANGED[S.inv.rng].speed : 0; let ap = Math.atan2(y, h); if (sp) ap += 0.5 * Math.asin(clamp(9 * Math.hypot(h, y) / (sp * sp), 0, 1)); return [Math.atan2(-x, -z), ap];
}
function simStep() {
  const me = S.players.get(S.you), act = locked() && !ui.open && $('chatin').hidden && !S.over; let k = 0, mx = 0, mz = 0;
  if (act) { if (keys.has('KeyW') || keys.has('ArrowUp')) mz++; if (keys.has('KeyS') || keys.has('ArrowDown')) mz--; if (keys.has('KeyD') || keys.has('ArrowRight')) mx++; if (keys.has('KeyA') || keys.has('ArrowLeft')) mx--; if (keys.has('Space')) k |= K.JUMP; if (keys.has('ShiftLeft') || keys.has('ShiftRight')) k |= K.SPRINT; if (mb & 1) k |= K.ATTACK; if (mb & 2) k |= K.BLOCK; if (heavy) k |= K.HEAVY; if (keys.has('KeyE') && nearStone()) k |= K.USE; }
  const b = S.body; S.prev = [b.x, b.y, b.z]; const i = { q: ++S.q, mx, mz, yaw: +S.yaw.toFixed(4), pitch: +S.pitch.toFixed(3), k, s: S.slot }; if ((k & K.ATTACK) && (S.slot === 2 || S.slot === 4)) { const [ay, ap] = aim(); i.ay = +ay.toFixed(4); i.ap = +ap.toFixed(4); }
  if (me && me.alive) { const air = b.onGround, lp = b.leaping; stepPlayer(b, i, DT, ctx(S.slot)); S.pend.push(i); if (S.pend.length > 60) S.pend.shift(); if (b.leaping && !lp) { play('leap'); fx.ring(b.x, b.y, b.z, 1.6, 0x9fe4ff); } if (!air && b.onGround) play('step', null, 2);
    // predict our own swings so the blade moves the instant we click
    if (S.cd > 0) S.cd -= DT; const bl = (k & K.BLOCK) && S.slot === 1 && S.inv.wep !== 4; if (S.cd <= 0 && !bl && b.stun <= 0 && S.time >= 0 && (k & (K.ATTACK | K.HEAVY))) { const w = WEAPONS[S.inv.wep]; if (S.slot === 1) { const hv = (k & K.HEAVY) && S.inv.wep !== 4 && b.stam >= 25; if (!(k & K.HEAVY) || hv) { S.combo = ((S.combo || 0) + 1) % 3; S.cd = S.cdMax = w.cd * (hv ? 1.9 : 1); startAnim(me, hv ? 4 : 1 + S.combo); } } else if (S.slot === 3) { S.cd = S.cdMax = 0.72; startAnim(me, 5); } else if (S.slot === 2 && S.inv.rng) { S.cd = S.cdMax = RANGED[S.inv.rng].cd; } } if (k & K.HEAVY) heavy = false; else if (S.slot !== 1) heavy = false; }
  else { S.cd = 0; heavy = false; } net.send({ t: 'in', l: [i] });
}

// ---------------------------------------------------------------- frame
const at = (h, k) => { if (h.length === 1 || k <= h[0].k) return [h[0], h[0], 0]; for (let i = h.length - 1; i > 0; i--) if (k >= h[i - 1].k) { const a = h[i - 1], b = h[i]; return [a, b, clamp((k - a.k) / (b.k - a.k || 1), 0, 1.25)]; } return [h[0], h[0], 0]; };
let lastT = now(), camD = 4, emberT = 0, fpsA = 60, slow = 0; const v = new THREE.Vector3(), tgt = new THREE.Vector3();
function frame() { requestAnimationFrame(frame); const n = now(), dt = Math.min(0.1, n - lastT); lastT = n; step(n, dt); }
let needSize = false, frameN = 0;
function step(n, dt) {
  if (needSize) { needSize = false; resize(); } // resizing clears the canvas, so do it just before drawing
  uTime.value = n; if (S.on) game(n, dt); else menuCam(n);
  for (const f of W.tick) f(n, dt); for (const m of merchants) m(n, dt); castleFx(n, dt); stoneFx(n, dt); fx.update(dt, land);
  if (S.winter || W.uWinter.value) { const w = S.on && S.winter ? Math.min(1, W.uWinter.value + dt * 0.04) : 0; W.uWinter.value = w; W.sky.material.uniforms.uW.value = w; if (S.on) for (let i = 0; i < (dt > 0.03 ? 4 : 2); i++) fx.add(cam.position.x + (Math.random() - 0.5) * 30, cam.position.y + 4 + Math.random() * 7, cam.position.z + (Math.random() - 0.5) * 30, { c: 0xffffff, r: 0.05, r1: 0.05, vy: -2.2, sp: 1.2, drag: 0.2, T: 3 }); }
  W.sun.target.position.copy(tgt); W.sun.position.copy(tgt).addScaledVector(W.SUN, 100); if (W.grass) { W.grass.uC.value.copy(cam.position); W.grass.uPl.value.set(S.body.x, S.body.y, S.body.z); } W.sky.position.copy(cam.position); W.clouds.position.set(cam.position.x * 0.7, 0, cam.position.z * 0.7);
  if ((frameN++ & 1) === 0) renderer.shadowMap.needsUpdate = true; // shadows at half rate are indistinguishable and much cheaper
  renderer.render(scene, cam);
  // drop resolution once if the machine is struggling
  fpsA += ((1 / Math.max(dt, 0.001)) - fpsA) * 0.02; if (S.on && fpsA < 34 && document.hasFocus() && resScale > 0.6) { slow += dt; if (slow > 5) { resScale = Math.max(0.6, resScale - 0.2); needSize = true; slow = 0; fpsA = 50; } } else slow = 0;
}
function menuCam(n) { const a = n * 0.035; if (FFA) { cam.fov = 62; cam.updateProjectionMatrix(); cam.position.set(Math.sin(a) * 34, 27, Math.cos(a) * 34); cam.lookAt(-Math.sin(a) * 60, 4, -Math.cos(a) * 60); tgt.set(-Math.sin(a) * 20, 0, -Math.cos(a) * 20); crowd.flush(); return; } cam.fov = 62; cam.updateProjectionMatrix(); cam.position.set(Math.sin(a) * 46 - 6, 13 + Math.sin(n * 0.13) * 3, -8 + Math.cos(a) * 16); cam.lookAt(18, 8, 78); tgt.set(0, 0, 45); crowd.flush(); }
function land(l) { const p = l.b; if (l.k === 'ball' && l.s) { fx.boom(...p, 0.75); play('boom', p, 0.6); shakeAt(p, 0.4); } else if (l.k === 'ball') { fx.puff(...p, 6, 0x6a6470, 0.22, 2.5); fx.spark(...p, 9, 0xffd04a, 0.24, 6); play('hit', p, 1.2); play('stone', p, 0.8); shakeAt(p, 0.15); } else if (l.k === 'boulder') { fx.puff(...p, 22, 0xb9aa90, 0.7, 7); fx.ring(p[0], p[1] - 1.8, p[2], 4, 0xffe0a0); play('slam', p, 1.3); shakeAt(p, 0.8); shakeGates(p[0], p[2]); } else fx.spark(...p, 2, 0xfff0c0, 0.1, 2); }
/** A clan's own gates open for its people and close behind them. The other clan only ever sees them shut. */
function swing(q, t, broken, dt) {
  let near = false;
  if (S.on && t === S.myTeam && !broken && now() - (q.hit ?? -9) > 3) { // a gate struck in the last 3 seconds stays barred
    const R = q.want ? 10 : 7.5, by = (e, r) => e.y < 5 && Math.abs(acrossOf(t, e.x, e.z)) < 8 + r && Math.abs(depthOf(t, e.x, e.z) - q.d) < R + r;
    for (const p of S.players.values()) if (p.team === t && p.alive && by(p, 0)) { near = true; break; }
    if (!near) for (const u of S.units.values()) if (u.team === t && u.type !== 7 && by(u, UNITS[u.type].r)) { near = true; break; }
  }
  if (near !== !!q.want) { q.want = near ? 1 : 0; play('gate', [q.x, 2, q.z], near ? 1 : 0.8); }
  const d = q.want - q.open; if (!d) return; q.open += Math.sign(d) * Math.min(Math.abs(d), dt / (q.want ? 0.65 : 0.9));
  const k = q.open * q.open * (3 - 2 * q.open); q.leaves[0].rotation.y = -1.48 * k; q.leaves[1].rotation.y = 1.48 * k; // inwards
  q.port.position.y = 6.5 * k; q.port.scale.y = 1 - 0.56 * k;
  if (!q.want && q.open === 0) play('wood', [q.x, 2, q.z], 0.7);
}
function castleFx(n, dt) {
  emberT -= dt; if (emberT <= 0) { emberT = 0.09; for (let t = 0; t < C.length; t++) { const c = C[t], [ex, ez] = toWorld(t, -15.3, 30.7), [kx, kz] = toWorld(t, -18.5, 30.7); if (Math.hypot(cam.position.x - ex, cam.position.z - ez) < 60) { fx.add(ex + (Math.random() - 0.5), 1.3, ez + (Math.random() - 0.5), { c: Math.random() < 0.5 ? 0xffb03a : 0xff7a24, k: 1, r: 0.12, r1: 0.03, vy: 2 + Math.random() * 2, sp: 0.6, T: 0.8 }); fx.add(kx, 8.6, kz, { c: 0x8d8894, r: 0.4, r1: 1.3, vy: 1.6, sp: 0.5, T: 2.2, drag: 0.3 }); } for (const q of c.torch) if (Math.random() < 0.3 && Math.hypot(cam.position.x - q[0], cam.position.z - q[2]) < 30) fx.add(q[0], q[1], q[2], { c: 0xffb03a, r: 0.12, r1: 0.04, vy: 1.4, sp: 0.2, T: 0.4 }); } }
  for (let t = 0; t < C.length; t++) { const c = C[t]; const g = S.on && S.g ? S.g[t] : null;
    c.gates.forEach((q, i) => { const br = g && g[i] <= 0; q.mesh.visible = !br; q.shake = Math.max(0, q.shake - dt * 3); q.mesh.position.z = q.lz + Math.sin(n * 60) * q.shake * 0.12; const r = g ? g[i] / S.max[t][i] : 1; q.mat.color.setScalar(0.55 + 0.45 * r); swing(q, t, br, dt); if (g && r < 0.5 && !br && Math.random() < dt * 5 * (1 - r)) { const [x, z] = toWorld(t, (Math.random() - 0.5) * 6, q.d - 0.8); fx.add(x, 1 + Math.random() * 5, z, { c: 0x6a6470, r: 0.25, r1: 0.8, vy: 1.4, sp: 0.4, T: 1.2 }); } });
    { const q = c.chest, w = S.on ? q.want : 0; q.open += clamp(w - q.open, -dt * 2.6, dt * 2.6); const k = q.open * q.open * (3 - 2 * q.open); q.lid.rotation.x = k * 1.85; if (w && Math.random() < dt * 5) fx.add(q.pos[0] + (Math.random() - 0.5) * 0.7, 0.9, q.pos[2] + (Math.random() - 0.5) * 1.6, { c: 0xffe27a, k: 1, r: 0.13, vy: 1.1, sp: 0.3, T: 0.8 }); }
    c.throne.visible = !(g && g[2] <= 0);
    c.cannons.forEach((k, i) => { const dead = g && g[3 + i] <= 0, idle = g && i > 1 && g[0] > 0; k.recoil = Math.max(0, k.recoil - dt * 3); k.root.rotation.y += wrap(k.yaw - k.root.rotation.y) * Math.min(1, dt * 12); k.barrel.position.z = k.recoil * 0.5; k.piv.rotation.x += ((dead ? -0.5 : idle ? -0.25 : n - k.aimed < 5 ? k.pitch : 0.0) - k.piv.rotation.x) * Math.min(1, dt * 3); k.mat.color.setScalar(dead ? 0.35 : 1); if (dead && Math.random() < dt * 6) fx.add(k.root.position.x, k.root.position.y + 1, k.root.position.z, { c: 0x57525e, r: 0.35, r1: 1.2, vy: 1.8, sp: 0.4, T: 1.5 }); });
    const f = S.on ? S.f[t] : [26, 5, 0, 0]; piles[t].forEach((p, k) => (p.m.count = p.o.count = Math.min(p.n, k ? f[k] : Math.ceil(f[0] / 2)))); }
}
const A = { near: [] };
function game(n, dt) {
  const me = S.players.get(S.you); S.acc = Math.min(0.2, S.acc + dt); while (S.acc >= DT) { S.acc -= DT; simStep(); } const vt = S.off === null ? 0 : viewTick(), b = S.body, al = S.acc / DT;
  const dk = Math.exp(-dt * 12); S.err = S.err.map((q) => q * dk); let px = lerp(S.prev[0], b.x, al) + S.err[0], pz = lerp(S.prev[2], b.z, al) + S.err[2], py = lerp(S.prev[1], b.y, al) + S.err[1]; S.sy = S.sy === undefined || Math.abs(S.sy - py) > 1.2 || !b.onGround ? py : S.sy + (py - S.sy) * Math.min(1, dt * 16); py = S.sy;
  S.hurt = Math.max(0, S.hurt - dt * 2); S.shake = Math.max(0, (S.shake || 0) - dt * 2.2);
  // ---- players
  for (const p of S.players.values()) {
    const i = S.info.get(p.id); if (!i || !p.h.length) continue; const own = p.id === S.you; let x, y, z, yaw, pitch; const ox1 = p.x, oz1 = p.z;
    if (own) { x = px; y = py; z = pz; yaw = S.yaw; pitch = S.pitch; } else { const [a, c, t] = at(p.h, vt); const jump = Math.hypot(c.x - a.x, c.z - a.z) > 4, t2 = jump ? 1 : t; x = lerp(a.x, c.x, t2); y = lerp(a.y, c.y, t2); z = lerp(a.z, c.z, t2); yaw = a.yaw + wrap(c.yaw - a.yaw) * Math.min(1, t); pitch = c.pitch; }
    const sp = own ? Math.hypot(b.vx, b.vz) : Math.min(14, Math.hypot(x - ox1, z - oz1) / Math.max(dt, 0.004)); p.spd += (sp - p.spd) * Math.min(1, dt * 12); p.x = x; p.y = y; p.z = z; p.yaw = yaw; const oph = Math.floor(p.ph / Math.PI); p.ph += dt * (3 + p.spd * 1.25) * Math.min(1, p.spd); if (p.alive && p.ground && p.spd > 2 && Math.floor(p.ph / Math.PI) !== oph) { play('step', [x, y, z], own ? 0.7 : 1); if (p.spd > 6.5) fx.puff(x, y + 0.08, z, 1, 0xcdbb94, 0.12, 0.6); }
    if (p.at < 1) { const w = p.at; p.at += dt / p.al; if (p.arc && p.at > 0.2 && w <= 0.2 || p.arc && p.anim === 4 && p.at > 0.4 && w <= 0.4) { p.arc = false; const ws = WEAPONS[i.wep]; if (p.anim !== 5) fx.arc(x, y, z, yaw, p.anim === 4 ? 3 : p.anim, i.wep === 4 ? 0x8fe6ff : p.anim === 4 ? 0xffd88a : 0xf4f8ff, ws.range * (p.anim === 4 ? 0.95 : 0.8)); play('swing', [x, y, z]); } }
    p.flash = Math.max(0, (p.flash || 0) - dt * 6); p.hero.mat.userData.u.uFlash.value.set(p.inv ? 1 : 1, p.inv ? 0.92 : 1, p.inv ? 0.55 : 1, Math.max(p.flash * 0.8, p.inv ? 0.28 + 0.22 * Math.sin(n * 12) : 0));
    if (!p.alive) p.die = Math.min(1, (p.die || 0.001) + dt * 3); else p.die = 0; p.hero.g.visible = p.alive || p.die < 1 || own || true; if (!p.alive && p.resp > 0 && p.die >= 1 && !own) { p.gone = (p.gone || 0) + dt; } else p.gone = 0; if (p.gone > 1.5) p.hero.g.visible = false;
    const sl = own ? S.slot : p.slot, item = sl === 1 ? WEAPONS[i.wep].id : sl === 2 && i.rng ? RANGED[i.rng].id : sl === 3 && i.pick ? PICKS[i.pick].id : ['', '', '', '', 'bomb', 'wallh', 'ladderh', 'haggis'][sl] || WEAPONS[i.wep].id; const two = item === 'claymore' || item === 'axe' || item === 'excalibur' || item === 'warhammer', bowy = item === 'bow' || item === 'longbow';
    p.hero.gear(i.arm, item, sl === 1 && !two || (sl === 1 && p.block) ? SHIELDS[i.sh].id : null);
    const blk = own ? (mb & 2) && sl === 1 && i.wep !== 4 && S.cd <= 0 : p.block;
    p.hero.draw(x, y, z, yaw, { spd: p.alive ? p.spd : 0, ph: p.ph, t: n + p.id, seed: p.id, anim: p.anim, at: p.at, block: blk && p.alive, air: own ? !b.onGround : !p.ground, leap: p.alive && (own ? b.leaping : p.leap), climb: own ? b.climb : p.climb, stun: own ? b.stun > 0 : p.stun, bowHeld: bowy, aim: bowy && (own || p.at < 1), pitch, heavyW: two || item === 'ballista' }, dt, p.die);
    if (item === 'excalibur' && Math.random() < dt * 14) fx.add(x + (Math.random() - 0.5) * 1.2, y + 0.6 + Math.random(), z + (Math.random() - 0.5) * 1.2, { c: 0xa8ecff, k: 1, r: 0.14, vy: 0.8, sp: 0.4, T: 0.6 });
  }
  if (S.out) { let w = S.players.get(S.watch); if (!w || S.info.get(S.watch)?.out) { nextWatch(); w = S.players.get(S.watch); } if (me) me.hero.g.visible = false; if (w) { px = b.x = w.x; py = S.sy = b.y = w.y; pz = b.z = w.z; S.err = [0, 0, 0]; b.climb = b.sprinting = b.leaping = false; } }
  // ---- minions and monsters
  for (const u of S.units.values()) { const [a, c, t] = at(u.h, vt), ox1 = u.x, oz1 = u.z; u.x = lerp(a.x, c.x, t); u.y = lerp(a.y, c.y, t); u.z = lerp(a.z, c.z, t); const yw = a.yaw + wrap(c.yaw - a.yaw) * Math.min(1, t); u.yaw += wrap(yw - u.yaw) * Math.min(1, dt * 14); const s = Math.min(9, Math.hypot(u.x - ox1, u.z - oz1) / Math.max(dt, 0.004)); u.spd += (s - u.spd) * Math.min(1, dt * 9); const gol = u.type === 8, big = u.type === 2 || u.type === 3 || u.type === 9 || gol, oph = Math.floor(u.ph / Math.PI); u.ph += dt * (gol ? (u.ball > 0.3 ? 0 : u.spd * GAIT) : big ? 1.1 + u.spd * 1.1 : 2.5 + u.spd * 1.8) * Math.min(1, u.spd * 1.5); if (big && Math.floor(u.ph / Math.PI) !== oph) { const p = [u.x, u.y, u.z]; play('slam', p, 0.35); fx.puff(u.x, u.y + 0.1, u.z, gol ? 12 : 5, 0xcdbb94, gol ? 0.9 : 0.4, gol ? 4 : 2); shakeAt(p, gol ? 0.5 : 0.18); } if (gol) { u.ball = clamp((u.ball || 0) + (u.roll ? dt : -dt) / 1.0, 0, 1); if (u.ball === 0) u.rang = 0; else if (u.ball > 0.85) { u.rang = (u.rang || 0) + u.spd * dt / BALL_R; if (u.spd > 1) { if (Math.random() < dt * 22) fx.puff(u.x + (Math.random() - 0.5) * 4, u.y + 0.2, u.z + (Math.random() - 0.5) * 2, 2, 0xcdbb94, 0.8, 4); u.rum = (u.rum || 0) - dt; if (u.rum <= 0) { u.rum = 0.34; play('slam', [u.x, u.y, u.z], 0.45); shakeAt([u.x, u.y, u.z], 0.45); } } } if (!u.ball && Math.random() < dt * 12) fx.add(u.x - Math.sin(u.yaw) * 2.6 + (Math.random() - 0.5) * 1.6, u.y + 2.6 + Math.random() * 1.6, u.z - Math.cos(u.yaw) * 2.6 + (Math.random() - 0.5) * 1.6, { c: Math.random() < 0.5 ? 0xb445ff : 0xe08cff, k: 1, r: 0.2, r1: 0.04, vy: 2.4, sp: 0.8, T: 1.1 }); } const cd = [0.8, 0.6, 1.6, 1.55, 0.75, 1.4, 1.0, 0.6, 2.5, 1.6][u.type]; if (u.type === 9 && Math.random() < dt * 7) { const s = Math.random() < 0.5 ? -1 : 1, c = Math.cos(u.yaw), q = Math.sin(u.yaw); fx.add(u.x + s * 0.85 * c + 1.25 * q, u.y + 6.9, u.z - s * 0.85 * q + 1.25 * c, { c: 0x4a4652, r: 0.22, r1: 0.7, vy: 1.6, sp: 0.4, T: 1.3 }); } if (u.at < 1) u.at = Math.min(1, u.at + dt / cd); u.born = Math.min(1, u.born + dt * 3); u.hurt = Math.max(0, u.hurt - dt); const ddx = u.x - cam.position.x, ddz = u.z - cam.position.z; if (ddx * -Math.sin(S.yaw) + ddz * -Math.cos(S.yaw) > -10 || S.over) crowd.draw(u, n); }
  for (let i = S.dying.length - 1; i >= 0; i--) { const u = S.dying[i]; u.die += dt * (u.type === 2 || u.type === 9 ? 1 : 1.8); u.st = 0; u.spd = 0; if (u.die >= 1.25) { S.dying.splice(i, 1); fx.puff(u.x, u.y + 0.3, u.z, big3(u.type) ? 16 : 4, 0xf0e8d8, big3(u.type) ? 1 : 0.3, 1.5); continue; } const d = u.die; u.die = Math.min(1, d); crowd.draw(u, n); u.die = d; } crowd.flush();
  for (const p of S.picks.values()) { if (p.c === 'bag') { if (Math.random() < dt * 3) fx.add(p.x + (Math.random() - 0.5) * 0.7, p.y + 0.2, p.z + (Math.random() - 0.5) * 0.7, { c: 0xffe27a, k: 1, r: 0.16, vy: 1.1, sp: 0.2, T: 0.8 }); continue; } p.m.position.y = p.y + Math.sin(n * 2.4 + p.id) * 0.16; p.m.rotation.y = n * 1.6 + p.id; if (Math.random() < dt * 2) fx.add(p.x, p.y, p.z, { c: p.c === 'pe' ? 0x9ff4ff : 0xd9b8ff, k: 1, r: 0.16, vy: 1, sp: 1, T: 0.6 }); }
  // ---- camera
  if (S.over) { const t = S.over.lost, th = C[t].thronePos, a = (n - S.over.t) * 0.25, [x, z] = toWorld(t, Math.sin(a) * 6.5, 61.3 + Math.cos(a)); cam.position.set(x, 4.5, z); cam.lookAt(th.x, 2.6, th.z); tgt.copy(th); }
  else {
    const fx1 = -Math.sin(S.yaw), fz1 = -Math.cos(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch), rx = -fz1, rz = fx1, hx = px, hy = py + 1.72, hz = pz; const c = { boxes: ctx(1).boxes.slice(0, FFA ? 6 : 2) }; let sh = 0.62; for (let s = 0.1; s <= 0.75; s += 0.1) if (solidAt(hx + rx * s, hy, hz + rz * s, c)) { sh = Math.max(0, s - 0.25); break; } S.sh = (S.sh ?? sh) + (sh - (S.sh ?? sh)) * Math.min(1, dt * 10); const cx = hx + rx * S.sh, cz = hz + rz * S.sh; let D = 4.1; for (let s = 0.2; s <= 4.3; s += 0.12) { const X = cx - fx1 * cp * s, Y = hy + 0.12 - sp * s, Z = cz - fz1 * cp * s; if (solidAt(X, Y, Z, c) || Y < vheight(X, Z) + 0.15) { D = Math.max(0.35, s - 0.28); break; } } camD = D < camD ? D : camD + (D - camD) * Math.min(1, dt * 6);
    cam.position.set(cx - fx1 * cp * camD, hy + 0.12 - sp * camD, cz - fz1 * cp * camD); const q = S.shake * S.shake * 0.35; cam.position.x += (Math.random() - 0.5) * q; cam.position.y += (Math.random() - 0.5) * q; cam.rotation.set(S.pitch, S.yaw, 0, 'YXZ'); if (me && !S.out) me.hero.g.visible = camD > 1.35; tgt.set(px + fx1 * 16, 0, pz + fz1 * 16); const ff = 68 + (b.sprinting ? 5 : 0) + (b.leaping ? 10 : 0) - (S.slot === 2 && mb & 2 && !S.out ? 22 : 0); cam.fov += (ff - cam.fov) * Math.min(1, dt * 7); cam.updateProjectionMatrix();
  }
  cam.updateMatrixWorld(); setEar(px, py, pz); overlay(n, dt); if (frameN % 3 === 0) minimap();
  S.prompt = me && me.alive ? (nearStone() && !S.pulls.has(S.you) && !ui.open ? 'Hold <kbd>E</kbd> to pull Excalibur' : atChest() && !ui.open ? '<kbd>E</kbd> Open the clan chest' : nearShop() && !ui.open ? '<kbd>E</kbd> Trade with the merchant' : S.slot === 6 ? 'Raise the ladder at the foot of the enemy front wall' : '') : '';
  if (me) { if (b.climb) S.prompt = ''; if (me.alive && !locked() && !ui.open && $('chatin').hidden) S.prompt = 'Click to take control'; if (frameN % 2 === 0 || !S.me) { S.me = { hp: me.hp, alive: !!me.alive, resp: me.resp, stam: b.stam, tired: b.tired }; ui.hud({ myTeam: S.myTeam, me: S.me, inv: S.inv, team: S.team, g: S.g, max: S.max, time: S.time, slot: S.slot, cd: clamp(S.cd / S.cdMax, 0, 1), hurt: S.hurt, killer: S.killer, prompt: S.prompt, out: S.out, info: S.info, watching: S.out ? clan(S.info.get(S.watch)?.team ?? 0) : '' }); } }
}

// ---------------------------------------------------------------- 2D overlay: names, health, damage numbers
function scr(x, y, z) { v.set(x, y, z).project(cam); return v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15 ? [(v.x * 0.5 + 0.5) * VW, (-v.y * 0.5 + 0.5) * VH] : null; }
function bar(x, y, w, h, k, c) { ox.fillStyle = '#1b1724'; ox.fillRect(x - w / 2 - 2, y - 2, w + 4, h + 4); ox.fillStyle = '#4a4258'; ox.fillRect(x - w / 2, y, w, h); ox.fillStyle = c; ox.fillRect(x - w / 2, y, w * k, h); }
function text(t, x, y, f, c, lw = 4) { ox.font = f; ox.textAlign = 'center'; ox.lineWidth = lw; ox.lineJoin = 'round'; ox.strokeStyle = '#1b1724'; ox.strokeText(t, x, y); ox.fillStyle = c; ox.fillText(t, x, y); }
/** A tutorial marker: hangs over the place itself, or waits at the edge of the screen and points the way. */
function marker(m, n) {
  v.set(m.x, m.y, m.z).applyMatrix4(cam.matrixWorldInverse); const back = v.z > -0.1, th = Math.tan(cam.fov * Math.PI / 360), d = Math.max(0.1, Math.abs(v.z)); let X = v.x / (d * th * cam.aspect), Y = v.y / (d * th);
  const x0 = 70, x1 = VW - 70, y0 = 200, y1 = VH - 170, px = (X * 0.5 + 0.5) * VW, py = (-Y * 0.5 + 0.5) * VH, far = Math.hypot(m.x - S.body.x, m.z - S.body.z); let x = px, y = py, a = null;
  if (back || px < 40 || px > VW - 40 || py < 40 || py > VH - 60) { if (back) { X = Math.sign(X || 1) * Math.max(1.2, Math.abs(X)); Y = -0.2; } const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; let dx = X * VW / 2, dy = -Y * VH / 2; const k = Math.min((x1 - x0) / 2 / (Math.abs(dx) || 1), (y1 - y0) / 2 / (Math.abs(dy) || 1)); x = mx + dx * k; y = my + dy * k; a = Math.atan2(dy, dx); } else y = Math.max(y, y0) + Math.sin(n * 3.2) * 4; // never behind the card
  const card = $('tut').getBoundingClientRect(); if (x > card.left - 60 && x < card.right + 60 && y > card.top - 20 && y < card.bottom + 62) y = card.bottom + 62; // never under the card
  ox.save(); ox.translate(x, y); ox.rotate(a === null ? Math.PI / 2 : a); ox.beginPath(); ox.moveTo(16, 0); ox.lineTo(-9, -13); ox.lineTo(-3, 0); ox.lineTo(-9, 13); ox.closePath(); ox.fillStyle = m.c; ox.fill(); ox.lineWidth = 3; ox.lineJoin = 'round'; ox.strokeStyle = '#1b1724'; ox.stroke(); ox.restore();
  text(m.label, x, y - 34, '700 18px Alegreya', m.c, 5); text(`${Math.round(far)} m`, x, y - 18, '700 14px Alegreya', '#fff', 4);
}
const unitNames = ['', '', 'Fomorian Giant', 'Glen Troll', 'Cù-Sìth', 'Battering Ram', 'Catapult', '', 'Glen Golem', 'Iron Giant'];
function unitBars(b) {
  const labels = [], placed = [];
  let scoreboard;
  for (const u of S.units.values()) {
    const big = big3(u.type), d = Math.hypot(u.x - b.x, u.z - b.z);
    if (d >= (big ? 90 : u.hurt > 0 ? 38 : 32)) continue;
    const height = UNITS[u.type].h * (u.type === 2 || u.type >= 8 ? 1.2 : u.type === 3 ? 1.15 : 1);
    const head = u.type === 8 ? lerp(height, 2 * BALL_R, u.ball) : height;
    let p = scr(u.x, u.y + head + 0.25, u.z);
    // When standing next to a giant, its head can be above the screen.
    if (!p && big && v.y > 1) {
      p = scr(u.x, u.y, u.z);
      if (p) p[1] = 0;
    }
    if (!p || p[0] < 0 || p[0] > VW || p[1] > VH) continue;
    const w = big ? 104 : 24, h = big ? 15 : 12, gap = big ? 21 : 5;
    const x = clamp(Math.round(p[0]), w / 2 + 3, VW - w / 2 - 3);
    let y = Math.max(gap, Math.round(p[1]) - h);
    if (y < 170) {
      scoreboard ??= $('top').getBoundingClientRect();
      if (x + w / 2 > scoreboard.left && x - w / 2 < scoreboard.right) y = Math.max(y, scoreboard.bottom + gap);
    }
    labels.push({ u, big, w, h, gap, x, y });
  }
  // Fill gaps from the bottom up so a row of troops doesn't turn into a staircase.
  labels.sort((a, b) => b.y - a.y);
  for (const a of labels) {
    const { u, big, w, h, x } = a;
    for (const prev of placed) {
      if (prev.y + prev.h <= a.y - a.gap) break;
      if (Math.abs(x - prev.x) < (w + prev.w) / 2 + 5) a.y = Math.min(a.y, prev.y - prev.gap - h);
    }
    let i = placed.length;
    while (i && placed[i - 1].y + placed[i - 1].h < a.y + h) i--;
    placed.splice(i, 0, a);
    bar(x, a.y, w, h, u.hp / u.max, css(u.team));
    text(u.hpText, x, a.y + h / 2 + 4, big ? '700 14px Alegreya' : '700 12px Alegreya', '#fff', 3);
    if (big) text(unitNames[u.type], x, a.y - 6, '700 14px Alegreya', '#fff');
  }
}
function overlay(n, dt) {
  ox.clearRect(0, 0, VW, VH); if (S.over) return; const b = S.body;
  unitBars(b);
  for (const p of S.players.values()) { if (p.id === S.you || !p.alive) continue; const d = Math.hypot(p.x - b.x, p.z - b.z), ally = p.team === S.myTeam; if (d > (ally ? 120 : 38)) continue; if (!ally && d > 7) { // names do not shine through walls
      let hid = false; const N = Math.ceil(d / 0.7); for (let i = 1; i < N; i++) { const t = i / N; if (solidAt(lerp(b.x, p.x, t), lerp(b.y + 1.6, p.y + 1.6, t), lerp(b.z, p.z, t))) { hid = true; break; } } if (hid) continue; } const q = scr(p.x, p.y + 2.35, p.z); if (!q) continue; text(p.name, q[0], q[1] - 6, '700 15px Alegreya', css(p.team)); bar(q[0], q[1], 50, 5, p.hp / PLAYER_HP, css(p.team)); }
  // cannon health, either clan's, hurt or whole: shown while the crosshair is on the cannon
  const cp = cam.position, cd = v.set(0, 0, -1).applyQuaternion(cam.quaternion).clone();
  for (let t = 0; t < points.length; t++) points[t].cannons.forEach((k, i) => {
    const hp = S.g[t][3 + i], mx = S.max[t][3 + i]; if (hp <= 0) return;
    const x = k.x - cp.x, y = k.y + 1.3 - cp.y, z = k.z - cp.z, along = x * cd.x + y * cd.y + z * cd.z; if (along < 1 || along > 130) return;
    if (Math.hypot(x - cd.x * along, y - cd.y * along, z - cd.z * along) > 1.9 + along * 0.012) return;
    const clear = (up) => { const Y = y + up, L = Math.hypot(x, Y, z); for (let s = 0.5; s < L - 2.4; s += 0.4) if (solidAt(cp.x + x / L * s, cp.y + Y / L * s, cp.z + z / L * s)) return false; return true; }; if (!clear(1.1) && !clear(0)) return; // any part of the gun in plain sight
    const q = scr(k.x, k.y + 3.6, k.z); if (!q) return; const py = Math.max(VH / 2 - 78, q[1]); text(`Cannon ${Math.ceil(hp / mx * 100)}%`, q[0], py - 9, '700 16px Alegreya', '#fff'); bar(q[0], py, 120, 9, hp / mx, css(t));
  });
  // whoever has a hand on the sword: everyone nearby sees how far along they are
  for (const [id, t0] of S.pulls) { const p = S.players.get(id); if (!p) continue; const k = clamp((now() - t0) / SWORD.pull, 0, 1), own = id === S.you, q = own ? [VW / 2, VH * 0.66] : scr(p.x, p.y + 2.9, p.z); if (!q) continue; if (own) { text('Pulling Excalibur', q[0], q[1] - 12, '700 20px Alegreya', '#dff6ff', 5); bar(q[0], q[1], 260, 14, k, '#8fe6ff'); text(`${Math.ceil(SWORD.pull * (1 - k))}`, q[0], q[1] + 36, '700 20px Alegreya', '#fff', 5); } else bar(q[0], q[1], 70, 8, k, '#8fe6ff'); }
  // on a treasure isle: a countdown to the next pearl or rune, floating over the statue
  for (const I of ISLES) {
    const ev = (FFA ? GENS_FFA : GENS)[I.kind]; if (Math.hypot(b.x - I.x, b.z - I.z) > ISLE_R + 2) continue;
    const q = scr(I.x, 7.4, I.z); if (!q) continue; const t = Math.max(0, S.time), left = clock(Math.ceil(nextSpawn(ev, t))), y = clamp(q[1], 190, VH - 190), c = ev.side ? '#d9b8ff' : '#8ff0ff';
    text(t < ev.from ? `${ev.word === 'rune' ? 'Runes' : 'Pearls'} will begin spawning in` : `Next ${ev.word} in`, q[0], y - 30, '700 18px Alegreya', '#fff', 5); text(left, q[0], y, '700 32px Alegreya', c, 6);
  }
  S.marks = tut.update(dt); for (const m of S.marks) marker(m, n);
  for (let i = S.nums.length - 1; i >= 0; i--) { const m = S.nums[i]; m.t += dt; if (m.t > 0.9) { S.nums.splice(i, 1); continue; } const q = scr(m.x, m.y, m.z); if (!q) continue; ox.globalAlpha = Math.min(1, (0.9 - m.t) * 3); const s = m.t < 0.1 ? 1.5 - m.t * 5 : 1; text(m.n, q[0] + (m.k === 'cannon' ? 92 : 0) + m.dx * Math.min(1, m.t * 2.5), q[1] - 34 * Math.sqrt(m.t), `700 ${Math.round((m.kill ? 27 : 21) * s)}px Alegreya`, m.k === 'im' ? '#cfd6df' : m.kill ? '#ffcf4a' : m.k === 'gate' || m.k === 'throne' || m.k === 'cannon' ? '#ffd9a8' : '#fff', 5); ox.globalAlpha = 1; }
  if (S.gotN) S.gotN = S.gotN.filter((g, i) => { g.t += dt; ox.globalAlpha = clamp((1.3 - g.t) * 2, 0, 1); text(`+${g.n} ${({ fe: 'iron', au: 'gold', pe: 'pearl', ru: 'rune' })[g.c]}`, VW / 2 + 92, VH / 2 + 10 + i * 20 - g.t * 12, '700 17px Alegreya', ({ fe: '#dfe6ee', au: '#ffd86a', pe: '#8ff0ff', ru: '#d9b8ff' })[g.c]); ox.globalAlpha = 1; return g.t < 1.3; });
}
let mapBg;
/** The square map of a free for all, turned so that your own castle is always at the bottom. */
function minimapFfa() {
  const c = $('map'), N = 336; if (c.height !== N) c.height = N; const g = c.getContext('2d'), me = S.myTeam, k = N / 344, X = (x, z) => N / 2 + acrossOf(me, x, z) * k, Y = (x, z) => N / 2 + (depthOf(me, x, z) + CG) * k;
  if (!mapBg || mapBg.f !== me) {
    mapBg = document.createElement('canvas'); mapBg.f = me; mapBg.width = mapBg.height = N; const q = mapBg.getContext('2d'), im = q.createImageData(N, N), rgb = (h, f) => [(h >> 16 & 255) * f, (h >> 8 & 255) * f, (h & 255) * f];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const [x, z] = turn(me, (i - N / 2) / k, (j - N / 2) / k), ax = Math.abs(x), az = Math.abs(z), D = Math.max(ax, az), L = Math.min(ax, az), d = D - CG, h = terrain(x, z), t = points.findIndex((_, t) => depthOf(t, x, z) + CG === D), I = ISLES.find((I) => Math.hypot(x - I.x, z - I.z) < ISLE_R + 2.5), dg = (ax - az) * 0.7071;
      let col = L > 52 && Math.hypot(ax - 88, az - 88) > 42 && ax + az > 170 ? [70, 88, 66] : h < -0.8 ? [58, 138, 176] : L < 4 || (Math.abs(dg) < 3 && L < 60) || Math.hypot(x, z) < 9 ? [196, 160, 108] : [118, 160, 74];
      if (I) col = I.kind ? [205, 220, 238] : [92, 150, 110]; else if (Math.abs(dg) < 3 && ax + az > 118 && ax + az < 152 && h > -0.8) col = [170, 160, 145];
      if (t >= 0 && d > -10 && L < 43) { const T = TEAM[pal(t)]; if (h > -0.8 && d < 90 && d > 0) col = [128, 152, 92]; if (d > 0 && d < 49.5 && L < 32) col = d < 5 || d > 44.5 || L > 27 ? rgb(T.main, 1) : [168, 160, 150]; if (d > 48 && d < 75 && L < 15) col = rgb(T.main, 0.8); }
      im.data.set([...col, 255], (j * N + i) * 4);
    } q.putImageData(im, 0, 0);
  }
  g.drawImage(mapBg, 0, 0); const n = now(), dot = (x, z, r, c1, o = '#1b1724') => { g.beginPath(); g.arc(X(x, z), Y(x, z), r, 0, 7); g.fillStyle = c1; g.fill(); g.lineWidth = 2.5; g.strokeStyle = o; g.stroke(); }, ring = (x, z, r, c1) => { g.beginPath(); g.arc(X(x, z), Y(x, z), r, 0, 7); g.lineWidth = 5; g.strokeStyle = c1; g.stroke(); };
  points.forEach((P, t) => {
    if (S.g[t][2] <= 0) { g.strokeStyle = '#1b1724'; g.lineWidth = 9; const [x, z] = toWorld(t, 0, 25), a = X(x, z), b = Y(x, z); g.beginPath(); g.moveTo(a - 18, b - 18); g.lineTo(a + 18, b + 18); g.moveTo(a + 18, b - 18); g.lineTo(a - 18, b + 18); g.stroke(); return; }
    P.cannons.forEach((q, i) => { if (S.g[t][3 + i] <= 0) return; const a = X(q.x, q.z), b = Y(q.x, q.z); g.fillStyle = '#1b1724'; g.fillRect(a - 6, b - 6, 12, 12); g.fillStyle = css(t); g.fillRect(a - 3.5, b - 3.5, 7, 7); if (t === me && S.alarm[i] > n) ring(q.x, q.z, 12 + 16 * ((n * 1.6) % 1), '#ff4a3c'); });
    P.gates.forEach((q, i) => { if (S.g[t][i] > 0) { const a = X(q.x, q.z), b = Y(q.x, q.z), up = (t - me) % 2 !== 0; g.fillStyle = '#ffe39a'; g.fillRect(a - (up ? 2.5 : 8), b - (up ? 8 : 2.5), up ? 5 : 16, up ? 16 : 5); } });
  });
  if (S.sword.st === 1) for (const [x, z] of SWORDS) ring(x, z, 14 + 4 * Math.sin(n * 5), '#fff2b0'); if (S.sword.st === 2) { ring(S.sword.x, S.sword.z, 14 + 4 * Math.sin(n * 5), '#fff2b0'); dot(S.sword.x, S.sword.z, 8, '#8fe6ff', '#fff'); }
  S.surge.forEach((u, i) => { if (u) ring(ISLES[i].x, ISLES[i].z, 19 + 5 * Math.sin(n * 5), ISLES[i].kind ? '#b58aff' : '#4fd6ea'); }); for (const p of S.picks.values()) dot(p.x, p.z, p.c === 'bag' ? 5 : 3.5, p.c === 'bag' ? '#ffcc4a' : p.c === 'pe' ? '#8ff0ff' : '#d9b8ff');
  for (const u of S.units.values()) if (u.type !== 7) u.type >= 2 ? dot(u.x, u.z, u.type === 8 ? 12 : 7, css(u.team), '#fff') : (g.fillStyle = '#1b1724', g.fillRect(X(u.x, u.z) - 3, Y(u.x, u.z) - 3, 6, 6), g.fillStyle = css(u.team), g.fillRect(X(u.x, u.z) - 2, Y(u.x, u.z) - 2, 4, 4));
  for (const p of S.players.values()) if (p.alive && p.id !== S.you && Math.hypot(p.x - S.body.x, p.z - S.body.z) < 45) dot(p.x, p.z, 6.5, css(p.team)); for (const m of S.marks || []) ring(m.x, m.z, 13 + 4 * Math.sin(n * 5), m.c);
  const b = S.body; g.save(); g.translate(X(b.x, b.z), Y(b.x, b.z)); g.rotate(-S.yaw + faceOut(me)); g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 8); g.lineTo(0, 4); g.lineTo(-8, 8); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#1b1724'; g.stroke(); g.restore();
}
function minimap() {
  if (FFA) return minimapFfa();
  const c = $('map'); if (c.height !== 472) c.height = 472; const g = c.getContext('2d'), Wd = 336, Hd = 472, flip = S.myTeam === 0 ? 1 : -1, X = (x) => Wd / 2 + x * flip * 1.28, Y = (z) => Hd / 2 + z * flip * 1.42;
  if (!mapBg || mapBg.f !== flip) { mapBg = document.createElement('canvas'); mapBg.f = flip; mapBg.width = Wd; mapBg.height = Hd; const q = mapBg.getContext('2d'), im = q.createImageData(Wd, Hd); for (let j = 0; j < Hd; j++) for (let i = 0; i < Wd; i++) { const x = (i - Wd / 2) / 1.28 / flip, z = (j - Hd / 2) / 1.42 / flip, h = terrain(x, z), ax = Math.abs(x), az = Math.abs(z), d = az - CG; let col = h < -0.8 ? [58, 138, 176] : ax > 57 && az > 60 ? [70, 88, 66] : ax > 60 ? (x > 0 ? [205, 220, 238] : [92, 150, 110]) : ax < 4 || (az < 3 && ax < 80) ? [196, 160, 108] : [118, 160, 74]; if (ax > 53 && ax < 80 && az < 3) col = [170, 160, 145]; if (d > 0 && d < 49.5 && ax < 32) { col = [168, 160, 150]; if (d < 5 || d > 44.5 || ax > 27) col = z > 0 ? [176, 60, 62] : [58, 96, 180]; } if (d > 48 && d < 75 && ax < 15) col = z > 0 ? [142, 46, 52] : [44, 72, 146]; im.data.set([...col, 255], (j * Wd + i) * 4); } q.putImageData(im, 0, 0); }
  g.drawImage(mapBg, 0, 0); const dot = (x, z, r, c1, o = '#1b1724') => { g.beginPath(); g.arc(X(x), Y(z), r, 0, 7); g.fillStyle = c1; g.fill(); g.lineWidth = 2.5; g.strokeStyle = o; g.stroke(); };
  for (const t of [0, 1]) { points[t].cannons.forEach((k, i) => { if (S.g[t][3 + i] > 0) { g.fillStyle = '#1b1724'; g.fillRect(X(k.x) - 7, Y(k.z) - 7, 14, 14); g.fillStyle = TEAM[t].css; g.fillRect(X(k.x) - 4, Y(k.z) - 4, 8, 8); if (t === S.myTeam && S.alarm[i] > now()) { g.beginPath(); g.arc(X(k.x), Y(k.z), 12 + 16 * ((now() * 1.6) % 1), 0, 7); g.lineWidth = 5; g.strokeStyle = '#ff4a3c'; g.stroke(); } } }); [2, 48.7].forEach((d, i) => { if (S.g[t][i] > 0) { g.fillStyle = '#ffe39a'; g.fillRect(X(0) - 9, Y(TEAM_SIGN[t] * (CG + d)) - 3, 18, 6); } }); }
  if (S.sword.st === 1 || S.sword.st === 2) for (const x of S.sword.st === 1 ? SWORDS.map((q) => q[0]) : [S.sword.x]) { g.beginPath(); g.arc(X(x), Y(0), 15 + 5 * Math.sin(now() * 5), 0, 7); g.lineWidth = 5; g.strokeStyle = '#fff2b0'; g.stroke(); if (S.sword.st === 2) dot(x, 0, 8, '#8fe6ff', '#fff'); }
  S.surge.forEach((u, i) => { if (u) { g.beginPath(); g.arc(X(i ? ISLE_X : -ISLE_X), Y(0), 20 + 6 * Math.sin(now() * 5), 0, 7); g.lineWidth = 5; g.strokeStyle = i ? '#b58aff' : '#4fd6ea'; g.stroke(); } }); for (const p of S.picks.values()) dot(p.x, p.z, p.c === 'bag' ? 5 : 3.5, p.c === 'bag' ? '#ffcc4a' : p.c === 'pe' ? '#8ff0ff' : '#d9b8ff');
  for (const u of S.units.values()) if (u.type !== 7) u.type >= 2 ? dot(u.x, u.z, u.type === 8 ? 13 : 8, TEAM[u.team].css, '#fff') : (g.fillStyle = TEAM[u.team].css, g.fillRect(X(u.x) - 2.5, Y(u.z) - 2.5, 5, 5));
  for (const p of S.players.values()) if (p.alive && p.id !== S.you && (p.team === S.myTeam || Math.hypot(p.x - S.body.x, p.z - S.body.z) < 45)) dot(p.x, p.z, 6.5, TEAM[p.team].css);
  for (const m of S.marks || []) { g.beginPath(); g.arc(X(m.x), Y(m.z), 13 + 4 * Math.sin(now() * 5), 0, 7); g.lineWidth = 5; g.strokeStyle = m.c; g.stroke(); }
  const b = S.body; g.save(); g.translate(X(b.x), Y(b.z)); g.rotate(-S.yaw + (flip < 0 ? Math.PI : 0)); g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 9); g.lineTo(0, 4); g.lineTo(-9, 9); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#1b1724'; g.stroke(); g.restore();
}
