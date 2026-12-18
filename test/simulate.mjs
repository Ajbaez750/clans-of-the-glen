// Plays whole bot-only matches at full speed, for balance checks. Usage: npm run simulate -- [size] [matches]
import { Game } from '../server/game.js';
const size = +process.argv[2] || 2, n = +process.argv[3] || 5;
for (let r = 0; r < n; r++) {
  const g = new Game(size), log = []; let id = 1, summons = 0; for (const t of [0, 1]) for (let i = 0; i < size; i++) g.addPlayer(id++, 'Bot ' + id, t, true);
  while (!g.over && g.time < 60 * 60) { g.step(); for (const e of g.ev) { if (e.e === 'down') log.push(`${(g.time / 60).toFixed(0)}m ${['Red', 'Blue'][e.team]} lost ${e.k}${e.k === 'gate' ? ' ' + (e.idx + 1) : ''}`); if (e.e === 'summon') summons++; } g.ev.length = 0; }
  console.log(`${size}v${size}:`, g.over ? ['Red', 'Blue'][g.over.winner] + ' won' : 'no winner', 'at', (g.time / 60).toFixed(1), 'min |', summons, 'summons |', log.join(', '));
}
