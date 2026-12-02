import { activeSegments, PRICE_REF } from '../../data/segments';
import { frontierChipAt, type FrontierChip } from '../../data/frontier';
import { segById } from '../../data/lookup';
import type { SegmentDef } from '../../data/types';
import type { SegmentId } from '../../types/ids';
import { logInterp, clamp } from '../math';

export function frontierChip(yf: number): FrontierChip {
  return frontierChipAt(yf);
}

/** MIPS of the fastest general-purpose MPU already shipping at `yf` (step, not interpolated). */
export function frontier(yf: number): number {
  return frontierChipAt(yf).mips;
}

export function segAnchor(seg: SegmentDef, yf: number): number {
  return logInterp(seg.anchor, yf) * logInterp(PRICE_REF, yf);
}

export function bestSegment(perf: number, yf: number): SegmentId {
  const fr = frontier(yf);
  const segs = activeSegments(yf);
  let best = 0;
  let bd = 1e9;
  segs.forEach((s, i) => {
    const d = Math.abs(Math.log(perf / (fr * s.perfRel)));
    if (d < bd) { bd = d; best = i; }
  });
  return segs[best].id;
}

export function suggestPrice(perf: number, unitCost: number, yf: number): number {
  const seg = segById(bestSegment(perf, yf));
  const pr = perf / (frontier(yf) * seg.perfRel);
  const p = segAnchor(seg, yf) * Math.pow(clamp(pr, 0.4, 2.5), 0.5);
  return Math.max(p, unitCost * 1.4);
}
