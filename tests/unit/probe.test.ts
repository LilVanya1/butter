import { describe, expect, it } from 'vitest';
import { runProbe } from '../probe';

describe('agent playtest probe & multi-era invariants', () => {
  it('runs a clean 1971 start, accepts commands, steps, and validates replay', () => {
    const { report } = runProbe({
      seed: 77,
      diff: 'easy',
      cmds: [
        { t: 'research', cat: 'node', id: '6um' },
        { t: 'rdBudget', v: 25_000 },
      ],
      stepDays: 45,
    });
    expect(report.year).toBe(1971);
    expect(report.day).toBe(45);
    expect(report.cmdResults).toEqual([{ ok: true }, { ok: true }]);
    expect(report.rnd.active).toContain('node:6um');
    expect(report.replayMatch).toBe(true);
  });

  it('plays through 1985 DRAM crisis, 1995 x86 era, and 2020 modern era with sane invariants', () => {
    const e85 = runProbe({ seed: 12345, diff: 'normal', untilYear: 1986, bot: 'bot' }).report;
    expect(e85.gameOver).toBeNull();
    expect(e85.cash).toBeGreaterThan(0);
    expect(e85.products.length).toBeGreaterThan(0);
    expect(e85.overallShare).toBeGreaterThan(0);
    expect(e85.replayMatch).toBe(true);

    const e95 = runProbe({ seed: 12345, diff: 'normal', untilYear: 1996, bot: 'bot' }).report;
    expect(e95.gameOver).toBeNull();
    expect(e95.valuation).toBeGreaterThan(e85.valuation);
    // single-day snapshot of the mix-weighted share; 0.0.5b contract repricing moved it 0.28 → 0.16 while cumulative units stayed within 4 %
    expect(e95.overallShare).toBeGreaterThan(0.12);

    const e20 = runProbe({ seed: 12345, diff: 'normal', untilYear: 2021, bot: 'bot' }).report;
    expect(e20.gameOver).toBeNull();
    expect(Number.isFinite(e20.cash)).toBe(true);
    expect(e20.fab.waferSize).toBeGreaterThanOrEqual(200);
    expect(e20.activeRivals.length).toBeGreaterThan(0);
  }, 180_000);

  it('loads a 0.0.3b save, drops the pending joke scandal, and keeps playing', () => {
    const { report } = runProbe({
      savePath: 'tests/fixtures/save-0.0.3b-incident-1990.json',
      cmds: [{ t: 'incident', c: 'keychain' }],
      stepDays: 30,
    });
    expect(report.fun.incident).toBeNull();
    expect(report.cmdResults[0].ok).toBe(true);
    expect(Number.isFinite(report.cash)).toBe(true);
    expect(report.day).toBeGreaterThan(0);
  });
});
