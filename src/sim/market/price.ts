import { activeSegments, PRICE_REF } from '../../data/segments';
import type { GameState, Product } from '../../types/state';
import { gameYf } from '../calendar';
import { x86Mult, x86Share } from '../x86/bonus';
import { logInterp } from '../math';
import { attract, segDemand } from './demand';
import { offers, specOfferFactors } from './offers';
import type { DesignSpec } from '../../types/design';

const SHARP = 2.2;

type DemandProbe = { perf: number; price: number; power: number; temp: number; id?: number; spec?: DesignSpec };

function launchOffer(S: GameState, prod: DemandProbe, yf: number) {
  const factors = prod.spec ? specOfferFactors(S, prod.spec, prod.id, yf) : null;
  return {
    perf: prod.perf, price: prod.price, power: prod.power, temp: prod.temp, brand: S.company.brand,
    age: 0, pop: 1, rep: 1, boost: S.campaign ? S.campaign.boost : 0,
    x86: factors ? factors.x86 : x86Mult(S, x86Share(S, 'you'), yf),
    fx: factors ? factors.fx : undefined,
    coolCost: factors?.coolCost,
    platFx: factors?.platFx,
    ecoFx: factors?.ecoFx,
    relFx: factors?.relFx,
  };
}

export function estimateDemand(S: GameState, prod: DemandProbe, exclude?: { id?: number } | Product): number {
  const yf = gameYf(S);
  const list = offers(S, yf);
  let total = 0;
  const skip = exclude || prod;
  const me = launchOffer(S, prod, yf);
  activeSegments(yf).forEach((seg) => {
    let W = 0;
    list.forEach((o) => { if (o.p !== skip) W += Math.pow(attract(seg, o, yf), SHARP); });
    const w = Math.pow(attract(seg, me, yf), SHARP);
    W += w;
    total += segDemand(S, seg, yf) * (W / (W + 0.6)) * (w / W);
  });
  return total;
}

/**
 * 0.0.2b: profit-maximising launch price for a design that is not on sale yet (the 💡 suggestion in the design tab).
 * Uses the same demand model as the market (rival shelf, x86, features, cooling, platform fit).
 */
export function optimalPrice(S: GameState, d: { perf: number; power: number; temp: number; unitCost: number; spec?: DesignSpec }): number {
  return bestPrice(S, { id: -1, perf: d.perf, power: d.power, temp: d.temp, unitCost: d.unitCost, spec: d.spec } as unknown as Product);
}

// Compare quotes at the same launch conditions. Baking this week's popularity
// into the next price would reinforce a short-lived surge in market share.
// For close substitutes (within a factor of two in speed), count half of the
// margin at risk since the alternative may sell out or be retired.
function portfolioProfit(S: GameState, prod: Product, yf: number) {
  const shelf = offers(S, yf);
  const me = launchOffer(S, prod, yf);
  const rows = activeSegments(yf).map(seg => {
    let weight = 0, margin = 0;
    for (const o of shelf) {
      if (o.p === prod) continue;
      const w = Math.pow(attract(seg, o, yf), SHARP);
      weight += w;
      if (o.p && Math.max(prod.perf, o.perf) < 2 * Math.min(prod.perf, o.perf)) {
        margin += w * (o.price - o.p.unitCost);
      }
    }
    const other = weight + 0.6;
    return { seg, other, displaced: margin / other * 0.5, units: segDemand(S, seg, yf) };
  });
  return (price: number) => {
    const offer = { ...me, price };
    let profit = 0;
    for (const row of rows) {
      const w = Math.pow(attract(row.seg, offer, yf), SHARP);
      profit += row.units * w / (row.other + w) * (price - prod.unitCost - row.displaced);
    }
    return profit;
  };
}

export function bestPrice(S: GameState, prod: Product, fallback?: number): number {
  const yf = gameYf(S);
  const lo = Math.max(0.05, prod.unitCost * 1.15);
  const hi = Math.max(lo * 1.01, logInterp(PRICE_REF, yf) * 3);
  const evalProfit = S.setup?.marketRules === 2 ? portfolioProfit(S, prod, yf) : (pr: number) => {
    const tmp = { perf: prod.perf, price: pr, power: prod.power, temp: prod.temp, id: prod.id, spec: prod.spec };
    return (pr - prod.unitCost) * estimateDemand(S, tmp, prod);
  };
  let best = fallback || lo;
  let bestV = -Infinity;
  let bestI = 0;
  const n = 36;
  const grid: number[] = [];
  for (let i = 0; i <= n; i++) {
    const pr = lo * Math.pow(hi / lo, i / n);
    grid.push(pr);
    const v = evalProfit(pr);
    if (v > bestV) { bestV = v; best = pr; bestI = i; }
  }
  // Smooth golden-section refinement inside the best coarse bracket so small TCO shifts ($10 cooler) update price.
  let a = grid[Math.max(0, bestI - 1)];
  let b = grid[Math.min(n, bestI + 1)];
  const phi = (Math.sqrt(5) - 1) / 2;
  let x1 = b - phi * (b - a);
  let x2 = a + phi * (b - a);
  let f1 = evalProfit(x1);
  let f2 = evalProfit(x2);
  for (let k = 0; k < 18; k++) {
    if (f1 > f2) {
      b = x2; x2 = x1; f2 = f1;
      x1 = b - phi * (b - a); f1 = evalProfit(x1);
    } else {
      a = x1; x1 = x2; f1 = f2;
      x2 = a + phi * (b - a); f2 = evalProfit(x2);
    }
  }
  if (f1 > bestV) { bestV = f1; best = x1; }
  if (f2 > bestV) { best = x2; }
  return best;
}
