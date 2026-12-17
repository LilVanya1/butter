// Parallel deep run: npx tsx tests/deep/scale.ts <policy> <seeds> [untilYear] [difficulty] [jobs]
// Spawns workers over seed ranges, aggregates violations by rule, saves failing seeds to tests/regress/found-*.json.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
const [policy = 'monkey', seeds = '200', until = '2000', diff = 'normal', jobsArg, fromArg = '1', warm = '0'] = process.argv.slice(2);
const jobs = +(jobsArg || Math.max(1, cpus().length));
const N = +seeds, from = +fromArg;
const per = Math.ceil(N / jobs);
const rows: any[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
const t0 = Date.now();
await Promise.all(Array.from({ length: jobs }, (_, j) => new Promise<void>((res, reject) => {
  const a = from + j * per, n = Math.min(per, from + N - a);
  if (n <= 0) return res();
  const ch = spawn(process.execPath, [...process.execArgv, 'tests/deep/run.ts', policy, String(a), String(n), until, diff, '365', warm], { stdio: ['ignore', 'pipe', 'inherit'] });
  let buf = '';
  ch.stdout.on('data', (d) => { buf += d; let i: number; while ((i = buf.indexOf('\n')) >= 0) { rows.push(JSON.parse(buf.slice(0, i))); buf = buf.slice(i + 1); } });
  ch.on('error', reject);
  ch.on('close', code => code === 0 ? res() : reject(new Error('Worker failed: ' + code)));
})));
if (rows.length !== N) throw new Error('Incomplete run: ' + rows.length + '/' + N);
const byRule: Record<string, { n: number; seeds: number[]; msg: string }> = {};
for (const r of rows) for (const v of r.violations) { const b = (byRule[v.rule] ||= { n: 0, seeds: [], msg: `${v.msg} (day ${v.day})` }); b.n++; if (b.seeds.length < 8) b.seeds.push(r.seed); }
const days = rows.reduce((a, r) => a + r.days, 0);
const cmds = rows.reduce((a, r) => a + r.commands, 0);
const ends: Record<string, number> = {};
for (const r of rows) ends[r.end] = (ends[r.end] || 0) + 1;
const scores = rows.map((r) => r.score).sort((a, b) => a - b);
const dynamicMarket = process.env.CT_DYNAMIC_MARKET !== '0';
const summary = { dynamicMarket, policy, warm: +warm, difficulty: diff, until: +until, games: rows.length, simDays: days, commands: cmds, failing: rows.filter((r) => r.violations.length).length, ends, medianScore: scores[Math.floor(scores.length / 2)] || 0, seconds: Math.round((Date.now() - t0) / 1000), byRule };
console.log(JSON.stringify(summary, null, 1));
mkdirSync('tests/deep/out', { recursive: true });
writeFileSync(`tests/deep/out/${policy}-${diff}-${until}-w${warm}.json`, JSON.stringify({ summary, rows: rows.map(({ violations, ...r }) => ({ ...r, v: violations.slice(0, 2) })) }));
// every failing seed becomes a replayable fixture (tests/deep/regress.test.ts re-runs it until the bug is fixed)
mkdirSync('tests/regress', { recursive: true });
for (const r of rows.filter((x) => x.violations.length)) {
  writeFileSync(`tests/regress/found-${policy}-${diff}-w${warm}-s${r.seed}.json`, JSON.stringify({ kind: 'runGame', dynamicMarket, seed: r.seed, policy, difficulty: diff, warmYear: +warm || undefined, untilYear: r.year + 1, saveEvery: 365, rule: r.violations[0].rule, msg: r.violations[0].msg, day: r.violations[0].day }, null, 1));
}
if (summary.failing) process.exitCode = 1;
