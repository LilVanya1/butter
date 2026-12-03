// 0.0.5b founder archetype balance: strong bot × archetype × difficulty × seeds → tests/founders-report.md
//   npm run balance:founders [-- --seeds 20 --diffs normal,hard --jobs 6]
/* eslint-disable @typescript-eslint/no-explicit-any */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as CT from '../src/sim/index.ts';
import { FOUNDERS } from '../src/data/founders.ts';
import { makeBot } from './bot.ts';

const arg = (k: string, d: string) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };

function game(diff: string, seed: number, trait: string) {
  const S: any = CT.newGame({ difficulty: diff, seed, histRivals: true, name: 'BalCo', founder: 'Bot', trait } as any);
  const act = makeBot(S, 'bot');
  while (!S.gameOver && CT.gameYear(S) < 2031) {
    if (S.day % 30 === 1) act();
    CT.step(S, 1);
  }
  const go = S.gameOver || {};
  return { diff, seed, trait, reason: go.reason || 'running', score: Math.round(go.score || 0), endYear: +CT.yearFrac(S.day).toFixed(2) };
}
type Res = ReturnType<typeof game>;

if (process.argv.includes('--worker')) {
  const [diff, trait, seeds] = [arg('diff', 'normal'), arg('trait', 'classic'), arg('seedlist', '1').split(',').map(Number)];
  for (const s of seeds) process.stdout.write(JSON.stringify(game(diff, s, trait)) + '\n');
  process.exit(0);
}

const nSeeds = +arg('seeds', '20');
const diffs = arg('diffs', 'normal,hard').split(',');
const traits = arg('traits', FOUNDERS.map((f) => f.id).join(',')).split(',');
const jobs = +arg('jobs', '6');
const seeds = Array.from({ length: nSeeds }, (_, i) => 1000 + i * 7919);
const tasks: { diff: string; trait: string; seeds: number[] }[] = [];
for (const d of diffs) for (const t of traits) for (let i = 0; i < seeds.length; i += 5) tasks.push({ diff: d, trait: t, seeds: seeds.slice(i, i + 5) });
const results: Res[] = [];
const self = fileURLToPath(import.meta.url);

function run(tk: (typeof tasks)[number]): Promise<void> {
  return new Promise((res, rej) => {
    const p = spawn(process.execPath, [...process.execArgv, self, '--worker', '--diff', tk.diff, '--trait', tk.trait, '--seedlist', tk.seeds.join(',')], { stdio: ['ignore', 'pipe', 'inherit'] });
    let buf = '';
    p.stdout.on('data', (d) => { buf += d; });
    p.on('exit', (c) => { if (c) return rej(new Error('worker ' + c)); buf.trim().split('\n').forEach((l) => l && results.push(JSON.parse(l))); process.stderr.write('.'); res(); });
  });
}

(async () => {
  const q = tasks.slice();
  await Promise.all(Array.from({ length: jobs }, async () => { while (q.length) await run(q.shift()!); }));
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
  writeFileSync(fileURLToPath(new URL('./founders-report', import.meta.url)) + '.md', out + '\n');
})();
