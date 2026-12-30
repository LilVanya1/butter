import { expect, it } from 'vitest';
import { dealContribution, retailScore, volumeFactor } from '../budget';

it('reserves the 28% volume discount for slow-moving stock', () => {
  expect(volumeFactor(0, 0)).toBe(1);
  expect(volumeFactor(15, 1)).toBe(1);
  expect(volumeFactor(75, 2)).toBeCloseTo(.86);
  expect(volumeFactor(60, 1)).toBeCloseTo(.72);
  expect(volumeFactor(60, 0)).toBeCloseTo(.72);
  expect(volumeFactor(0, 5, .15)).toBe(1);
  expect(volumeFactor(120, 2, .15)).toBeCloseTo(.85);
});

const bid = {
  kind: 'fixed' as const, unitsTotal: 100, durationDays: 730, maxNreShare: .2,
  req: { minPerf: 1, maxPower: 5, maxTemp: 80, maxPrice: 40 },
};

it('charges the maker for uncovered development even when the bidder asks for more', () => {
  expect(dealContribution(bid, 10, 12, 300, .5)).toBeCloseTo(-40);
  expect(dealContribution(bid, 10, 12)).toBeCloseTo(200);
  expect(dealContribution({...bid, priceDown: .2}, 10, 12)).toBeCloseTo(-40);
});

it('accounts for screening and the price ceiling on cost-plus offers', () => {
  const tender = {...bid, kind: 'cost_plus' as const, qualCost: 25, costPlusMargin: .1};
  expect(dealContribution(tender, 10, 200)).toBeCloseTo(350);
  expect(dealContribution(tender, 16, 200)).toBeCloseTo(-100);
});

it.each(['volume_value','industrial_stock'] as const)('values useful speed but caps overdesign for %s', mode => {
  const value = (perf:number,cost:number)=>retailScore(mode,perf,cost,100,200);
  expect(value(80, 14)).toBeGreaterThan(value(40, 10));
  expect(value(300, 30)).toBeLessThan(value(120, 10));
});
