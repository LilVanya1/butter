import { DEMAND } from '../../data/demand';
import type { SegmentDef } from '../../data/types';
import type { GameState } from '../../types/state';
import { frontier, segAnchor } from '../design/price';
import { diff } from '../economy/books';
import { logInterp } from '../math';

export interface AttractInput {
  perf: number;
  price: number;
  power: number;
  temp: number;
  brand: number;
  age: number;
  pop?: number;
  rep?: number;
  boost?: number;
  x86?: number;
  emb?: number;
  /** 0.0.2b: per-segment demand multipliers from chip features (player chips only, see design/features.ts) */
  fx?: Record<string, number>;
}

export interface AttractParts {
  perf: number; price: number; power: number; heat: number; brand: number; novelty: number;
  x86: number; emb: number; feat: number; rep: number; boost: number; total: number;
}

export function segDemand(S: GameState, seg: SegmentDef, yf: number): number {
  let m = 1;
  S.events.forEach((e) => {
    if (e.mult.all) m *= e.mult.all;
    if (e.mult[seg.id]) m *= e.mult[seg.id];
  });
  return logInterp(DEMAND, yf) * seg.share * diff(S).demand * m;
}

export function attract(seg: SegmentDef, o: AttractInput, yf: number): number {
  return attractParts(seg, o, yf).total;
}

/** Attractiveness of an offer in a segment, split into factors (for the «why this share» breakdown). */
export function attractParts(seg: SegmentDef, o: AttractInput, yf: number): AttractParts {
  const target = frontier(yf) * seg.perfRel;
  const pr = o.perf / target;
  // 0.0.2b: a segment pays only `overK` of the over-spec bonus (a budget buyer does not pay for a flagship).
  let perfS = pr <= 1 ? Math.pow(pr, seg.perfExp * 1.3) : 1 + (1 - 1 / pr) * seg.perfExp * (seg.overK ?? 1);
  const anchor = segAnchor(seg, yf);
  const priceS = Math.min(6, Math.pow(anchor / Math.max(o.price, 0.01), seg.elast));
  const powS = 1 / (1 + Math.pow(o.power / seg.powHalf, 2));
  const heatS = o.temp > 85 ? Math.exp(-(o.temp - 85) / 25) : 1;
  const brandS = 0.6 + o.brand / 100 * 0.8;
  const nov = 1 + 0.25 * Math.exp(-o.age / 200);
  const x86 = (o.x86 || 0) > 1 ? (seg.id === 'emb' ? 1 + ((o.x86 || 1) - 1) * 0.3 : (o.x86 || 1)) : 1;
  let emb = 1;
  if (seg.id === 'emb' && (o.emb || 0) > 1) { emb = o.emb || 1; perfS = Math.max(perfS, 0.35); }
  const feat = o.fx ? (o.fx[seg.id] ?? 1) : 1;
  const rep = (o.pop || 1) * (o.rep || 1);
  const boost = 1 + (o.boost || 0);
  return {
    perf: perfS, price: priceS, power: powS, heat: heatS, brand: brandS, novelty: nov, x86, emb, feat, rep, boost,
    total: perfS * priceS * powS * heatS * brandS * nov * x86 * emb * rep * boost * feat,
  };
}
