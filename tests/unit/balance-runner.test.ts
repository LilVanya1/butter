import { describe, expect, it } from 'vitest';
import { balanceOptions, checkBatch } from '../balance-runner.ts';

describe('balance reports', () => {
  it('keeps the nightly paths and matrix when only concurrency changes', () => {
    const normal = balanceOptions('mode', ['--jobs', '4']);
    const founders = balanceOptions('trait', []);
    expect(normal.report).toBe('./balance-report');
    expect(normal.jobs).toBe(4);
    expect(normal.nSeeds * normal.diffs.length * normal.choices.length).toBe(420);
    expect(founders.report).toBe('./founders-report');
    expect(founders.nSeeds * founders.diffs.length * founders.choices.length).toBe(280);
  });

  it('isolates short and nonstandard runs from the tracked reports', () => {
    for (const args of [['--diffs', 'normal'], ['--seeds', '1'], ['--modes', 'default,passive']]) {
      expect(balanceOptions('mode', args).report).toBe('../reports/balance-report');
    }
    expect(balanceOptions('trait', ['--traits', 'classic']).report).toBe('../reports/founders-report');
  });

  it.each([
    ['--jobs', '0'], ['--seeds', '0'], ['--seeds', '1.2'], ['--jobs', 'NaN'],
    ['--diffs', 'normal,normal'], ['--modes', 'bot,'], ['--modes', 'bto'], ['--traits', 'classic'],
  ])('rejects invalid arguments %s %s', (flag, value) => {
    expect(() => balanceOptions('mode', [flag, value])).toThrow();
  });
});

describe('balance worker output', () => {
  const task = { diff: 'normal', choice: 'bot', seeds: [1000, 8919] };
  const first = { diff: 'normal', mode: 'bot', seed: 1000, score: 100, endYear: 2030, reason: 'end' };
  const second = { ...first, seed: 8919, endYear: 1985.5, reason: 'bankrupt', score: 0 };
  const lines = (...rows: unknown[]) => rows.map((row) => JSON.stringify(row)).join('\r\n') + '\r\n';

  it('counts completed games and legitimate bankruptcies', () => {
    expect(checkBatch(lines(first, second), 'mode', task)).toEqual([first, second]);
    const founder = { ...first, trait: 'classic' };
    expect(checkBatch(lines(founder), 'trait', { ...task, choice: 'classic', seeds: [1000] })).toEqual([founder]);
  });

  it('rejects missing, extra, duplicate or truncated rows', () => {
    for (const output of ['', lines(first), lines(first, second, first), lines(first, first), lines(first) + '{']) {
      expect(() => checkBatch(output, 'mode', task)).toThrow();
    }
  });

  it.each([
    { mode: 'oracle' }, { diff: 'easy' }, { seed: 999 }, { reason: 'running' },
    { score: Number.NaN }, { endYear: null }, { endYear: 1980 },
  ])('rejects mismatched or invalid games %j', (change) => {
    expect(() => checkBatch(lines({ ...first, ...change }, second), 'mode', task)).toThrow(/Invalid balance result/);
  });
});
