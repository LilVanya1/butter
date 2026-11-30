import type { SegmentId } from './ids';

export interface DesignSpec {
  name?: string;
  brand?: string;
  node: string;
  trans: string;
  pkg: string;
  freq: number;
  area: number;
  cores: number;
  l1: number;
  l2: number;
  l3: number;
  smt: boolean;
  arch?: string[];
}

export interface YieldCost {
  yield: number;
  dpw: number;
  waferCost: number;
  dieCost: number;
  atp: number;
  unitCost: number;
  goodPerWafer: number;
  d0: number;
  /** 0.0.1b breakdown (all 2026 $) */
  waferPrice?: number;
  pkgCost?: number;
  testCost?: number;
}

export interface DesignEval extends YieldCost {
  transistors: number;
  perf: number;
  ipc: number;
  power: number;
  temp: number;
  rdCost: number;
  rdDays: number;
  /** fab upkeep (depreciation + line opex) per wafer at full load, 2026 $ */
  fabPerWafer: number;
  /** unit cost incl. fab upkeep share, 2026 $ */
  fullUnitCost: number;
  fmax: number;
  freqRatio: number;
  memPenalty: number;
  errors: string[];
  warns: string[];
  segment: SegmentId;
  suggestedPrice: number;
}
