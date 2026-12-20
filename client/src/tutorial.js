// The opening guide, the same every match: short cards under the score bars with a marker on where to go. Each base card moves on once its
// task is done. Stepping out of the castle cuts straight to the isles card, and when that fades the guide is over until the next match.
import { points, depthOf, ISLES as SPOTS, FFA } from '../../shared/map.js';
const $ = (id) => document.getElementById(id), GOLD = '#ffd25a', OUT = -7, ISLES = 'isles';

export class Tutorial {
  constructor(app) { this.app = app; this.s = null; }
  steps() {
    const { S, ui } = this.app, P = points[S.myTeam], at = (p, y, label) => ({ x: p.x, y, z: p.z, label, c: GOLD }), near = (p, r) => Math.hypot(S.body.x - p.x, S.body.z - p.z) < r;
    return [
      FFA ? { h: 'How to win', p: 'Be the <b>last throne standing</b>. Break a rival’s <b>front gate</b>, then their <b>throne room gate</b>, then destroy their <b>throne</b>. Take out the <b>cannons</b> on their towers to make the attack safer.', t: 10 }
        : { h: 'How to win', p: 'Break the enemy’s <b>front gate</b>, then their <b>throne room gate</b>, then destroy their <b>throne</b>. Take out the <b>cannons</b> on their towers to make the attack safer.', t: 9 },
      { h: 'Your forge', p: '<b>Iron</b> and <b>gold</b> pile up at your forge, out in the courtyard. Stand in the ring to collect them.', mark: [at(P.forge, 2.6, 'Your forge')], done: () => near(P.forge, 3.6) && S.inv.fe + S.inv.au > 0 },
      { h: 'Spend it at the merchant', p: 'Iron buys swords, armor and a pickaxe for breaking gates and cannons. Gold buys bows, powder kegs and the strongest gear. Press <kbd>E</kbd> at his stall.', mark: [at(P.merchant, 3, 'Merchant')], done: () => ui.open === 'shop' },
      { h: 'Keep your loot safe', p: 'If you die, you lose everything you carry, and your killer can take your loot. What you store in the <b>clan chest</b> is safe. Press <kbd>E</kbd> at the chest, beside the stall.', mark: [at(P.chest, 2.4, 'Clan chest')], done: () => ui.open === 'chest' },
      { h: 'March out', p: FFA ? 'Your warriors fight for the middle of the glen. Those who live <b>split up</b>, one squad for each rival castle. Go with them.' : 'Leave through your front gate and fight beside your minions.', mark: [at(P.gates[0], 4, 'Your front gate')], t: 7 },
    ];
  }
  /** A new match. */
  begin() { this.L = this.steps(); this.did = new Set(); this.show(this.L[0]); }
  stop() { this.s = null; const e = $('tut'); if (e) e.hidden = true; }
  show(s) {
    this.s = s; this.age = 0; this.hit = 0; const e = $('tut'); e.hidden = false; e.innerHTML = `<h3>${s.h}</h3><p>${s.p}</p>`; e.classList.remove('in', 'ok'); void e.offsetWidth; e.classList.add('in');
  }
  next() { const n = this.L.slice(this.L.indexOf(this.s) + 1).find((s) => !this.did.has(s)); if (n) this.show(n); else { this.s = { wait: 1 }; $('tut').hidden = true; } }
  /** Every frame: returns the markers to draw. */
  update(dt) {
    if (!this.s) return []; const { S, ui, play } = this.app, b = S.body;
    if (this.s.id !== ISLES && S.me?.alive && depthOf(S.myTeam, b.x, b.z) < OUT && b.y < 6) {
      const L = SPOTS.filter((I) => !FFA || depthOf(S.myTeam, I.x, I.z) > -10), isle = (I) => ({ x: I.x, y: 7, z: I.z, label: I.kind ? 'Runes' : 'Pearls', c: I.kind ? '#d9b8ff' : '#8ff0ff' }); // a free for all points out the two nearest
      this.show({ id: ISLES, t: 9, h: 'Pearls and runes', p: `Collect <b class="pe">pearls</b> and <b class="ru">runes</b> from the ${FFA ? 'isles in the corners' : 'two isles'} to buy better upgrades from the merchant. Runes start at ${FFA ? '5:00' : '10:00'}.`, mark: L.map(isle) }); play('orb');
    }
    for (const s of this.L) if (s.done && !this.did.has(s) && s.done()) { this.did.add(s); if (s === this.s) { this.hit = 0.01; $('tut').classList.add('ok'); play('orb'); } }
    const s = this.s; if (s.wait) return []; this.age += dt;
    if (this.hit) { if (!ui.open && (this.hit += dt) > 0.9) this.next(); return []; }
    if (s.t && this.age > s.t) { if (s.id === ISLES) this.stop(); else this.next(); return []; }
    return s.mark || [];
  }
}
