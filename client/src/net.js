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
