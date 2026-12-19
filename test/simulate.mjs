// Plays whole bot-only matches at full speed, for balance checks. Usage: npm run simulate -- [size or ffa] [matches]
import { Game } from '../server/game.js';
import { FreeForAll } from '../server/ffa.js';
const ffa = process.argv[2] === 'ffa', size = ffa ? 1 : +process.argv[2] || 2, names = ffa ? ['Purple', 'Green', 'Orange', 'Yellow'] : ['Red', 'Blue'], n = +process.argv[3] || 5;
for (let r = 0; r < n; r++) {
  const g = ffa ? new FreeForAll() : new Game(size), log = []; let id = 1, summons = 0; for (let t = 0; t < names.length; t++) for (let i = 0; i < size; i++) g.addPlayer(id++, 'Bot ' + id, t, true);
  while (!g.over && g.time < 60 * 60) { g.step(); for (const e of g.ev) { if (e.e === 'down') log.push(`${(g.time / 60).toFixed(0)}m ${names[e.team]} lost ${e.k}${e.k === 'gate' ? ' ' + (e.idx + 1) : ''}`); if (e.e === 'summon') summons++; } g.ev.length = 0; }
  console.log(ffa ? 'free for all:' : `${size}v${size}:`, g.over ? names[g.over.winner] + ' won' : 'no winner', 'at', (g.time / 60).toFixed(1), 'min |', summons, 'summons |', log.join(', '));
}
