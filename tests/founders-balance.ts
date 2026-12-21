// Strong bot × founder × difficulty. Full reports go to tests/, filtered runs to reports/.
//   npm run balance:founders [-- --seeds 20 --diffs normal,hard --jobs 6]
/* eslint-disable @typescript-eslint/no-explicit-any */
import { writeFileSync } from 'node:fs';
import { runBalance } from './balance-runner.ts';
import * as CT from '../src/sim/index.ts';
import { makeBot } from './bot.ts';


function game(diff: string, seed: number, trait: string) {
  const S: any = CT.newGame({ difficulty: diff, seed, histRivals: true, name: 'BalCo', founder: 'Bot', trait } as any);
  const act = makeBot(S, 'bot');
  while (!S.gameOver && CT.gameYear(S) < 2031) {
    if (S.day % 30 === 1) act();
    CT.step(S, 1);
  }
  const go = S.gameOver || {};
  return { diff, seed, trait, reason: go.reason || 'running', score: Math.round(go.score), endYear: +CT.yearFrac(S.day).toFixed(2) };
}

const batch = await runBalance(import.meta.url, 'trait', game);
if (batch) {
  const { nSeeds, diffs, choices: traits, results } = batch;
  const med = (a: number[]) => { const s = a.slice().sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0; };
  const lines = [`# Founder archetype balance (strong bot, ${nSeeds} seeds)`, '', '| difficulty | archetype | survive 2030 | bankrupt | median score | vs classic | mean score |', '|---|---|---|---|---|---|---|'];
  for (const d of diffs) {
    const base = med(results.filter((r) => r.diff === d && r.trait === 'classic').map((r) => r.score));
    for (const t of traits) {
      const R = results.filter((r) => r.diff === d && r.trait === t);
      const m = med(R.map((r) => r.score));
      const mean = R.reduce((a, r) => a + r.score, 0) / Math.max(1, R.length);
      lines.push(`| ${d} | ${t} | ${R.filter((r) => r.reason === 'end').length}/${R.length} | ${R.filter((r) => r.reason === 'bankrupt').length} | ${m.toLocaleString('en')} | ${base ? (m / base * 100 - 100 >= 0 ? '+' : '') + (m / base * 100 - 100).toFixed(1) + '%' : '—'} | ${Math.round(mean).toLocaleString('en')} |`);
    }
  }
  const out = lines.join('\n');
  console.log('\n' + out);
  console.log('Report:', batch.base + '.md');
  writeFileSync(batch.base + '.md', out + '\n');
}
