// The first-match guide: six short cards, a gold marker on where to go, and each card moves on by itself once its task is done.
import { points, toZ, ISLE_X, TEAM_SIGN } from '../../shared/map.js';
import { load, save } from './ui.js';
const $ = (id) => document.getElementById(id), GOLD = '#ffd25a';

export class Tutorial {
  constructor(app) { this.app = app; this.i = -1; }
  get on() { return this.i >= 0; }
  steps() {
    const { S, ui } = this.app, t = S.myTeam, P = points[t], at = (p, y, label, c = GOLD) => ({ x: p.x, y, z: p.z, label, c }), near = (p, r) => Math.hypot(S.body.x - p.x, S.body.z - p.z) < r;
    const left = t ? 'right' : 'left', right = t ? 'left' : 'right'; // the pearl isle lies west: to the left of red, to the right of blue, facing the enemy
    return [
      { h: 'How to win', p: `Destroy the <b>enemy throne</b>. Their castle must be broken in order: the <b>front gate</b>, then the <b>throne room gate</b>, then the <b>throne</b>.`, q: 'Cannons on their four corner towers guard the way. Knock them out to make the attack safer.' },
      { h: 'Your forge', p: `Go out through the throne room doors and follow the gold marker. <b>Iron</b> and <b>gold</b> pile up at your forge all match long.`, q: 'Stand in the ring to collect them.', mark: () => [at(P.forge, 2.6, 'Your forge')], done: () => near(P.forge, 3.6) && S.inv.fe + S.inv.au > this.had },
      { h: 'Spend it', p: `The <b>merchant</b> is across the courtyard. Iron buys swords, armor and a pickaxe, which breaks gates and cannons fastest. Gold buys bows, powder kegs and the strongest gear.`, q: 'Press <kbd>E</kbd> at his stall to trade.', mark: () => [at(P.merchant, 3, 'Merchant')], done: () => ui.open === 'shop' },
      { h: 'Keep it safe', p: `When you die you lose everything you carry, and a player who kills you <b>takes your loot</b>. Whatever is in the <b>clan chest</b> is safe. Your whole clan shares it, and the merchant can spend straight from it.`, q: 'Press <kbd>E</kbd> at the chest, beside the stall.', mark: () => [at(P.chest, 2.4, 'Clan chest')], done: () => ui.open === 'chest' },
      { h: 'Pearls and runes', p: `Facing the enemy, the isle on your <b>${left}</b> grows <b>pearls</b>, one every 30 seconds. They buy clan blessings, stronger minions and a better forge.</p><p>The isle on your <b>${right}</b> grows <b>runes</b> from 10:00. They buy rams, catapults and monsters that smash gates.`, q: 'Carry them home to the merchant or the chest before someone takes them from you.', mark: () => [{ x: -ISLE_X, y: 7, z: 0, label: 'Pearls', c: '#8ff0ff' }, { x: ISLE_X, y: 7, z: 0, label: 'Runes', c: '#d9b8ff' }] },
      { h: 'To war', p: `Your minions march every 30 seconds. Attack beside them, because the cannons shoot minions first. Break the <b>front gate</b>, the <b>throne room gate</b>, then the <b>throne</b>.`, q: 'See this again from the Esc menu.', mark: () => [{ x: 0, y: 8, z: toZ(1 - t, 0), label: 'Enemy front gate', c: '#ff9d8f' }] },
    ];
  }
  /** A new match: guide anyone who has not been through it yet. */
  begin() { this.stop(); if (load('tut') !== '1') this.start(); }
  start() { this.L = null; this.go(0); }
  stop() { this.i = -1; this.L = null; const e = $('tut'); if (e) e.hidden = true; }
  finish() { save('tut', '1'); this.stop(); }
  next() { if (!this.on) return; this.i + 1 < this.L.length ? this.go(this.i + 1) : this.finish(); }
  go(i) {
    this.L ||= this.steps(); this.i = i; const s = this.L[i], inv = this.app.S.inv, last = i === this.L.length - 1; this.had = inv.fe + inv.au; this.hit = 0;
    const e = $('tut'); e.hidden = false; e.innerHTML = `<div class="n">${i + 1} of ${this.L.length}</div><h3>${s.h}</h3><p>${s.p}</p><p class="q">${s.q}</p><div class="k"><span><kbd>N</kbd> ${last ? 'Finish' : 'Next'}</span>${last ? '' : '<span><kbd>X</kbd> Skip tutorial</span>'}</div>`;
    e.classList.remove('in'); void e.offsetWidth; e.classList.add('in');
  }
  /** Every frame: returns the markers to draw. */
  update(dt) {
    if (!this.on) return []; const s = this.L[this.i];
    if (s.done && !this.hit && s.done()) { this.hit = 0.01; $('tut').classList.add('ok'); this.app.play('orb'); }
    if (this.hit && !this.app.ui.open && (this.hit += dt) > 0.9) { $('tut').classList.remove('ok'); this.next(); if (!this.on) return []; return this.L[this.i].mark?.() || []; }
    return this.hit ? [] : s.mark?.() || [];
  }
}
