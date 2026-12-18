// All sound is synthesised, so there is nothing to download.
let ac, master, noiseBuf, vol = 0.5, pipes = null;
export function initAudio() { if (ac) { ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); const comp = ac.createDynamicsCompressor(); master = ac.createGain(); master.gain.value = vol; master.connect(comp); comp.connect(ac.destination); noiseBuf = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; wind(); }
export const setVolume = (v) => { vol = v; if (master) master.gain.value = v; };
let ear = [0, 0, 0]; export const setEar = (x, y, z) => { ear = [x, y, z]; };
const att = (p) => { if (!p) return 1; const d = Math.hypot(p[0] - ear[0], p[1] - ear[1], p[2] - ear[2]); return Math.max(0, 1 - d / 75) ** 2; };
function noise(t, f, q, a, g, type = 'bandpass', f2) { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + a); b.Q.value = q; const v = ac.createGain(); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0008, t + a); s.connect(b); b.connect(v); v.connect(master); s.start(t, Math.random()); s.stop(t + a + 0.02); }
function tone(t, f, a, g, type = 'sine', f2, att0 = 0.004) { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + att0); v.gain.exponentialRampToValueAtTime(0.0006, t + a); o.connect(v); v.connect(master); o.start(t); o.stop(t + a + 0.02); }
function wind() { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 320; const v = ac.createGain(); v.gain.value = 0.035; const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 0.11; lg.gain.value = 0.02; l.connect(lg); lg.connect(v.gain); l.start(); s.connect(b); b.connect(v); v.connect(master); s.start(); }
const last = {};
export function play(k, pos, gain = 1) {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime, g = att(pos) * gain; if (g < 0.012) return; if (last[k] && t - last[k] < 0.035) return; last[k] = t; const r = 0.92 + Math.random() * 0.16;
  switch (k) {
    case 'swing': noise(t, 900 * r, 1.2, 0.16, 0.22 * g, 'bandpass', 2600); break;
    case 'hit': noise(t, 420 * r, 0.9, 0.1, 0.5 * g, 'lowpass'); tone(t, 190 * r, 0.12, 0.3 * g, 'triangle', 70); break;
    case 'clash': for (const f of [1870, 2730, 4120]) tone(t, f * r, 0.22, 0.07 * g, 'square', f * 0.97); noise(t, 5200, 1, 0.06, 0.25 * g, 'highpass'); break;
    case 'parry': for (const f of [1400, 2100, 3150, 4700]) tone(t, f, 0.6, 0.09 * g, 'triangle', f * 1.01); noise(t, 6000, 1, 0.1, 0.3 * g, 'highpass'); break;
    case 'wood': tone(t, 150 * r, 0.16, 0.5 * g, 'triangle', 60); noise(t, 800 * r, 1.5, 0.09, 0.45 * g); break;
    case 'gate': tone(t, 92 * r, 0.75, 0.16 * g, 'sawtooth', 138 * r, 0.12); noise(t, 420, 5, 0.7, 0.3 * g, 'bandpass', 760); for (let i = 0; i < 5; i++) noise(t + 0.08 + i * 0.12, 2600 * r, 6, 0.05, 0.2 * g); break;
    case 'lid': tone(t, 150 * r, 0.35, 0.14 * g, 'sawtooth', 230 * r, 0.05); noise(t, 500, 4, 0.3, 0.22 * g, 'bandpass', 900); tone(t + 0.3, 110, 0.14, 0.4 * g, 'triangle', 55); break;
    case 'stone': noise(t, 1500 * r, 2, 0.08, 0.4 * g); tone(t, 620 * r, 0.1, 0.15 * g, 'square', 300); break;
    case 'bow': tone(t, 240 * r, 0.14, 0.25 * g, 'triangle', 90); noise(t, 2200, 1, 0.12, 0.14 * g, 'bandpass', 900); break;
    case 'cannon': tone(t, 95, 0.55, 0.9 * g, 'sine', 28); noise(t, 480, 0.7, 0.4, 0.8 * g, 'lowpass', 90); break;
    case 'boom': tone(t, 80, 0.8, 1.0 * g, 'sine', 24); noise(t, 900, 0.5, 0.65, 0.95 * g, 'lowpass', 70); break;
    case 'slam': tone(t, 62, 0.7, 1.0 * g, 'sine', 25); noise(t, 260, 0.6, 0.4, 0.7 * g, 'lowpass', 60); break;
    case 'coin': tone(t, 1180 * r, 0.12, 0.09 * g, 'triangle'); tone(t + 0.05, 1770 * r, 0.16, 0.08 * g, 'triangle'); break;
    case 'orb': [660, 880, 1320].forEach((f, i) => tone(t + i * 0.06, f, 0.35, 0.12 * g, 'sine')); break;
    case 'buy': [520, 780, 1040].forEach((f, i) => tone(t + i * 0.055, f, 0.18, 0.1 * g, 'triangle')); break;
    case 'no': tone(t, 190, 0.16, 0.14 * g, 'square', 140); break;
    case 'heal': [440, 554, 660].forEach((f, i) => tone(t + i * 0.08, f, 0.3, 0.1 * g)); break;
    case 'step': noise(t, 300 * r, 0.8, 0.05, 0.09 * g, 'lowpass'); break;
    case 'leap': noise(t, 500, 0.8, 0.5, 0.35 * g, 'bandpass', 3200); tone(t, 420, 0.4, 0.12 * g, 'sawtooth', 1300); break;
    case 'die': tone(t, 260, 0.6, 0.25 * g, 'sawtooth', 60); noise(t, 500, 0.7, 0.3, 0.3 * g, 'lowpass'); break;
    case 'horn': for (const [f, v] of [[146.8, 0.2], [147.6, 0.16], [220, 0.12], [293.6, 0.07]]) { tone(t, f, 1.3, v * g, 'sawtooth', f, 0.09); tone(t + 0.75, f * 1.5, 1.5, v * g * 0.8, 'sawtooth', f * 1.5, 0.08); } break;
    case 'monster': for (const f of [41, 43.5, 62, 87]) tone(t, f * 1.6, 2.2, 0.28 * g, 'sawtooth', f, 0.25); noise(t, 200, 0.6, 1.8, 0.5 * g, 'lowpass', 90); break;
    case 'pipes': { // a short pipe flourish over a drone
      for (const f of [116.5, 233]) tone(t, f, 4.2, 0.07 * g, 'sawtooth', f, 0.2); [466, 524, 587, 699, 587, 699, 784, 699, 932].forEach((f, i) => tone(t + 0.25 + i * 0.33, f, i === 8 ? 1.3 : 0.34, 0.07 * g, 'square', f, 0.02)); break; }
  }
}
