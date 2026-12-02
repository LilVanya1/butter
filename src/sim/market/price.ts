import { activeSegments, PRICE_REF } from '../../data/segments';
import type { GameState, Product } from '../../types/state';
import { gameYf } from '../calendar';
import { x86Mult, x86Share } from '../x86/bonus';
import { logInterp } from '../math';
import { attract, segDemand } from './demand';
import { offers } from './offers';
import { appealVec } from '../design/features';
import type { DesignSpec } from '../../types/design';

const SHARP = 2.2;

type DemandProbe = { perf: number; price: number; power: number; temp: number; id?: number; spec?: DesignSpec };

export function estimateDemand(S: GameState, prod: DemandProbe, exclude?: { id?: number } | Product): number {
  const yf = gameYf(S);
  const list = offers(S, yf);
  let total = 0;
  const skip = exclude || prod;
  const me = {
    perf: prod.perf, price: prod.price, power: prod.power, temp: prod.temp, brand: S.company.brand,
    age: 0, pop: 1, rep: 1, boost: S.campaign ? S.campaign.boost : 0,
    x86: prod.spec && prod.spec.isa === 'risc' ? 1 : x86Mult(S, x86Share(S, 'you'), yf),
    fx: prod.spec ? appealVec(prod.spec, yf) : undefined,
  };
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
 * Uses the same demand model as the market (rival shelf, x86, features), so the suggestion is never a money-loser.
 */
export function optimalPrice(S: GameState, d: { perf: number; power: number; temp: number; unitCost: number; spec?: DesignSpec }): number {
  return bestPrice(S, { id: -1, perf: d.perf, power: d.power, temp: d.temp, unitCost: d.unitCost, spec: d.spec } as unknown as Product);
}

export function bestPrice(S: GameState, prod: Product, fallback?: number): number {
  const yf = gameYf(S);
  const lo = Math.max(0.05, prod.unitCost * 1.15);
  const hi = Math.max(lo * 1.01, logInterp(PRICE_REF, yf) * 3);
  let best = fallback || lo;
  let bestV = -1;
  const n = 36;
  for (let i = 0; i <= n; i++) {
    const pr = lo * Math.pow(hi / lo, i / n);
    const tmp = { perf: prod.perf, price: pr, power: prod.power, temp: prod.temp, id: prod.id, spec: prod.spec };
    const v = (pr - prod.unitCost) * estimateDemand(S, tmp, prod);
    if (v > bestV) { bestV = v; best = pr; }
  }
  return best;
}
