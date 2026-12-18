// npm run verify:deep — optional full audit (see TESTING.md). Runs everything, in this order, and stops at the first red step:
//   verify (lint, types, sim baselines, unit/UI/scenario/regress tests, dependency checks, build, e2e)
//   coverage with the model-based fuzz at FC_RUNS=200, parallel bot fuzz at scale (monkey/chaos/seeker/dealer/strong),
//   seeker/dealer-vs-strong exploit check, visual baselines, Stryker mutation testing.
// Flags: --bots-only (nightly scale and exploit checks only), --quick (smaller fuzz, no mutation), --no-mutation, --no-visual.  Works on Windows and Linux.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { cpus } from 'node:os';

const args = new Set(process.argv.slice(2));
const botsOnly = args.has('--bots-only');
const quick = args.has('--quick');
const jobs = String(Math.max(2, Math.min(8, cpus().length)));
const t0 = Date.now();
const done = [];
function run(name, cmd, env = {}) {
  const t = Date.now();
  console.log(`\n=== ${name}: ${cmd}`);
  const r = spawnSync(cmd, { shell: true, stdio: 'inherit', env: { ...process.env, ...env } });
  const s = Math.round((Date.now() - t) / 1000);
  done.push(`${r.status === 0 ? 'ok  ' : 'FAIL'} ${name} (${s}s)`);
  if (r.status !== 0) { console.log('\n' + done.join('\n')); console.error(`\nverify:deep FAILED at "${name}"`); process.exit(1); }
}
const scale = (policy, seeds, until, diff, warm) => run(`fuzz ${policy} ×${seeds} ${diff} warm ${warm || '-'} → ${until}`,
  `npx tsx tests/deep/scale.ts ${policy} ${seeds} ${until} ${diff} ${jobs} 1 ${warm || 0}`);
const median = (policy, diff, until, warm) => JSON.parse(readFileSync(`tests/deep/out/${policy}-${diff}-${until}-w${warm}.json`, 'utf8')).summary.medianScore;

if (!botsOnly) run('verify', 'npm run verify');
if (!botsOnly) run('coverage + model fuzz', 'npx vitest run --coverage', { FC_RUNS: quick ? '60' : '200' });
const k = quick ? 0.25 : 1;
scale('monkey', Math.round(600 * k), 2000, 'normal', 0);
scale('chaos', Math.round(160 * k), 2030, 'normal', 1985);
scale('monkey', Math.round(160 * k), 2025, 'hard', 1995);
scale('seeker', Math.round(40 * k), 2030, 'normal', 0);
scale('dealer', Math.round(40 * k), 2030, 'normal', 0);
scale('strong', Math.round(40 * k), 2030, 'normal', 0);
const ms = median('seeker', 'normal', 2030, 0), mg = median('strong', 'normal', 2030, 0), md = median('dealer', 'normal', 2030, 0);
console.log(`\nexploit check: seeker median ${ms}, contract dealer median ${md} vs strong median ${mg}`);
if (ms > mg) { console.error('seeker (exploit-hunting bot) beats the strong bot: an exploit is open'); process.exit(1); }
if (md > mg) { console.error('dealer (contract exploit bot) beats the strong bot: a contract exploit is open'); process.exit(1); }
done.push(`ok   exploit check (seeker ${ms}, dealer ${md} < strong ${mg})`);
if (!botsOnly && !args.has('--no-visual')) run('visual baselines', 'npm run e2e:visual');
if (!botsOnly && !quick && !args.has('--no-mutation')) run('mutation (Stryker)', 'npx stryker run');
console.log('\n' + done.join('\n'));
console.log(`\n${botsOnly ? 'Bots' : 'verify:deep'} GREEN in ${Math.round((Date.now() - t0) / 60000)} min`);
