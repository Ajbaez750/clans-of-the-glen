import { TEAM, pal } from './toon.js';
import { FFA } from '../../shared/map.js';
import { MODES, modeId, canStart } from '../../shared/modes.js';
import { WEAPONS, SHIELDS, ARMORS, RANGED, PICKS, CONSUM, TEAMUP, SIEGE, SIEGE_FFA, FFA_TEST_UNITS, VERSUS_TEST_UNITS, CUR } from '../../shared/items.js';
const $ = (id) => document.getElementById(id), esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ic = (c) => `<i class="ic ${c}"></i>`, clock = (t) => { t = Math.max(0, Math.floor(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
export { esc, clock };
const css = (t) => TEAM[pal(t)].css, nth = (n) => ['', '1st', '2nd', '3rd', '4th'][n] || '';

// FFA troops and siege orders use the same rival picker. Tower archers stay at home.
const shipment = (id) => FFA && id !== 'free-pillar' && (SIEGE_FFA[id] || FFA_TEST_UNITS[id]);

export class UI {
  constructor(app) {
    this.app = app; this.icons = {}; this.mode = modeId(load('mode')); this.tab = 'gear';
    $('hud').innerHTML = `<div id="top"></div>
    <canvas id="map" width="336" height="472"></canvas><div id="feed"></div><div id="alert" role="alert"></div><div id="toast"></div><div id="prompt"></div><div id="cross"></div><div id="tut" role="status" hidden></div>
    <div id="chat"></div><input id="chatin" type="text" maxlength="120" hidden placeholder="Message everyone (start with / for team only)">
    <div id="bl"><div id="cur">${Object.keys(CUR).map((c) => `<div class="c" id="c-${c}" title="${CUR[c].name}">${ic(c)}<span>0</span></div>`).join('')}</div><div id="hp" class="bar"><i></i><span></span></div><div id="st" class="bar"><i></i></div></div>
    <div id="bar">${[1, 2, 3, 4, 5, 6, 7].map((i) => `<div class="sl" id="sl${i}"><img alt=""><u>${i}</u><em></em><i class="cd" style="transform:scaleY(0)"></i></div>`).join('')}</div><div id="dead" hidden><h2>You have fallen</h2><p></p></div><div id="score" class="panel" hidden></div>`;
    this.top(false);
    $('modal').addEventListener('click', (e) => { if (e.target.id === 'modal' && this.open && this.open !== 'end') this.close(); });
    $('modal').addEventListener('click', (e) => { const b = e.target.closest('[data-buy]'); if (b) { if (shipment(b.dataset.buy)) { this.pick = b.dataset.buy; this.shop(); document.querySelector('[data-to]')?.focus({ preventScroll: true }); } else app.net.send({ t: 'buy', id: b.dataset.buy }); } const to = e.target.closest('[data-to]'); if (to) { if (to.dataset.to !== 'no') app.net.send({ t: 'buy', id: this.pick, to: +to.dataset.to }); this.pick = null; this.shop(); } const k = e.target.closest('[data-move]'); if (k) for (const c of k.dataset.move.split(',')) app.net.send({ t: 'chest', c, n: +k.dataset.n }); const t = e.target.closest('[data-tab]'); if (t) { this.tab = t.dataset.tab; this.pick = null; this.shop(); } const a = e.target.closest('[data-act]'); if (a) app.act(a.dataset.act); });
    $('menu').addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) app.act(b.dataset.act, b.dataset.v); });
    $('menu').addEventListener('input', (e) => { if (e.target.id === 'nm') { save('name', e.target.value); clearTimeout(this.nt); this.nt = setTimeout(() => app.net.send({ t: 'name', name: e.target.value }), 350); } });
    $('menu').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'code') app.act('join'); });
  }
  sideHtml(t) { return ['Front gate', 'Throne gate', 'Throne'].map((n, i) => `<div><div class="bl"><span>${n}</span><span data-l="${t}"></span></div><div class="bar ${i === 2 ? 'th' : ''}"><i data-g="${t}"></i></div></div>`).join(''); }
  /** The bars along the top: two clans with the clock between them, or the four castles of a free for all. */
  top(ffa) {
    if (this.topFfa === ffa) return; this.topFfa = ffa; const e = $('top'), clk = '<div id="clock"><b>0:00</b><small></small></div>'; e.className = ffa ? 'ffa' : '';
    const q = (t) => `<div class="side q" data-q="${t}" style="--c:${TEAM[2 + t].css}"><div class="n"></div>${this.sideHtml(t)}</div>`;
    e.innerHTML = ffa ? q(0) + q(1) + clk + q(2) + q(3) : `<div class="side a"><div class="n">Red Clan</div>${this.sideHtml(0)}</div>${clk}<div class="side b"><div class="n">Blue Clan</div>${this.sideHtml(1)}</div>`;
    this.bars = (ffa ? [0, 1, 2, 3] : [0, 1]).map((t) => ({ g: [...document.querySelectorAll(`[data-g="${t}"]`)], l: [...document.querySelectorAll(`[data-l="${t}"]`)] }));
  }
  // ------------------------------------------------ menus
  home(rooms, online) {
    this.view = 'home'; const m = $('menu'); m.hidden = false; $('hud').hidden = true;
    if (!m.querySelector('.home')) m.innerHTML = `<div class="home"><h1>Clans of<br>the Glen</h1><p class="sub">Lead your clan across the glen. Break the enemy gates, defend your castle and be the last throne standing.</p>
      <div><label for="nm">Your name</label><input id="nm" type="text" maxlength="16" autocomplete="off" value="${esc(load('name') || '')}" placeholder="Wanderer"></div>
      <div class="modes" role="group" aria-label="Game mode">
        <button data-act="mode" data-v="versus">Versus<small>1–4 players per team</small></button>
        <button data-act="mode" data-v="ffa">Free for All<small>Four rival castles</small></button>
        <button class="trial-mode" data-act="mode" data-v="versus-test">Versus Playtest<small>1–4 per team · Free units</small></button>
        <button class="trial-mode" data-act="mode" data-v="ffa-test">FFA Playtest<small>Four castles · Free units</small></button>
      </div>
      <div class="row"><button class="go" data-act="quick">Find a match</button><button data-act="create">Create private match</button><button data-act="help">How to play</button><button data-act="settings">Settings</button></div>
      <div class="row"><input id="code" type="text" maxlength="4" placeholder="Match code" style="width:140px;text-transform:uppercase" aria-label="Match code" autocomplete="off"><button data-act="join">Join by code</button></div><div class="err" role="alert"></div><div class="rooms panel" hidden></div></div>`;
    for (const b of m.querySelectorAll('[data-act=mode]')) b.setAttribute('aria-pressed', b.dataset.v === String(this.mode));
    if (rooms) { const r = m.querySelector('.rooms'); r.hidden = !rooms.length; r.innerHTML = rooms.map((o) => `<div class="r"><span><b>${MODES[o.mode].name}</b> hosted by ${esc(o.host || 'someone')}, ${o.n} waiting</span><button data-act="joinroom" data-v="${o.code}">Join</button></div>`).join(''); }
  }
  err(t) { const e = document.querySelector('#menu .err'); if (e) e.textContent = t; }
  lobby(r) {
    this.view = 'lobby'; $('hud').hidden = true; $('menu').hidden = false; const T = r.ffa ? [0, 1, 2, 3] : [0, 1], k = r.ffa ? 2 : 0, host = r.host === r.you, full = T.every((t) => r.slots.filter((s) => s.team === t).length === r.size), me = r.slots.find((s) => s.id === r.you);
    const ready = canStart(r.mode, r.slots), mode = MODES[r.mode];
    const hint = r.ffa ? (ready ? 'All four castles are ready.' : 'All four slots need a player or bot. The host can fill empty slots with bots.')
      : !ready ? 'Each team needs at least one player. Add a bot or invite a friend.'
      : mode.playtest ? 'Ready to start with the teams shown here.' : 'Each team can have one to four players. You can start now.';
    const team = (t) => { const s = r.slots.filter((q) => q.team === t); let h = `<div class="team t${t + k}"><h3>${TEAM[t + k].name} ${r.ffa ? 'Castle' : `Clan · ${s.length}/${r.size}`}${me && me.team !== t && s.length < r.size ? `<button data-act="team" data-v="${t}">Join</button>` : ''}</h3>`; for (const q of s) h += `<div class="slot ${q.id === r.you ? 'me' : ''}"><b>${esc(q.name)}</b><small>${q.bot ? 'Bot' : q.id === r.host ? 'Host' : ''}</small>${q.bot && host ? `<button data-act="rmbot" data-v="${q.id}" aria-label="Remove ${esc(q.name)}">Remove</button>` : ''}</div>`; for (let i = s.length; i < r.size; i++) h += `<div class="slot empty"><b>Open place</b>${host ? `<button data-act="addbot" data-v="${t}">Add bot</button>` : ''}</div>`; return h + '</div>'; };
    $('menu').innerHTML = `<div class="lobby"><div class="in panel"><div class="top"><div><h2>${mode.name}</h2><p>${hint}${mode.playtest ? ' Free units at the merchant.' : ''}</p><p>${r.pub ? 'Anyone can find this match.' : 'Private. Friends join with the code.'}</p></div><div class="row"><span>Match code</span><button class="code" data-act="copy" title="Copy code">${r.code}</button></div></div><div class="teams ${r.ffa ? 'four' : ''}">${T.map(team).join('')}</div>
      <div class="row"><button data-act="leave">Leave</button><span class="grow"></span>${host ? `${full ? '' : '<button data-act="fill">Fill with bots</button>'}<button class="go" data-act="start" ${ready ? '' : 'disabled'}>Start the war</button>` : '<b>Waiting for the host to start</b>'}</div></div></div>`;
  }
  game(S) { this.top(FFA); $('clock').classList.toggle('testing', S.playtest); $('map').classList.toggle('sq', FFA); $('feed').classList.toggle('sq', FFA); $('chatin').placeholder = FFA ? 'Message everyone' : 'Message everyone (start with / for team only)'; this.pick = null; this.view = 'game'; $('menu').hidden = true; $('hud').hidden = false; this.close(); $('feed').innerHTML = $('alert').innerHTML = $('chat').innerHTML = ''; }
  // ------------------------------------------------ hud
  hud(S) {
    const me = S.me, inv = S.inv; $('clock').firstChild.textContent = S.time < 0 ? Math.ceil(-S.time) : clock(S.time); $('clock').lastChild.textContent = S.time < 0 ? 'to battle' : `wave in ${Math.ceil(30 - (S.time % 30))}s`;
    if (FFA) for (const p of S.info.values()) { const e = document.querySelector(`[data-q="${p.team}"]`), n = e.firstChild; if (n.textContent !== p.name) n.textContent = p.name; e.classList.toggle('gone', S.g[p.team][2] <= 0); e.classList.toggle('mine', p.team === S.myTeam); }
    for (let t = 0; t < S.g.length; t++) { const g = S.g[t], mx = S.max[t]; this.bars[t].g.forEach((el, i) => (el.style.transform = `scaleX(${g[i] / mx[i]})`)); this.bars[t].l.forEach((el, i) => (el.textContent = g[i] > 0 ? Math.ceil((g[i] / mx[i]) * 100) + '%' : i === 2 ? (FFA ? 'Fallen' : 'Destroyed') : 'Open')); }
    const hp = Math.max(0, me.hp); $('hp').firstChild.style.transform = `scaleX(${hp / 150})`; $('hp').lastChild.textContent = `${hp} / 150`; $('st').firstChild.style.transform = `scaleX(${me.stam / 100})`; $('st').classList.toggle('tired', !!me.tired);
    const val = { fe: inv.fe, au: inv.au, pe: inv.pe, ru: inv.ru }; for (const c in val) { const el = $('c-' + c), sp = el.lastChild; if (sp.textContent !== String(val[c])) { if (+sp.textContent < val[c]) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } sp.textContent = val[c]; } }
    const items = [[WEAPONS[inv.wep].id, ''], [inv.rng ? RANGED[inv.rng].id : null, inv.rng === 3 ? inv.con.bolts : inv.con.arrows], [inv.pick ? PICKS[inv.pick].id : null, ''], ['bomb', inv.con.bomb], ['wall', inv.con.wall], ['ladder', inv.con.ladder], ['haggis', inv.con.haggis]];
    items.forEach(([id, n], i) => { const el = $('sl' + (this.app.opt.hb.indexOf(i + 1) + 1)), has = id && (i < 3 || n > 0), img = el.firstChild, src = this.icons[id || ['', 'bow', 'pick1'][i]] || ''; if (img.dataset.k !== (id || '-' + i)) { img.src = src; img.dataset.k = id || '-' + i; } el.className = 'sl' + (S.slot === i + 1 ? ' on' : '') + (has ? '' : ' no'); el.children[2].textContent = has ? n : ''; el.children[3].style.transform = `scaleY(${S.slot === i + 1 ? S.cd : 0})`; });
    $('dead').classList.toggle('out', !!S.out); if (S.out) { const h = `You finished ${nth(S.out)}`, m = `Watching ${S.watching}. Click to switch, Esc to leave.`; if ($('dead').dataset.m !== h + m) { $('dead').dataset.m = h + m; $('dead').firstChild.textContent = h; $('dead').lastChild.innerHTML = m; } } else if ($('dead').dataset.m) { $('dead').dataset.m = ''; $('dead').firstChild.textContent = 'You have fallen'; }
    $('dead').hidden = me.alive || (FFA && !!this.app.S.over); if (!me.alive && !S.out) $('dead').lastChild.textContent = `${S.killer ? 'Slain by ' + S.killer + '. ' : ''}Back in the throne room in ${me.resp}`; $('vig').style.opacity = me.alive && !S.out ? Math.max(S.hurt, hp < 40 ? 0.45 + 0.15 * Math.sin(performance.now() / 250) : 0) : 0;
    const p = $('prompt'); if (p.dataset.k !== S.prompt) { p.dataset.k = S.prompt; p.innerHTML = S.prompt; }
  }
  bumpHit() { const c = $('cross'); c.classList.add('hit'); clearTimeout(this.ht); this.ht = setTimeout(() => c.classList.remove('hit'), 120); }
  feed(html, t) { const d = document.createElement('div'); d.className = 'f t' + pal(t); d.innerHTML = html; $('feed').appendChild(d); while ($('feed').children.length > 6) $('feed').firstChild.remove(); setTimeout(() => d.remove(), 7000); }
  alert(m, k = 'good', sub = '', T = 4200, team = -1) { const d = document.createElement('div'); d.className = k; if (team >= 0) d.style.color = css(team); d.textContent = m; if (sub) { const s = document.createElement('small'); s.textContent = sub; d.appendChild(s); } $('alert').appendChild(d); while ($('alert').children.length > 3) $('alert').firstChild.remove(); setTimeout(() => d.remove(), T); }
  toast(m) {
    const show = (text) => { $('toast').textContent = text; const e = document.querySelector('.shop .say'); if (e) e.textContent = text; };
    show(m); clearTimeout(this.tt); this.tt = setTimeout(() => show(''), 2600);
  }
  chat(o) { const d = document.createElement('div'); d.innerHTML = `<span style="color:${FFA ? css(o.team) : o.team ? '#8cc4ff' : '#ff958b'}">${esc(o.n)}${o.only && !FFA ? ' (team)' : ''}</span> ${esc(o.m)}`; $('chat').appendChild(d); while ($('chat').children.length > 7) $('chat').firstChild.remove(); setTimeout(() => d.remove(), 14000); }
  table(players, you) { return `<table><thead><tr><th>Player</th><th>Kills</th><th>Deaths</th><th>Minions</th><th>Siege damage</th><th>Isle treasure</th></tr></thead><tbody>${[...players].sort((a, b) => (FFA && (a.out || 1) - (b.out || 1)) || a.team - b.team || b.k - a.k).map((p) => `<tr class="t${pal(p.team)} ${p.id === you ? 'me' : ''}"><td>${esc(p.name)}${p.bot ? ' <small>bot</small>' : ''}${p.out ? ` <small>out, ${nth(p.out)}</small>` : ''}</td><td>${p.k}</td><td>${p.d}</td><td>${p.mk}</td><td>${p.gd}</td><td>${p.orbs}</td></tr>`).join('')}</tbody></table>`; }
  score(on, S) { const e = $('score'); e.hidden = !on; if (on) e.innerHTML = this.table(S.info.values(), S.you); }
  // ------------------------------------------------ modals
  show(k, html) { this.open = k; $('modal').hidden = false; $('modal').innerHTML = html; }
  chest() {
    const S = this.app.S, T = S.team, purse = S.inv, box = T.chest || { fe: 0, au: 0, pe: 0, ru: 0 }, f = document.activeElement?.dataset?.k, sc = document.querySelector('.box.chest')?.scrollTop || 0;
    const btn = (c, n, t, off, k) => `<button data-move="${c}" data-n="${n}" data-k="${k}" ${off ? 'disabled' : ''}>${t}</button>`, all = 1e6;
    const row = (c) => `<div class="ch"><div class="nm">${ic(c)}<b>${CUR[c].name}</b></div><div class="ct"><small>On you</small><strong>${purse[c]}</strong></div><div class="mv">${btn(c, 10, 'Store 10', !purse[c], c + 's')}${btn(c, all, 'Store all', !purse[c], c + 'S')}</div><div class="ct in"><small>In the chest</small><strong>${box[c]}</strong></div><div class="mv">${btn(c, -10, 'Take 10', !box[c], c + 't')}${btn(c, -all, 'Take all', !box[c], c + 'T')}</div></div>`;
    this.show('chest', `<div class="box chest panel"><div class="hd"><h2>Clan chest</h2><button data-act="close">Close</button></div><p>${FFA ? 'Yours alone' : 'Shared by your whole clan'} and safe when you fall. The merchant takes payment from it too, after what you carry.</p>${Object.keys(CUR).map(row).join('')}<div class="row"><button class="go" data-move="fe,au,pe,ru" data-n="${all}" data-k="sa" ${purse.fe + purse.au + purse.pe + purse.ru ? '' : 'disabled'}>Store everything I carry</button><button data-move="fe,au,pe,ru" data-n="-${all}" data-k="ta" ${box.fe + box.au + box.pe + box.ru ? '' : 'disabled'}>Take everything</button></div></div>`);
    if (f) document.querySelector(`[data-k="${f}"]`)?.focus({ preventScroll: true }); document.querySelector('.box.chest').scrollTop = sc;
  }
  close() { if (this.open === 'chest') this.app.net.send({ t: 'chest', open: 0 }); this.open = null; $('modal').hidden = true; $('modal').innerHTML = ''; }
  shop() {
    if (!this.app.S.playtest && this.tab === 'free') this.tab = 'gear';
    const S = this.app.S, inv = S.inv, T = S.team, box = T.chest || {}, purse = Object.fromEntries(Object.keys(CUR).map((c) => [c, inv[c] + (box[c] || 0)])); const old = document.querySelector('.goods'), sc = old && this.lt === this.tab ? old.scrollTop : 0; this.lt = this.tab;
    const price = (c) => Object.entries(c).map(([k, v]) => `<span title="${CUR[k].name}">${ic(k)}${v}</span>`).join(''), can = (c) => Object.entries(c).every(([k, v]) => purse[k] >= v);
    const card = (id, o, cost, note = '', cls = '', off = false) => `<button class="g ${cls} ${!off && cost && !can(cost) ? 'poor' : ''}" data-buy="${id}" ${off ? 'disabled' : ''}><img alt="" src="${this.icons[o.icon || id] || ''}"><div><b>${o.name}</b><p>${o.desc || ''}</p></div><div class="pr">${off ? '' : cost ? price(cost) : '<span class="free-price">Free</span>'}<em>${note}</em></div></button>`;
    let h = ''; const gear = (L, f) => L.map((o, i) => { if (!o || !o.cost) return ''; const own = inv[f] === i, better = (f === 'sh' || f === 'arm' || f === 'pick') && i < inv[f]; return card(o.id, o, o.cost, own ? 'Carried' : better ? 'Have better' : f === 'pick' && i > inv.pick + 1 ? 'Upgrade in order' : '', (own ? 'own ' : '') + (o.legendary ? 'leg' : ''), own || better); }).join('');
    if (this.tab === 'gear') h = gear(WEAPONS.map((o, i) => (i === 4 ? null : o)), 'wep') + gear(SHIELDS, 'sh') + gear(ARMORS, 'arm') + gear(PICKS, 'pick') + card('haggis', CONSUM.haggis, CONSUM.haggis.cost, `${inv.con.haggis}/5`);
    if (this.tab === 'tactics') h = gear(RANGED, 'rng') + ['arrows', 'bolts', 'bomb', 'wall', 'ladder'].map((k) => card(k, CONSUM[k], CONSUM[k].cost, `Have ${inv.con[k]}`)).join('');
    const up = (ks) => ks.map((k) => { const o = TEAMUP[k], l = T.up[k], mx = l >= o.cost.length; return card(k, mx || !o.levels ? o : { ...o, desc: o.levels[l] }, mx ? null : { [o.cur]: o.cost[l] }, mx ? 'Complete' : `Level ${l} of ${o.cost.length}`, mx ? 'own' : '', mx); }).join('');
    if (this.tab === 'team') h = up(['armor', 'damage', 'hearth', 'pillar', 'forge']); if (this.tab === 'minions') h = up(FFA ? ['mdmg', 'mhp'] : ['mdmg', 'mhp', 'mwave']);
    if (this.tab === 'siege') h = Object.entries(FFA ? SIEGE_FFA : SIEGE).map(([k, o]) => card(k, o, o.cost, FFA ? 'Choose who to send it to' : o.monster ? 'Alerts the enemy' : '')).join('');
    if (S.playtest && this.tab === 'free') {
      const level = T.up.pillar, max = TEAMUP.pillar.cost.length;
      h = `<div class="trial-note"><b>Playtest</b>Up to five monsters and siege engines combined.<span class="say" role="status">${esc($('toast').textContent)}</span></div>`;
      h += Object.entries(FFA ? FFA_TEST_UNITS : VERSUS_TEST_UNITS).map(([id, o]) => {
        const guard = o.item === 'pillar', full = guard && level >= max;
        const note = guard ? (full ? 'Fully upgraded' : `+1 per tower · ${level}/${max}`) : FFA ? 'Choose rival' : 'Send now';
        return card(id, o, null, note, 'trial', full);
      }).join('');
    }
    const pick = this.pick && shipment(this.pick);
    if (pick) h = this.targets(S, pick, !pick.cost || can(pick.cost));
    const tabs = { gear: 'Arms and armor', tactics: 'Tactics', team: 'Team blessings', minions: 'Minions', siege: 'Siege and monsters' };
    if (S.playtest) tabs.free = 'Free units';
    this.show('shop', `<div class="shop panel"><div class="hd"><h2>The merchant</h2>${Object.keys(purse).map((c) => `<div class="c" title="${CUR[c].name}: ${inv[c]} on you, ${box[c] || 0} in the clan chest">${ic(c)}<span>${purse[c]}</span>${box[c] ? `<small>${box[c]} in chest</small>` : ''}</div>`).join('')}<button data-act="close">Close</button></div><div class="tabs" role="tablist">${Object.entries(tabs).map(([k, v]) => `<button role="tab" data-tab="${k}" aria-selected="${k === this.tab}">${v}</button>`).join('')}</div><div class="goods ${pick ? 'pick' : ''}">${h}</div></div>`);
    const n = document.querySelector('.goods'); if (n) n.scrollTop = sc;
  }
  /** Free for all: who should this unit march on? Names in the colour of their castle. */
  targets(S, o, can) {
    const L = [...S.info.values()].filter((p) => p.team !== S.myTeam && !p.out && S.g[p.team][2] > 0).sort((a, b) => a.team - b.team), pc = (t, i) => Math.ceil(S.g[t][i] / S.max[t][i] * 100), st = (t, i, n) => `${n} ${pc(t, i) > 0 ? pc(t, i) + '%' : 'open'}`;
    return `<div class="send"><img alt="" src="${this.icons[o.icon || this.pick] || ''}"><h3>Send the ${o.name} to</h3><p>${can ? 'It goes by way of the crossroads, then on to the castle you choose.' : 'You cannot afford this yet.'}</p><div class="who">${L.map((p) => `<button data-to="${p.team}" style="--c:${css(p.team)}"><b>${esc(p.name)}</b><small>${st(p.team, 0, 'Front gate')}, ${st(p.team, 1, 'throne gate').toLowerCase()}</small></button>`).join('')}</div><button data-to="no">Back</button></div>`;
  }
  help() { const k = (a, b) => `<div>${a.split(' ').map((x) => `<kbd>${x}</kbd>`).join(' ')}</div><div>${b}</div>`; this.show('help', `<div class="box panel"><h2>How to play</h2><p style="margin-bottom:14px">Break the enemy's front gate, then the throne room gate, then the throne. Minions march on their own; you decide where the war turns.</p><div class="keys">${k('W A S D', 'Move')}${k('Shift', 'Sprint (uses stamina)')}${k('Space', 'Jump')}${k('Left-click', 'Attack or use item. With a blade, <b>F</b> is a heavy strike')}${k('Right-click', 'Raise shield. Raise it just before a blow lands to parry and stun. With Excalibur: leap')}${k('1 - 7', 'Choose weapon, bow, pickaxe, powder keg, barricade, ladder, haggis (or mouse wheel). Press Esc to put them in your own order')}${k('E', 'Trade at your merchant, open the clan chest, or hold to pull Excalibur')}${k('Tab', 'Scoreboard')}${k('Enter', 'Chat')}${k('Esc', 'Release mouse and menu')}</div>
    <p><b>Iron and gold</b> pile up at your forge; stand in the ring to collect them, then spend them or bank them. <b>Kelpie Pearls</b> (west isle, one every 30 seconds) buy blessings, minion upgrades and a better forge, which in time makes pearls and runes itself. <b>Cailleach Runes</b> (east isle, one every 45 seconds from 10:00) buy rams, catapults and monsters; the <b>Iron Giant</b> costs 500 iron in every mode. <b>Excalibur</b> rises in a stone on the cross road at 30:00: hold E for 10 seconds without being hurt to pull it. Now and then an isle surges without warning. You carry all four yourself, so bank them in the clan chest beside the merchant: if you die, they are lost. The merchant can spend straight from the chest.</p><p style="margin:10px 0 18px">Cannons shoot minions first, unless you hurt an enemy player within their range: then they turn on you and stay on you until you die or get away; the back pair's shots also burst. They only turn through the half-circle in front of them, so get behind one and it cannot hit you. Cross the bridge without warriors beside you and they will shoot you. When you fall, you lose all your gear except the pickaxe. Whoever struck you down takes your iron, gold, pearls and runes; killed by anything else, you drop them in a bag.</p><p style="margin:10px 0 18px"><b>Free for all:</b> four castles, one player each, and the last throne standing wins. Each wave is 9 warriors and 3 archers. They fight for the middle, then the survivors split up: 3 warriors and 1 archer were meant for each rival. Two isles grow pearls and two grow runes (from 5:00), and both isles of a kind surge together. You choose which player to send a siege engine or monster to. Rams and catapults cost gold, and the Cù-Sìth hunts troops unseen: rival players can neither see nor hurt it. Everything you send passes through the crossroads first.</p><p style="margin-bottom:18px"><b>Versus</b> and <b>Versus Playtest</b> allow one to four players per clan. Teams can be uneven. Use <b>Add bot</b> for one spot or <b>Fill with bots</b> for all open spots. Both playtest modes have a <b>Free units</b> tab at the merchant.</p><button data-act="close">Close</button></div>`); }
  /** Reorder the hotbar: drag one slot onto another, or pick two slots in turn (touch and keyboard). */
  hotbar(focus = -1) {
    const box = $('hb'), o = this.app.opt, inv = this.app.S?.inv || { wep: 0 }; if (!box) return; let from = -1, drag = null;
    const item = (n) => [WEAPONS[inv.wep], RANGED[inv.rng || 1], PICKS[inv.pick || 1]][n - 1] || { id: ['bomb', 'wall', 'ladder', 'haggis'][n - 4], name: CONSUM[['bomb', 'wall', 'ladder', 'haggis'][n - 4]]?.name };
    const swap = (a, b) => { const h = o.hb.slice(); [h[a], h[b]] = [h[b], h[a]]; this.app.setOpt('hb', h); this.hotbar(b); };
    box.innerHTML = o.hb.map((n, i) => `<button class="hs" data-i="${i}" aria-label="Key ${i + 1}: ${esc(item(n).name)}"><img alt="" draggable="false" src="${this.icons[item(n).id] || ''}"><u>${i + 1}</u></button>`).join('') + `<button class="rs" ${o.hb.every((n, i) => n === i + 1) ? 'disabled' : ''}>Reset</button>`;
    const S = [...box.querySelectorAll('.hs')], over = (e) => S.findIndex((s) => { const r = s.getBoundingClientRect(); return s !== drag?.el && e.clientX >= r.left - 4 && e.clientX <= r.right + 4 && e.clientY >= r.top - 14 && e.clientY <= r.bottom + 14; });
    const mark = (i) => S.forEach((s, k) => s.classList.toggle('to', k === i));
    S.forEach((el, i) => {
      el.onpointerdown = (e) => { if (e.button) return; drag = { el, x: e.clientX, y: e.clientY, moved: false }; el.setPointerCapture(e.pointerId); };
      el.onpointermove = (e) => { if (drag?.el !== el) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) < 6) return; drag.moved = true; el.classList.add('up'); el.style.transform = `translate(${dx}px,${dy}px) scale(1.08)`; mark(over(e)); };
      el.onpointerup = (e) => { if (drag?.el !== el) return; const t = drag.moved ? over(e) : -1, moved = drag.moved; drag = null; el.classList.remove('up'); el.style.transform = ''; mark(-1); if (moved) { el.dataset.skip = 1; setTimeout(() => delete el.dataset.skip, 0); if (t >= 0) swap(i, t); } };
      el.onpointercancel = () => { drag = null; el.classList.remove('up'); el.style.transform = ''; mark(-1); };
      el.onclick = () => { if (el.dataset.skip) return; if (from < 0) { from = i; el.classList.add('pick'); } else if (from === i) { from = -1; el.classList.remove('pick'); } else swap(from, i); };
    });
    box.querySelector('.rs').onclick = () => { this.app.setOpt('hb', [1, 2, 3, 4, 5, 6, 7]); this.hotbar(); };
    if (focus >= 0) S[focus].focus({ preventScroll: true });
  }
  settings(inGame) { const o = this.app.opt; this.show('settings', `<div class="box panel"><h2>${inGame ? 'Paused' : 'Settings'}</h2>${inGame ? '<p style="margin-bottom:14px">The battle goes on while this is open.</p>' : ''}<div class="hb"><b>Your hotbar</b><small>Drag an item onto another slot to swap them. Only you see this, and it stays for every match.</small><div id="hb"></div></div><div class="set"><label for="o-s">Mouse speed</label><input id="o-s" type="range" min="0.2" max="3" step="0.05" value="${o.sens}"><label for="o-v">Volume</label><input id="o-v" type="range" min="0" max="1" step="0.02" value="${o.vol}"><label for="o-q">Graphics</label><select id="o-q">${['Low', 'Medium', 'High'].map((n, i) => `<option value="${i}" ${o.q === i ? 'selected' : ''}>${n}</option>`).join('')}</select><label for="o-y">Invert look</label><input id="o-y" type="checkbox" ${o.inv ? 'checked' : ''} style="justify-self:start;width:20px;height:20px"></div><div class="row"><button class="go" data-act="close">${inGame ? 'Back to battle' : 'Done'}</button>${inGame ? '<button data-act="help">Controls</button><button data-act="quit">Leave match</button>' : ''}</div></div>`);
    for (const [id, k, f] of [['o-s', 'sens', Number], ['o-v', 'vol', Number], ['o-q', 'q', Number]]) $(id).addEventListener('input', (e) => this.app.setOpt(k, f(e.target.value))); $('o-y').addEventListener('change', (e) => this.app.setOpt('inv', e.target.checked)); this.hotbar(); }
  end(S, w) { const won = w === S.myTeam, me = S.info.get(S.you), held = [...S.info.values()].find((p) => p.team === w); this.show('end', `<div class="box end panel"><h2>${won ? 'Victory' : FFA ? `${nth(me?.out || S.out)} place` : 'Defeat'}</h2><p class="w">${FFA ? esc(held?.name || TEAM[pal(w)].name) : `${['Red', 'Blue'][w]} Clan`} holds the glen after ${clock(S.time)}.</p>${this.table(S.info.values(), S.you)}<div class="row" style="margin-top:18px;justify-content:center"><button class="go" data-act="lobby">Back to the muster</button><button data-act="quit">Leave</button></div></div>`); }
}
export function load(k) { try { return localStorage.getItem('cotg-' + k); } catch { return null; } }
export function save(k, v) { try { localStorage.setItem('cotg-' + k, v); } catch {} }
