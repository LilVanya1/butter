// 0.0.5b: auto-allocator comparison — profit allocator vs legacy vs manual equal split, strong bot.
//   npx tsx tests/lines-compare.ts [--seeds 12] [--diffs normal,hard] [--jobs 6]
/* eslint-disable @typescript-eslint/no-explicit-any */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as CT from '../src/sim/index.ts';
import { setLegacyAuto } from '../src/sim/production/auto.ts';
import { makeBot } from './bot.ts';

const arg = (k: string, d: string) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };

function game(diff: string, seed: number, mode: string) {
  setLegacyAuto(mode === 'legacy');
  const S: any = CT.newGame({ difficulty: diff, seed, histRivals: true, name: 'LCmp', founder: 'B' } as any);
  const act = makeBot(S, 'bot');
  let cash1990 = 0, cash1985 = 0;
  let lineDays = 0, usedDays = 0;
  while (!S.gameOver && CT.gameYear(S) < 2031) {
    if (S.day % 30 === 1) {
      act();
      if (mode === 'manual') {
        // human-like manual play: pin each chip to the lines its demand + contract quotas need
        const open = S.products.filter((p: any) => p.status === 'sale' || p.status === 'contract');
        open.forEach((p: any) => { p.lines = 0; });
        open.forEach((p: any) => {
          const q = S.contracts.active.filter((c: any) => c.status === 'active' && c.productId === p.id).reduce((a: number, c: any) => a + c.unitsTotal / c.durationDays, 0);
          const perLine = CT.perLineGood(p);
          if (perLine > 0) CT.dispatch(S, { t: 'lines', pid: p.id, v: Math.ceil(((p.status === 'sale' ? p.avgSales : 0) + q) / perLine) } as any);
        });
      }
    }
    CT.step(S, 1);
    if (S.day % 30 === 0) { const y = CT.gameYear(S); if (y === 1985) cash1985 = S.company.cash; if (y === 1990) cash1990 = S.company.cash; }
    lineDays += CT.linePool(S);
    usedDays += S.fab.used || 0;
  }
  const st = S.stats;
  const retailProfit = S.products.reduce((a: number, p: any) => a + (p.profit || 0), 0) - (st.contractProfit || 0);
  return {
    diff, seed, mode, reason: S.gameOver?.reason || 'running', score: Math.round(S.gameOver?.score || 0),
    contractRev: st.contractRevenue || 0, contractProfit: st.contractProfit || 0, retailProfit, util: usedDays / Math.max(1, lineDays),
    cash1985, cash1990, contractUnits: st.contractUnits || 0, totalRev: st.totalRevenue,
  };
}
type Res = ReturnType<typeof game>;

if (process.argv.includes('--worker')) {
  const [diff, mode, seeds] = [arg('diff', 'normal'), arg('mode', 'profit'), arg('seedlist', '1').split(',').map(Number)];
  for (const s of seeds) process.stdout.write(JSON.stringify(game(diff, s, mode)) + '\n');
  process.exit(0);
}

const nSeeds = +arg('seeds', '12');
const diffs = arg('diffs', 'normal,hard').split(',');
const modes = ['profit', 'legacy', 'manual'];
const seeds = Array.from({ length: nSeeds }, (_, i) => 1000 + i * 7919);
const tasks: { diff: string; mode: string; seeds: number[] }[] = [];
for (const d of diffs) for (const m of modes) for (let i = 0; i < seeds.length; i += 4) tasks.push({ diff: d, mode: m, seeds: seeds.slice(i, i + 4) });
const results: Res[] = [];
const self = fileURLToPath(import.meta.url);
function run(tk: (typeof tasks)[number]): Promise<void> {
  return new Promise((res, rej) => {
    const p = spawn(process.execPath, [...process.execArgv, self, '--worker', '--diff', tk.diff, '--mode', tk.mode, '--seedlist', tk.seeds.join(',')], { stdio: ['ignore', 'pipe', 'inherit'] });
    let buf = '';
    p.stdout.on('data', (d) => { buf += d; });
    p.on('exit', (c) => { if (c) return rej(new Error('worker ' + c)); buf.trim().split('\n').forEach((l) => l && results.push(JSON.parse(l))); process.stderr.write('.'); res(); });
  });
}
(async () => {
  const q = tasks.slice();
  await Promise.all(Array.from({ length: +arg('jobs', '6') }, async () => { while (q.length) await run(q.shift()!); }));
  const med = (a: number[]) => { const s = a.slice().sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0; };
  const mil = (x: number) => (x / 1e6).toFixed(0) + 'M';
  const lines = [`# Auto line allocator comparison (strong bot, ${nSeeds} seeds)`, '', '| difficulty | allocator | survive | median score | vs legacy | line utilisation | contract revenue | contract profit | retail profit | contract share of profit | cash 1985 | cash 1990 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  for (const d of diffs) {
    const base = med(results.filter((r) => r.diff === d && r.mode === 'legacy').map((r) => r.score));
    for (const m of modes) {
      const R = results.filter((r) => r.diff === d && r.mode === m);
      const sc = med(R.map((r) => r.score));
      const cp = med(R.map((r) => r.contractProfit)), rp = med(R.map((r) => r.retailProfit));
      lines.push(`| ${d} | ${m} | ${R.filter((r) => r.reason === 'end').length}/${R.length} | ${sc.toLocaleString('en')} | ${((sc / base - 1) * 100).toFixed(1)}% | ${(med(R.map((r) => r.util)) * 100).toFixed(0)}% | ${mil(med(R.map((r) => r.contractRev)))} | ${mil(cp)} | ${mil(rp)} | ${(cp / Math.max(1, cp + rp) * 100).toFixed(1)}% | ${mil(med(R.map((r) => r.cash1985)))} | ${mil(med(R.map((r) => r.cash1990)))} |`);
    }
  }
  const out = lines.join('\n');
  console.log('\n' + out);
  writeFileSync(fileURLToPath(new URL('./lines-report', import.meta.url)) + '.md', out + '\n');
})();
