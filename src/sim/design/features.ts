// 0.0.2b: effects of memory generations, on-die features and production technologies on one design.
// Data: data/memgen.ts, data/features.ts, data/process.ts. All functions are pure (no GameState).
import { MEMGENS } from '../../data/memgen';
interface NodeLike { nm: number }
import type { DesignSpec } from '../../types/design';
import type { SegmentId } from '../../types/ids';
import { PROCS } from '../../data/process';

export function memGenById(id: string | undefined) {
  return MEMGENS.find((m) => m.id === id);
}

/** Bandwidth of the memory most of the market already uses (a generation counts from the year after launch). */
export function eraBandwidth(yf: number): number {
  let bw = MEMGENS[0].bw;
  MEMGENS.forEach((m) => { if (m.ship + 1 <= yf && m.bw > bw) bw = m.bw; });
  return bw;
}

/** How many bandwidth doublings the design's memory interface is behind the market (0 = current). */
export function memLag(spec: DesignSpec, yf: number): number {
  const g = memGenById(spec.mem);
  if (!g) return 0;
  return Math.max(0, Math.log2(eraBandwidth(yf) / g.bw));
}

/** Cores the design's memory interface feeds without losses (legacy specs: unlimited). */
export function memCores(spec: DesignSpec): number {
  const g = memGenById(spec.mem);
  return g ? g.cores * (hasFeat(spec, 'imc') ? 1.5 : 1) : 1e9;
}

export function hasFeat(spec: DesignSpec, id: string): boolean {
  return !!spec.feat && spec.feat.indexOf(id) >= 0;
}

export interface TechMods {
  fmult: number;
  pmult: number;
  d0mult: number;
  memUpto: number;
  memMult: number;
}

/** Clock / power / defect multipliers from production technologies and design choices. */
export function techMods(spec: DesignSpec, node: NodeLike): TechMods {
  let fmult = 1, pmult = 1, d0mult = 1;
  (spec.proc || []).forEach((id) => {
    const p = PROCS.find((x) => x.id === id);
    if (!p) return;
    if (node.nm <= p.maxNm && node.nm >= p.minNm) {
      if (p.fm) fmult *= p.fm;
      if (p.pm) pmult *= p.pm;
      if (id === 'euv') d0mult *= 0.85;
    }
  });
  if (spec.isa === 'risc') fmult *= 1.1;
  if (spec.pipe === 'deep') { fmult *= 1.4; pmult *= 1.35; }
  const g = memGenById(spec.mem);
  return { fmult, pmult, d0mult, memUpto: g ? g.upto : 9999, memMult: hasFeat(spec, 'imc') ? 1.3 : 1 };
}

/** Errors for toggles/caches the company has not researched (legacy specs without `feat` are never gated). */
export function featErrors(spec: DesignSpec): string[] {
  const e: string[] = [];
  if (!spec.feat) return e;
  if (spec.l1 > 0 && !hasFeat(spec, 'cache')) e.push('needCache');
  if (spec.l2 > 0 && !hasFeat(spec, 'cachectl')) e.push('needL2');
  if (spec.isa === 'risc' && !hasFeat(spec, 'risc')) e.push('needRisc');
  if (spec.fpu && !hasFeat(spec, 'fpu')) e.push('needFpu');
  if (spec.pipe === 'deep' && !hasFeat(spec, 'deeppipe')) e.push('needDeep');
  if (spec.igpu && !hasFeat(spec, 'igpu')) e.push('needIgpu');
  return e;
}

/**
 * Demand multipliers per segment for a player chip with these features (rivals are assumed to ship
 * what the era expects, so they get 1).
 *  - FPU: from 1991 (486DX/68040 everywhere) high-end ×0.8 and mid ×0.9 without one; before that +6% in high-end.
 *  - RISC: workstations 1986–2000 ×1.1 (fading to 1 by 2005); embedded ×1.15 (ARM, MIPS);
 *    PC segments ×0.9 1981–2009 (no DOS/Windows software), ×1.05 from 2010 (phones/tablets).
 *  - Deep pipeline: megahertz myth, mid/budget ×1.12 in 2000–2005.
 *  - iGPU: budget ×1.12, mid ×1.06 from 2010 (no discrete card needed).
 */
export function appealVec(spec: DesignSpec, yf: number): Record<SegmentId, number> {
  const v: Record<SegmentId, number> = { high: 1, mid: 1, low: 1, emb: 1 };
  if (!spec.feat) return v;
  if (spec.fpu) { if (yf < 1991) v.high *= 1.06; }
  else if (yf >= 1991) { v.high *= 0.8; v.mid *= 0.9; }
  if (spec.isa === 'risc') {
    v.high *= yf < 2000 ? 1.1 : yf < 2005 ? 1.1 - 0.02 * (yf - 2000) : 1;
    v.emb *= 1.15;
    const pc = yf >= 1981 && yf < 2010 ? 0.9 : yf >= 2010 ? 1.05 : 1;
    v.mid *= pc; v.low *= pc;
  }
  if (spec.pipe === 'deep' && yf >= 2000 && yf < 2006) { v.mid *= 1.12; v.low *= 1.12; }
  if (spec.igpu && yf >= 2010) { v.low *= 1.12; v.mid *= 1.06; }
  return v;
}
