// Read-only game runs. The existing balance report and the player's saves are never written.
import { gameYear, newGame, step } from '../src/sim';
import { makeBot } from './bot';

const strategies = ['bot', 'fabless_pro', 'novice'] as const;
const selected = process.argv[2];
if (selected && !strategies.some(mode => mode === selected)) throw new Error('Expected bot, fabless_pro or novice');

for (const mode of strategies) {
  if (selected && selected !== mode) continue;
  for (const seed of [1000, 8919, 16838]) {
    for (const dynamicMarket of [false, true]) {
      const state = newGame({ seed, name: 'BalCo', founder: 'Bot', histRivals: true, dynamicMarket, difficulty: 'normal' });
      const act = makeBot(state, mode);
      const milestones: string[] = [];
      let year = 0;
      while (!state.gameOver && gameYear(state) < 2031) {
        if (state.day % 30 === 1) act();
        step(state, 1);
        const current = gameYear(state);
        if (current !== year && [1984, 2002, 2020, 2030].includes(current)) {
          milestones.push(current + '=' + state.fab.lines);
        }
        year = current;
      }
      if (!state.gameOver) throw new Error('Unfinished run');
      console.log([mode, seed, dynamicMarket ? 'dynamic' : 'classic', state.gameOver.reason,
        Math.round(state.gameOver.score), state.foundry?.bizModel, milestones.join(' ')].join(','));
    }
  }
}
