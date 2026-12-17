// CLI: npx tsx tests/deep/run.ts <policy> <fromSeed> <count> [untilYear] [difficulty] → JSON lines on stdout.
import { runGame } from './harness.ts';
import type { Policy } from './policies.ts';
const [policy = 'monkey', from = '1', count = '10', until = '2000', diff = 'normal', saveEvery = '365', warm = '0'] = process.argv.slice(2);
for (let s = +from; s < +from + +count; s++) {
  const r = runGame({ dynamicMarket: process.env.CT_DYNAMIC_MARKET !== '0', seed: s, policy: policy as Policy, untilYear: +until, difficulty: diff as 'normal', saveEvery: +saveEvery, warmYear: +warm || undefined });
  process.stdout.write(JSON.stringify(r) + '\n');
}
