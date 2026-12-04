// 0.0.5b contract price model: reference price, buyer ceiling, slider band/step, own-retail cap, cost-plus and price-down.
import { describe, expect, it } from 'vitest';
import * as CT from '../../src/sim/index';
import { COST_PLUS_FEE_MAX, PRICE_REFS } from '../../src/data/contract-prices';
import { HIST_TENDERS } from '../../src/data/contracts';
import { histPricing, marketComparable, priceStep, repriceLegacyTenders, toUsd2026 } from '../../src/sim/contracts/pricing';
import type { ActiveContract, Tender } from '../../src/types/contracts';

const req = { minPerf: 1, maxPower: 5, maxTemp: 90, maxPrice: 21.6 };
const t = (over: Partial<Tender> = {}) => ({ refPrice: 20, req: { ...req }, kind: 'fixed', clientId: 'ibn', ...over }) as unknown as Tender;
const game = (year = 1980) => CT.newGame({ difficulty: 'normal', seed: 7, histRivals: true, name: 'T', founder: 'T', startYear: year } as never);

describe('contract price band', () => {
  it('ceiling = ref × slack, floor 60 %, fine step', () => {
    const b = CT.priceBand(t());
    expect(b.ref).toBe(20);
    expect(b.ceil).toBeCloseTo(21.6);
    expect(b.floor).toBeCloseTo(12);
    expect(b.step).toBe(0.1);
    expect(b.step / b.ref).toBeLessThanOrEqual(0.01);
    for (const r of [0.3, 7, 99, 1234, 250_000]) { const s = priceStep(r); expect(s).toBeGreaterThanOrEqual(r * 0.005 - 1e-9); expect(s).toBeLessThanOrEqual(Math.max(0.01, r * 0.025)); }
  });

  it('snaps any input into the band; NaN / Infinity / negatives never escape', () => {
    for (const p of [Number.NaN, Number.POSITIVE_INFINITY, -5, 0, 1e12, 13.333, 21.59]) {
      const v = CT.snapBidPrice(t(), p);
      expect(Number.isFinite(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(12 - 1e-9);
      expect(v).toBeLessThanOrEqual(21.6 + 1e-9);
    }
    expect(CT.snapBidPrice(t(), Number.NaN)).toBe(20);
    expect(CT.snapBidPrice(t(), 1e12)).toBeCloseTo(21.6);
  });

  it('price score is bounded and centred on the reference', () => {
    expect(CT.priceScoreOf(t(), 20)).toBe(1);
    expect(CT.priceScoreOf(t(), 1)).toBe(1.3);
    expect(CT.priceScoreOf(t(), 1e9)).toBe(0.7);
  });

  it('own retail at its recent low caps the OEM price; a one-day spike does not lift it', () => {
    const S = game();
    S.rivals.forEach((r) => { r.products = []; });
    const p = { id: 999, status: 'sale', price: 10, listLow: 10, perf: 5, power: 2 } as never;
    S.products.push(p);
    const b = CT.bidBand(S, t());
    expect(b.ceil).toBeLessThanOrEqual(10 * 1.08 + 0.1);
    (p as { price: number }).price = 500; // spike without listLow catching up
    expect(CT.bidBand(S, t()).ceil).toBeCloseTo(b.ceil);
    expect(CT.bidBand(S, t({ kind: 'semi_custom' })).ceil).toBeCloseTo(21.6); // custom silicon has no market equivalent
  });

  it('no retail price trick can lift the cap above the tender ceiling', () => {
    const S = game();
    for (const price of [0.5, 10, 1e6, Number.NaN]) {
      S.products = [{ id: 999, status: 'sale', price, listLow: undefined, perf: 5, power: 2 } as never];
      const b = CT.bidBand(S, t());
      expect(b.ceil).toBeLessThanOrEqual(21.6 + 1e-9);
      expect(b.floor).toBeLessThanOrEqual(b.ceil);
      expect(Number.isFinite(CT.snapBid(S, t(), 1e12))).toBe(true);
    }
  });

  it('cost-plus: fee ≤ 15 %, qualification cost passes through, never above the ceiling', () => {
    const cp = { costPlusMargin: 0.9, qualCost: 1000, req: { ...req, maxPrice: 5000 } };
    expect(CT.costPlusFee(cp)).toBe(COST_PLUS_FEE_MAX);
    expect(CT.costPlusPrice(cp, 100)).toBeCloseTo(1100 * 1.15);
    expect(CT.costPlusPrice({ ...cp, req: { ...req, maxPrice: 900 } }, 100)).toBe(900);
    expect(CT.costPlusPrice(cp, -50)).toBeCloseTo(1000 * 1.15);
  });

  it('long-term agreements step the price down yearly from first delivery', () => {
    const c = { kind: 'fixed', unitPrice: 100, priceDown: 0.2, devDeadlineDay: 1000 } as ActiveContract;
    expect(CT.contractPriceNow(c, 5, 900)).toBe(100);
    expect(CT.contractPriceNow(c, 5, 1365)).toBeCloseTo(80);
    expect(CT.contractPriceNow({ ...c, priceDown: 9 }, 5, 1365)).toBeCloseTo(50);
  });
});

describe('historical reference prices', () => {
  it('every tender is priced from its source and stays within sane 2026-$ bounds', () => {
    const S = game(1971);
    for (const h of HIST_TENDERS) {
      const p = histPricing(S, h.id, h.clientId, h.req, h.kind, h.yearOpen);
      const pr = PRICE_REFS[h.id];
      expect(p.refPrice, h.id).toBeGreaterThan(0);
      expect(p.maxPrice, h.id).toBeGreaterThanOrEqual(p.refPrice);
      expect(p.maxPrice, h.id).toBeLessThanOrEqual(p.refPrice * 1.5 + 1);
      if (h.kind !== 'cost_plus') expect(p.refPrice, h.id).toBeLessThanOrEqual(toUsd2026(pr.usd, pr.year) + 0.01);
      if (h.kind === 'cost_plus') expect(h.costPlusMargin ?? 0.1, h.id).toBeLessThanOrEqual(COST_PLUS_FEE_MAX);
    }
  });

  it('IBM PC 8088: $8 in 1981 → ≈ $28 in 2026 $', () => {
    expect(toUsd2026(8, 1981)).toBeGreaterThan(22);
    expect(toUsd2026(8, 1981)).toBeLessThan(32);
  });

  it('legacy open tenders from old saves are repriced into the band on load', () => {
    const S = game(1990);
    CT.step(S, 200);
    const open = S.contracts?.tenders.filter((x) => x.status === 'open') || [];
    for (const x of open) { delete x.refPrice; x.req.maxPrice *= 8; }
    repriceLegacyTenders(S);
    for (const x of open) {
      expect(x.refPrice).toBeGreaterThan(0);
      expect(x.req.maxPrice).toBeLessThanOrEqual((x.refPrice || 0) * 1.51);
    }
    expect(marketComparable(S, { ...req, minPerf: 1e12 })).toBeUndefined();
  });
});
