import { describe, expect, it } from 'vitest';
import { SEGMENTS } from '../../src/data/segments';
import { attract, attractParts, segDemand } from '../../src/sim/market/demand';
import { marketDay } from '../../src/sim/market/day';
import { monthEnd } from '../../src/sim/tick/month';
import { bestPrice, estimateDemand, optimalPrice } from '../../src/sim/market/price';
import { newGame } from '../../src/sim/tick/new-game';
import { dispatch } from '../../src/sim/commands';
import { evalDesign } from '../../src/sim/design/eval';
import { defaultSpec } from '../../src/sim/design/defaults';
import { specOfferFactors } from '../../src/sim/market/offers';
import type { Product } from '../../src/types/state';

function makeProduct(S: ReturnType<typeof newGame>, price = 400): Product {
  const spec = defaultSpec(S);
  return {
    id: S.nextId++, name: 'TestCPU', brand: '', spec, perf: 0.25, power: 1.5, temp: 45, ipc: 0.15,
    transistors: 3000, yield: 0.85, unitCost: 40, dpw: 200, waferCost: 1400, atp: 15,
    price, lines: 0, status: 'sale', stock: 10000, launch: S.day, sold: 0, revenue: 0, profit: 0,
    pop: 1, rep: 1, avgSales: 50, noSaleDays: 0, seg: {}, peakShare: 0, heatLevel: 0, incidents: 0,
    rdCost: 1e6, monthSold: 0, invWarn: false,
  };
}

describe('market demand, pricing, and daily clearing', () => {
  it('protects the margin of similar models without double-counting the chip being repriced', () => {
    const S = newGame({ seed: 1, dynamicMarket: true });
    const p = makeProduct(S, 120);
    const sibling = makeProduct(S, 120);
    S.products.push(sibling);
    const quote = optimalPrice(S, p);
    S.products.push(p);
    expect(bestPrice(S, p)).toBeCloseTo(quote, 6);
    sibling.unitCost = sibling.price;
    expect(bestPrice(S, p)).toBeLessThan(quote);
    sibling.perf = p.perf * 3;
    const differentTier = bestPrice(S, p);
    sibling.unitCost = 40;
    expect(bestPrice(S, p)).toBe(differentTier);
  });

  it('does not turn a stockout into positive word of mouth on the dynamic market', () => {
    const exposure = (sold: number, marketRules: 1 | 2) => {
      const S = newGame({ seed: 1, dynamicMarket: true, marketRules });
      const p = makeProduct(S);
      p.seg.low = 0.8;
      p.monthSold = sold;
      p.stock = 0;
      S.products.push(p);
      monthEnd(S, { y: 1971, m: 1 });
      return p.pop;
    };
    expect(exposure(0, 2)).toBeLessThan(1);
    expect(exposure(750, 2)).toBeCloseTo(1.05);
    expect(exposure(1500, 2)).toBe(exposure(0, 1));
    expect(exposure(3000, 2)).toBe(exposure(1500, 2));
  });

  it('attractParts reflects over-spec cap, heat penalty, and x86 emb dampening', () => {
    const low = SEGMENTS.find((s) => s.id === 'low')!;
    const high = SEGMENTS.find((s) => s.id === 'high')!;
    const emb = SEGMENTS.find((s) => s.id === 'emb')!;

    const base = { perf: 1, price: 200, power: 5, temp: 50, brand: 30, age: 0, x86: 2 };
    const overLow = attractParts(low, { ...base, perf: 50 }, 1985);
    const overHigh = attractParts(high, { ...base, perf: 50 }, 1985);
    expect(overLow.perf).toBeLessThan(overHigh.perf);

    const cool = attractParts(high, base, 1985);
    const hot = attractParts(high, { ...base, temp: 120 }, 1985);
    expect(hot.heat).toBeLessThan(cool.heat);
    expect(hot.total).toBeLessThan(cool.total);

    const xMid = attractParts(SEGMENTS.find((s) => s.id === 'mid')!, base, 1985);
    const xEmb = attractParts(emb, base, 1985);
    expect(xMid.x86).toBe(2);
    expect(xEmb.x86).toBeCloseTo(1.3, 6);

    const weakEmb = attract(emb, { ...base, perf: 1e-6, emb: 1.5 }, 1985);
    expect(weakEmb).toBeGreaterThan(0);
  });

  it('world demand events scale segDemand multiplicatively', () => {
    const S = newGame({ difficulty: 'normal', seed: 1, histRivals: false, name: 'Co', founder: 'F' });
    const high = SEGMENTS.find((s) => s.id === 'high')!;
    const d0 = segDemand(S, high, 1980);
    S.events.push({ id: 'boom', end: 9999, mult: { all: 0.5, high: 2 } });
    const d1 = segDemand(S, high, 1980);
    expect(d1).toBeCloseTo(d0, 6);
    S.events = [{ id: 'boom2', end: 9999, mult: { all: 2 } }];
    expect(segDemand(S, high, 1980)).toBeCloseTo(d0 * 2, 6);
  });

  it('marketDay respects stock caps, royalties, cannibalization, and rival capacity', () => {
    const S = newGame({ difficulty: 'normal', seed: 2, histRivals: false, name: 'Co', founder: 'F' });
    const p1 = makeProduct(S, 300);
    p1.stock = 5;
    S.products.push(p1);
    S.x86 = { fired: ['ibnpc'], licensed: true, route: 'second', royalty: 0.06, share: 0.6, lost: [], failed: [], legalDays: 0 };
    S.rnd = { staff: 10, target: 10, queue: [], done: {}, royalties: [{ key: 'pkg:PLCC', pct: 0.04, until: S.day + 100, from: 'lic' }] };

    const cash0 = S.company.cash;
    marketDay(S, 1975);
    expect(p1.sold).toBeLessThanOrEqual(5);
    expect(p1.stock).toBeGreaterThanOrEqual(0);
    expect(S.month.expense.royalty).toBeCloseTo(p1.sold * p1.price * 0.1, 4);
    expect(S.company.cash).toBeCloseTo(cash0 + p1.sold * p1.price * 0.9, 4);

    // Cannibalization: launching an identical second chip reduces per-chip want
    const S2 = newGame({ difficulty: 'normal', seed: 2, histRivals: false, name: 'Co', founder: 'F' });
    const solo = makeProduct(S2, 300);
    const estSolo = estimateDemand(S2, solo);
    S2.products.push(solo);
    const clone = makeProduct(S2, 300);
    const estWithSelf = estimateDemand(S2, clone);
    expect(estWithSelf).toBeLessThan(estSolo);
  });

  it('optimalPrice and bestPrice stay profitable above unitCost', () => {
    const S = newGame({ difficulty: 'normal', seed: 3, histRivals: true, name: 'Co', founder: 'F' });
    const p = makeProduct(S, 400);
    const opt = optimalPrice(S, { perf: p.perf, power: p.power, temp: p.temp, unitCost: p.unitCost, spec: p.spec });
    const bp = bestPrice(S, p);
    expect(Number.isFinite(opt)).toBe(true);
    expect(opt).toBeGreaterThan(p.unitCost * 1.14);
    expect(bp).toBeGreaterThan(p.unitCost * 1.14);
    expect(dispatch(S, { t: 'rdBudget', v: 0 }).ok).toBe(true);
  });

  it('estimateDemand and optimalPrice account for cooling cost, thermal limits, and platform fit across coolers', () => {
    const S = newGame({ difficulty: 'normal', seed: 11, histRivals: true, name: 'CoolCo', founder: 'F' });
    // Even in 1973 when temp < 85 °C on passive/box/tower, cooler TCO ($0/$10/$42) and chassis fit must shift demand & price
    const optFor = (cooling: 'passive' | 'box' | 'tower') => {
      const spec = { ...defaultSpec(S), cooling };
      const e = evalDesign(spec, 1973, 50.8);
      return {
        cooling,
        e,
        factors: specOfferFactors(S, spec, -1, 1973),
        sug: optimalPrice(S, { perf: e.perf, power: e.power, temp: e.temp, unitCost: e.unitCost, spec }),
        dem: estimateDemand(S, { perf: e.perf, price: 95, power: e.power, temp: e.temp, id: -1, spec }),
      };
    };
    const pPass = optFor('passive');
    const pBox = optFor('box');
    const pTower = optFor('tower');

    expect(pPass.factors.coolCost).toBe(0);
    expect(pBox.factors.coolCost).toBe(10);
    expect(pTower.factors.coolCost).toBe(42);
    expect(pPass.dem).toBeGreaterThan(pBox.dem);
    expect(pBox.dem).toBeGreaterThan(pTower.dem);
    expect(new Set([pPass.sug.toFixed(2), pBox.sug.toFixed(2), pTower.sug.toFixed(2)]).size).toBe(3);

    // Hot modern chip: cooling drops temp below 85 °C and changes both temperature and optimalPrice substantially
    const hotS = newGame({ difficulty: 'normal', seed: 12, histRivals: false, name: 'HotCo', founder: 'F' });
    hotS.day = Math.round((2010 - 1971) * 365);
    const hotSpecBase = {
      ...defaultSpec(hotS),
      node: '45nm', trans: 'CMOS', pkg: 'LGA', freq: 3400, area: 190, cores: 4,
      l1: 64, l2: 256, l3: 8192, arch: ['bp', 'ss', 'ooo', 'simd', 'mc'], mem: 'ddr3', fpu: true, feat: ['cache', 'cachectl', 'fpu', 'imc'],
    };
    const eHotPass = evalDesign({ ...hotSpecBase, cooling: 'passive' }, 2010, 300);
    const eHotTower = evalDesign({ ...hotSpecBase, cooling: 'tower' }, 2010, 300);
    expect(eHotPass.temp).toBeGreaterThan(eHotTower.temp);
    const hotSugPass = optimalPrice(hotS, { ...eHotPass, spec: { ...hotSpecBase, cooling: 'passive' } });
    const hotSugTower = optimalPrice(hotS, { ...eHotTower, spec: { ...hotSpecBase, cooling: 'tower' } });
    expect(hotSugTower).not.toBeCloseTo(hotSugPass, 1);
  });
});
