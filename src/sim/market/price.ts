import { PRICE_REF, SEGMENTS } from '../../data/segments';
import type { GameState, Product } from '../../types/state';
import { gameYf } from '../calendar';
import { x86Mult, x86Share } from '../x86/bonus';
import { logInterp } from '../math';
import { attract, segDemand } from './demand';
import { offers } from './offers';

const SHARP = 2.2;

export function estimateDemand(S: GameState, prod: { perf: number; price: number; power: number; temp: number; id?: number }, exclude?: { id?: number } | Product): number {
  const yf = gameYf(S);
  const list = offers(S, yf);
  let total = 0;
  const skip = exclude || prod;
  const me = {
    perf: prod.perf, price: prod.price, power: prod.power, temp: prod.temp, brand: S.company.brand,
    age: 0, pop: 1, rep: 1, boost: S.campaign ? S.campaign.boost : 0, x86: x86Mult(S, x86Share(S, 'you'), yf),
  };
  SEGMENTS.forEach((seg) => {
    let W = 0;
    list.forEach((o) => { if (o.p !== skip) W += Math.pow(attract(seg, o, yf), SHARP); });
    const w = Math.pow(attract(seg, me, yf), SHARP);
    W += w;
    total += segDemand(S, seg, yf) * (W / (W + 0.6)) * (w / W);
  });
  return total;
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
    const tmp = { perf: prod.perf, price: pr, power: prod.power, temp: prod.temp, id: prod.id };
    const v = (pr - prod.unitCost) * estimateDemand(S, tmp, prod);
    if (v > bestV) { bestV = v; best = pr; }
  }
  return best;
}
