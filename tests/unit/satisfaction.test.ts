// 0.0.5b user satisfaction: consumer chips only, bounded 0..100, rises with perf per dollar / era level / fair price,
// falls with heat and recalls; word of mouth moves the brand and the chip's demand a little, both ways.
import { describe, expect, it } from 'vitest';
import * as CT from '../../src/sim/index';
import { CONSUMER_SEGS, consumerSegOf, eraFrontier, satDemandMult, satisfactionMonthly, satParts, satScore } from '../../src/sim/market/satisfaction';
import type { GameState, Product } from '../../src/types/state';
import { makeBot } from '../bot';
import { segById } from '../../src/data/lookup';

function played(economy: 1 | 2, until = 1984): GameState {
  const S = CT.newGame({ difficulty: 'normal', seed: 12345, histRivals: true, name: 'S', founder: 'S', economy });
  const act = makeBot(S as never, 'bot' as never);
  while (CT.gameYear(S) < until) { if (S.day % 30 === 1) act(); CT.step(S, 1); }
  return S;
}

describe.each([1, 2] as const)('user satisfaction, economy %i', economy => {
  const S = played(economy);
  const yf = CT.gameYf(S);
  const p0 = S.products.find((p) => p.status === 'sale' && p.sat !== undefined) as Product;

  it('rates the bot’s consumer chips within 0..100 and builds a company history', () => {
    expect(p0).toBeDefined();
    for (const p of S.products) if (p.sat !== undefined) { expect(p.sat).toBeGreaterThanOrEqual(0); expect(p.sat).toBeLessThanOrEqual(100); expect(CONSUMER_SEGS).toContain(p.satSeg); }
    expect(S.sat?.v).toBeGreaterThan(0);
    expect(S.sat?.hist.length).toBeGreaterThan(24);
  });

  it('only consumer demand counts: an embedded / server chip gets no rating', () => {
    expect(consumerSegOf({ segWant: { emb: 900, low: 100 } } as unknown as Product)).toBeUndefined();
    expect(consumerSegOf({ segWant: { server: 10, high: 30, mid: 5 } } as unknown as Product)).toBe('high');
    expect(consumerSegOf({ segWant: {} } as unknown as Product)).toBeUndefined();
  });

  it('cheaper for the same chip → better value and fairness; a recall zeroes reliability', () => {
    const seg = 'mid';
    // value is relative to rivals' perf per dollar, fair to the class price: check each where it is not saturated
    const a = satParts(S, p0, seg, yf, p0.price * 3);
    const b = satParts(S, p0, seg, yf, p0.price * 1.5);
    expect(b.value).toBeGreaterThan(a.value);
    const anchor = CT.segAnchor(segById(seg), yf);
    // The first surviving chip under economy 2 is old enough for both prices
    // to hit zero. Keep the historical case and also check a class-average CPU.
    const ref = economy === 1 ? p0 : { ...p0, perf: eraFrontier(yf) * segById(seg).perfRel };
    const fair = (multiple: number) => satParts(S, ref, seg, yf, anchor * multiple).fair;
    expect(fair(2)).toBeGreaterThan(fair(4));
    if (economy === 2) expect([fair(1), fair(2), fair(4)]).toEqual([50, 20, 0]);
    expect(satScore(b, seg)).toBeGreaterThan(satScore(a, seg));
    expect(satParts(S, { ...p0, status: 'recalled' }, seg, yf).rel).toBe(0);
    for (const x of [a, b]) for (const v of Object.values(x)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); }
  });

  it('laptops and phones care about power: a hot, hungry chip scores lower there than on a desktop', () => {
    const hot = { ...p0, power: 200, temp: 95 };
    expect(satParts(S, hot, 'laptop', yf).heat).toBeLessThan(satParts(S, hot, 'mid', yf).heat);
    expect(satParts(S, hot, 'mid', yf).heat).toBeLessThan(satParts(S, p0, 'mid', yf).heat + 1);
  });

  it('word of mouth: ±12 % demand at most, neutral before reviews', () => {
    expect(satDemandMult({ sat: undefined })).toBe(1);
    expect(satDemandMult({ sat: 50 })).toBe(1);
    expect(satDemandMult({ sat: 100 })).toBeCloseTo(1.12);
    expect(satDemandMult({ sat: 0 })).toBeCloseTo(0.88);
  });

  it('happy users lift the brand, unhappy ones lower it (bounded per month)', () => {
    const brandAfter = (price: number) => {
      const X = CT.deserialize(CT.serialize(S)) as GameState;
      if (X.contracts) X.contracts.active = [];
      for (const p of X.products) { delete p.sat; if (p.status === 'sale') { p.price = p.price * price; p.monthSold = Math.max(1000, p.monthSold); p.segWant = { mid: 1 }; } }
      const b0 = X.company.brand;
      satisfactionMonthly(X, yf);
      return X.company.brand - b0;
    };
    const cheap = brandAfter(0.25), dear = brandAfter(8);
    expect(cheap).toBeGreaterThan(0);
    expect(dear).toBeLessThan(0);
    expect(Math.abs(cheap)).toBeLessThanOrEqual(0.5 + 1e-9);
    expect(Math.abs(dear)).toBeLessThanOrEqual(0.5 + 1e-9);
  });
});
