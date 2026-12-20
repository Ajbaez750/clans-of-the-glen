/** Decode one 14-byte entry from Game.unitBuffer. The high bit of max HP distinguishes the other two FFA castles. */
export function readUnit(d, o) {
  const f = d.getUint8(o + 2), maxTeam = d.getUint16(o + 12, true);
  return {
    id: d.getUint16(o, true), type: (f & 7) | (((f >> 6) & 1) << 3), team: ((f >> 3) & 1) | ((maxTeam >> 15) << 1),
    x: d.getInt16(o + 3, true) / 100, y: d.getInt16(o + 5, true) / 100, z: d.getInt16(o + 7, true) / 100,
    yaw: d.getUint8(o + 9) / 255 * Math.PI * 2, hp: d.getUint16(o + 10, true), max: maxTeam & 0x7fff,
    roll: f >> 7, st: (f >> 4) & 1,
  };
}

export class Net {
  constructor(on) { this.on = on; this.q = []; this.tries = 0; }
  connect(name) {
    this.name = name; const ws = (this.ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws')); ws.binaryType = 'arraybuffer';
    ws.onopen = () => { this.tries = 0; ws.send(JSON.stringify({ t: 'hello', name: this.name, token: sessionStorage.getItem('clan-token') })); this.on.open(); };
    ws.onmessage = (m) => { if (m.data instanceof ArrayBuffer) return this.on.units(new DataView(m.data)); const o = JSON.parse(m.data); if (o.t === 'welcome') try { sessionStorage.setItem('clan-token', o.token); } catch {} if (o.t === 'pong') { this.ping = Math.round(performance.now() - o.c); return; } this.on.msg(o); };
    ws.onclose = () => { this.on.closed(); setTimeout(() => this.connect(this.name), Math.min(8000, 800 * 2 ** this.tries++)); }; clearInterval(this.pi); this.pi = setInterval(() => this.send({ t: 'ping', c: performance.now() }), 2500);
  }
  send(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
}
