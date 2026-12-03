import { describe, expect, it } from 'vitest';
import { FOUNDERS } from '../../src/data/founders';
import { STR } from '../../src/i18n/dict';
import { replay } from '../../src/sim/commands';
import { loanLimit } from '../../src/sim/economy/books';
import { lineCost } from '../../src/sim/economy/fab';
import { deserialize, serialize } from '../../src/sim/save/codec';
import { step } from '../../src/sim/tick/day';
import { newGame } from '../../src/sim/tick/new-game';

describe('founder archetypes (0.0.5b)', () => {
  it('classic and missing trait are the neutral reference', () => {
    const a = newGame({ seed: 5 });
    const b = newGame({ seed: 5, trait: 'classic' });
    expect(a.company.trait).toBeUndefined();
    expect(b.company.cash).toBe(a.company.cash);
    expect(b.fab.lines).toBe(a.fab.lines);
    expect(loanLimit(b)).toBe(loanLimit(a));
  });

  it('each archetype has at least one upside and one downside, and texts in ru and en', () => {
    for (const f of FOUNDERS) {
      for (const k of ['', '_who', '_pro', '_con']) {
        const v = (STR as Record<string, readonly string[]>)['fnd_' + f.id + k];
        expect(v?.[0], f.id + k).toBeTruthy();
        expect(v?.[1], f.id + k).toBeTruthy();
      }
    }
  });

  it('start effects apply', () => {
    const base = newGame({ seed: 5 });
    const fab = newGame({ seed: 5, trait: 'fab_master' });
    expect(fab.fab.lines).toBe(base.fab.lines + 1);
    expect(fab.company.cash).toBeLessThan(base.company.cash);
    expect(lineCost(fab)).toBeLessThan(lineCost(base));
    const shark = newGame({ seed: 5, trait: 'deal_shark' });
    expect(shark.company.brand).toBeGreaterThan(base.company.brand);
    expect(loanLimit(shark)).toBeGreaterThan(loanLimit(base));
  });

  it('survives save round-trip and replay; unknown trait is ignored', () => {
    const S = newGame({ seed: 9, trait: 'architect' });
    step(S, 40);
    const R = deserialize(serialize(S));
    expect(R.company.trait).toBe('architect');
    expect(replay(S.setup!, S.log!, 40).company.cash).toBe(S.company.cash);
    expect(newGame({ seed: 9, trait: 'nope' }).company.trait).toBeUndefined();
  });

  it('old save without trait loads as classic', () => {
    const S = newGame({ seed: 3 });
    const j = JSON.parse(serialize(S));
    delete j.state.company.trait;
    delete j.state.setup.trait;
    expect(deserialize(j).company.trait).toBeUndefined();
  });
});
