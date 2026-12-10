// 0.0.3b batch balance runner: seeds × difficulties × bot strategies → markdown + CSV (tests/balance-report.md / .csv).
//   npm run balance                      20 seeds, easy/normal/hard, strong/oracle/rusher/follower/novice/naive
//   npm run balance -- --seeds 5 --modes bot,naive --diffs normal
// Workers run in parallel child processes (--jobs, default 4); each game is fully deterministic.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as CT from '../src/sim/index.ts';
import { SEGMENTS, segShare } from '../src/data/segments.ts';
import { makeBot, type BotMode } from './bot.ts';

const arg = (k: string, d: string) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const DECADES: [number, number][] = [[1971, 1980], [1980, 1990], [1990, 2000], [2000, 2010], [2010, 2020], [2020, 2031]];

function game(diff: string, seed: number, mode: BotMode) {
  const S: any = CT.newGame({ difficulty: diff, seed, histRivals: true, name: 'BalCo', founder: 'Bot' } as any);
  const act = makeBot(S, mode);
  const t0 = Date.now();
  const dec = DECADES.map(() => ({ rd: 0, rev: 0, res: 0 }));
  let ly = 0, era = 0, eraN = 0, era2 = 0, era2N = 0, minCash = Infinity, wonIbn = false;
  const staffAt: Record<number, number> = {};
  const done: Record<string, number> = {};
  let rd0 = 0, rev0 = 0, rdAcc = 0, rdLast = 0, rs0 = 0;
  const RD = ['research', 'staff', 'lab', 'design', 'license', 'severance'];
  while (!S.gameOver && CT.gameYear(S) < 2031) {
    if (S.day % 30 === 1) act();
    CT.step(S, 1);
    const cur = RD.reduce((a, k) => a + (S.month.expense[k] || 0), 0);
    if (cur < rdLast) rdAcc += rdLast;
    rdLast = cur;
    const yf = CT.yearFrac(S.day);
    minCash = Math.min(minCash, S.company.cash);
    if (!wonIbn && [...(S.contracts?.active || []), ...(S.contracts?.history || [])].some((x: any) => x.templateId === 'ibn_pc_1980')) wonIbn = true;
    for (const j of Object.keys(S.rnd?.done || {})) if (done[j] === undefined) done[j] = yf;
    const y = CT.gameYear(S);
    if (y !== ly) {
      const di = DECADES.findIndex(([a, b]) => y - 1 >= a && y - 1 < b);
      const rd = rdAcc + rdLast, rev = S.stats.totalRevenue;
      if (di >= 0) { dec[di].rd += rd - rd0; dec[di].rev += rev - rev0; dec[di].res += S.stats.researchSpent - rs0; }
      rd0 = rd; rev0 = rev; rs0 = S.stats.researchSpent;
      const sh = S.lastShares || {};
      let all = 0; for (const sg of SEGMENTS) all += ((sh[sg.id] || {}).you || 0) * segShare(sg.id, y - 1);
      if (y - 1 >= 1990 && y - 1 <= 1998) { era += all; eraN++; }
      if (y - 1 >= 2013 && y - 1 <= 2025) { era2 += all; era2N++; }
      if (y % 10 === 0) staffAt[y] = Math.round(S.rnd?.staff || 0);
      ly = y;
    }
  }
    const go = S.gameOver || {};
  const cs = S.contracts || { clients: {}, history: [], active: [] };
  const wonContracts = Object.values(cs.clients || {}).reduce((sum: number, cl: any) => sum + (cl.won || 0), 0);
  return {
    diff, seed, mode, reason: go.reason || 'running', score: Math.round(go.score || 0), endYear: +CT.yearFrac(S.day).toFixed(2),
    share9098: eraN ? era / eraN : 0, share1325: era2N ? era2 / era2N : 0, wonIbn, wonContracts,
    rdPct: dec.map((d) => (d.rev > 0 ? d.rd / d.rev : null)), resPct: dec.map((d) => (d.rev > 0 ? d.res / d.rev : null)), staffAt, done, ms: Date.now() - t0, minCash,
  };
}

type Res = ReturnType<typeof game>;

if (process.argv.includes('--worker')) {
  const [diff, mode, seeds] = [arg('diff', 'normal'), arg('mode', 'bot') as BotMode, arg('seedlist', '1').split(',').map(Number)];
  for (const s of seeds) process.stdout.write(JSON.stringify(game(diff, s, mode)) + '\n');
  process.exit(0);
}

const nSeeds = +arg('seeds', '20');
const diffs = arg('diffs', 'easy,normal,hard').split(',');
const modes = arg('modes', 'bot,fabless_pro,oracle,rusher,follower,novice,naive').split(',');
const jobs = +arg('jobs', '6');
const seeds = Array.from({ length: nSeeds }, (_, i) => 1000 + i * 7919);
const tasks: { diff: string; mode: string; seeds: number[] }[] = [];
for (const d of diffs) for (const m of modes) for (let i = 0; i < seeds.length; i += 5) tasks.push({ diff: d, mode: m, seeds: seeds.slice(i, i + 5) });
const results: Res[] = [];
const self = fileURLToPath(import.meta.url);
const t0 = Date.now();

function runTask(tk: (typeof tasks)[number]): Promise<void> {
  return new Promise((res, rej) => {
    const p = spawn(process.execPath, [...process.execArgv, self, '--worker', '--diff', tk.diff, '--mode', tk.mode, '--seedlist', tk.seeds.join(',')], { stdio: ['ignore', 'pipe', 'inherit'] });
    let buf = '';
    p.stdout.on('data', (d) => { buf += d; });
    p.on('exit', (c) => { if (c) return rej(new Error('worker ' + c)); buf.trim().split('\n').forEach((l) => l && results.push(JSON.parse(l))); process.stderr.write('.'); res(); });
  });
}

(async () => {
  const q = tasks.slice();
  await Promise.all(Array.from({ length: jobs }, async () => { while (q.length) await runTask(q.shift()!); }));
  const med = (a: number[]) => { const s = a.slice().sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0; };
  const pc = (x: number) => (x * 100).toFixed(0) + '%';
  const lines: string[] = [];
  lines.push(`# Balance report (${nSeeds} seeds, ${((Date.now() - t0) / 1000).toFixed(0)} s)`, '');
  lines.push('| difficulty | strategy | survive 2030 | bankrupt (median year) | median score | share 1990–98 | share 2013–25 | R&D (research + design) % revenue by decade (70s/80s/90s/00s/10s/20s) | research only % revenue | staff 1990/2000/2020 | ms/game |');
  lines.push('|---|---|---|---|---|---|---|---|---|---|---|');
  const csv = ['diff,mode,seed,reason,score,endYear,share9098,share1325,' + DECADES.map(([a]) => 'rd' + a).join(',') + ',ms'];
  for (const d of diffs) for (const m of modes) {
    const R = results.filter((r) => r.diff === d && r.mode === m);
    R.forEach((r) => csv.push([r.diff, r.mode, r.seed, r.reason, r.score, r.endYear, r.share9098.toFixed(3), r.share1325.toFixed(3), ...r.rdPct.map((x) => (x === null ? '' : x.toFixed(3))), r.ms].join(',')));
    const surv = R.filter((r) => r.reason === 'end').length;
    const bk = R.filter((r) => r.reason === 'bankrupt');
    const rd = DECADES.map((_, i) => { const v = R.map((r) => r.rdPct[i]).filter((x): x is number => x !== null); return v.length ? pc(med(v)) : '—'; }).join(' / ');
    const rs = DECADES.map((_, i) => { const v = R.map((r) => r.resPct[i]).filter((x): x is number => x !== null); return v.length ? pc(med(v)) : '—'; }).join(' / ');
    const st = [1990, 2000, 2020].map((y) => { const v = R.map((r) => r.staffAt[y]).filter((x) => x !== undefined); return v.length ? med(v) : '—'; }).join(' / ');
    lines.push(`| ${d} | ${m} | ${surv}/${R.length} | ${bk.length ? bk.length + ' (' + med(bk.map((r) => r.endYear)).toFixed(1) + ')' : '0'} | ${Math.round(med(R.map((r) => r.score))).toLocaleString('en')} | ${pc(med(R.map((r) => r.share9098)))} | ${pc(med(R.map((r) => r.share1325)))} | ${rd} | ${rs} | ${st} | ${Math.round(med(R.map((r) => r.ms)))} |`);
  }
  // timeline: strong bot, median completion between the historical start H and the first shipping chip:
  // window [H − 0.5, max(ship, H + 1.5) + 0.5]
  const strong = results.filter((r) => r.mode === 'bot' && r.diff === 'normal');
  if (strong.length) {
    let ok = 0, tot = 0, far = 0;
    const bad: string[] = [];
    for (const cat of CT.TECH_CATS) for (const it of CT.TECH_LISTS[cat]) {
      const k = cat + ':' + it.id;
      const v = strong.map((r) => r.done[k]).filter((x) => x !== undefined);
      if (!v.length || it.year <= 1971 || it.id === 'SOI' || it.id === 'risc' || it.id === 'deeppipe') continue;
      const ship = it.ship ?? it.year + 1, m = med(v);
      tot++;
      if (m >= it.year - 0.5 && m <= Math.max(ship, it.year + 1.5) + 0.5) ok++; else bad.push(`${k} ${m.toFixed(1)} (ship ${ship})`);
      if (Math.abs(m - ship) > 3) far++;
    }
    lines.push('', `Timeline (strong, normal): ${ok}/${tot} techs (${pc(ok / Math.max(1, tot))}) ready in [H − 0.5, max(ship, H + 1.5) + 0.5]; ${far} more than 3 years off.`);
    if (bad.length) lines.push('', 'Outside the window: ' + bad.join('; '));
    const ibnWins = strong.filter((r) => r.wonIbn).length;
    const medContracts = med(strong.map((r) => r.wonContracts));
    const noviceSurv = diffs.map((df) => `${df}:${results.filter((r) => r.diff === df && r.mode === 'novice' && r.reason === 'end').length}/${nSeeds}`).join(', ');
    const hardFollowerSurv = results.filter((r) => r.diff === 'hard' && r.mode === 'follower' && r.reason === 'end').length;
    const strongSurv = diffs.map((df) => `${df}:${results.filter((r) => r.diff === df && r.mode === 'bot' && r.reason === 'end').length}/${nSeeds}`).join(', ');
    const fablessSurv = diffs.map((df) => `${df}:${results.filter((r) => r.diff === df && r.mode === 'fabless_pro' && r.reason === 'end').length}/${nSeeds}`).join(', ');
    const normMedStrong = med(strong.map((r) => r.score));
    const normMedOracle = med(results.filter((r) => r.diff === 'normal' && r.mode === 'oracle').map((r) => r.score));
    const normMedFabless = med(results.filter((r) => r.diff === 'normal' && r.mode === 'fabless_pro').map((r) => r.score));
    lines.push(
      '',
      '## ROADMAP 0.0.4b §8 Acceptance Metrics',
      `- strong survival: ${strongSurv}`,
      `- fabless_pro survival: ${fablessSurv} (median score ${Math.round(normMedFabless).toLocaleString('en')} vs strong ${Math.round(normMedStrong).toLocaleString('en')})`,
      `- follower hard survival: ${hardFollowerSurv}/${nSeeds}`,
      `- novice (sensible newcomer, UI-only moves) survival: ${noviceSurv}`,
      `- oracle vs strong median score (normal): ${Math.round(normMedOracle).toLocaleString('en')} vs ${Math.round(normMedStrong).toLocaleString('en')} (${(normMedOracle / Math.max(1, normMedStrong)).toFixed(2)}×)`,
      `- IBN PC 1980 contract wins (strong, normal): ${ibnWins}/${strong.length} · median contracts completed/active: ${medContracts}`,
    );
  }
  const out = lines.join('\n');
  console.log('\n' + out);
  const base = fileURLToPath(new URL('./balance-report', import.meta.url));
  writeFileSync(base + '.md', out + '\n');
  writeFileSync(base + '.csv', csv.join('\n') + '\n');
})();
