import { execFile } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { FOUNDERS } from '../src/data/founders.ts';
import { END_YEAR, START_YEAR } from '../src/data/meta.ts';
import type { BotMode } from './bot.ts';

const execute = promisify(execFile);
const difficulties = ['easy', 'normal', 'hard'];
const modes = ['bot', 'fabless_pro', 'oracle', 'rusher', 'follower', 'novice', 'naive'] satisfies BotMode[];
const traits = FOUNDERS.map((f) => f.id);
type Key = 'mode' | 'trait';
type Task = { diff: string; choice: string; seeds: number[] };

function positive(name: string, value: string) {
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new Error('--' + name + ' requires a positive integer');
  }
  return Number(value);
}

function selection(name: string, value: string, allowed: string[]) {
  const list = value.split(',');
  if (new Set(list).size !== list.length || list.some((item) => !allowed.includes(item))) {
    throw new Error('--' + name + ' requires unique values from ' + allowed.join(','));
  }
  return list;
}

export function balanceOptions(key: Key, args: string[]) {
  const defaults = key === 'mode' ? modes : traits;
  const defaultDiffs = key === 'mode' ? difficulties : ['normal', 'hard'];
  const name = key + 's';
  const { values } = parseArgs({ args, options: {
    seeds: { type: 'string' }, jobs: { type: 'string' }, diffs: { type: 'string' }, [name]: { type: 'string' },
  } });
  const nSeeds = positive('seeds', String(values.seeds ?? '20'));
  const jobs = positive('jobs', String(values.jobs ?? '6'));
  const diffs = selection('diffs', String(values.diffs ?? defaultDiffs.join(',')), difficulties);
  const choices = selection(name, String(values[name] ?? defaults.join(',')), key === 'mode' ? [...modes, 'default', 'passive'] : traits);
  // Only the canonical matrix can replace the checked-in reports used by nightly CI.
  const complete = nSeeds === 20 && diffs.join() === defaultDiffs.join() && choices.join() === defaults.join();
  const report = (complete ? './' : '../reports/') + (key === 'mode' ? 'balance-report' : 'founders-report');
  return { nSeeds, jobs, diffs, choices, complete, report };
}

export function checkBatch<T>(stdout: string, key: Key, task: Task): T[] {
  const label = [task.diff, task.choice, task.seeds.join(',')].join('/');
  const lines = stdout.trim().split('\n').filter(Boolean);
  if (lines.length !== task.seeds.length) throw new Error('Incomplete balance batch ' + label);
  return lines.map((line, i) => {
    const row = JSON.parse(line);
    if (row?.diff !== task.diff || row[key] !== task.choice || row.seed !== task.seeds[i]
        || !Number.isFinite(row.score) || !Number.isFinite(row.endYear)
        || row.endYear < START_YEAR || row.endYear > END_YEAR
        || !(row.reason === 'bankrupt' || (row.reason === 'end' && row.endYear === END_YEAR))) {
      throw new Error('Invalid balance result ' + label + ' at seed ' + task.seeds[i]);
    }
    return row;
  });
}

export async function runBalance<T>(url: string, key: Key, game: (diff: string, seed: number, choice: string) => T) {
  const args = process.argv.slice(2);
  if (args[0] === '--worker') {
    const [, diff, choice, seeds] = args;
    for (const seed of seeds.split(',')) process.stdout.write(JSON.stringify(game(diff, Number(seed), choice)) + '\n');
    return;
  }
  const options = balanceOptions(key, args);
  const seeds = Array.from({ length: options.nSeeds }, (_, i) => 1000 + i * 7919);
  const tasks: Task[] = [];
  for (const diff of options.diffs) for (const choice of options.choices) {
    for (let i = 0; i < seeds.length; i += 5) tasks.push({ diff, choice, seeds: seeds.slice(i, i + 5) });
  }
  const batches: T[][] = [];
  const controller = new AbortController();
  let next = 0;
  async function work() {
    while (next < tasks.length && !controller.signal.aborted) {
      const index = next++;
      const task = tasks[index];
      const argv = [...process.execArgv, fileURLToPath(url), '--worker', task.diff, task.choice, task.seeds.join(',')];
      const { stdout } = await execute(process.execPath, argv, { windowsHide: true, signal: controller.signal });
      batches[index] = checkBatch<T>(stdout, key, task);
      process.stderr.write('.');
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.min(options.jobs, tasks.length) }, work));
  } catch (error) {
    controller.abort();
    throw error;
  }
  const base = fileURLToPath(new URL(options.report, url));
  if (!options.complete) mkdirSync(new URL('../reports/', url), { recursive: true });
  return { ...options, results: batches.flat(), base };
}
