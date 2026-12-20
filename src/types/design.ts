import type { SegmentId } from './ids';
import type { CoolingId } from './platform';
import type { DieLayout } from './floorplan';

export interface DesignSpec {
  layout?: DieLayout;
  name?: string;
  brand?: string;
  /** 0.0.6b: owning product series id */
  seriesId?: number;
  /** 0.0.6b: optional variant suffix (e.g. SX, DX2, K, L, M) */
  variantSuffix?: string;
  /** 0.0.6b: revision / stepping tag (separate from model name, e.g. 'B' -> Rev.B) */
  rev?: string;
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
  /** 0.0.2b/0.0.4b design choices (absent = CISC, normal pipeline, no FPU/iGPU) */
  isa?: 'cisc' | 'cisc32' | 'risc';
  /** Opt out of the researched 64-bit extension on a new compact core. */
  compact32?: boolean;
  pipe?: 'normal' | 'deep';
  fpu?: boolean;
  igpu?: boolean;
  hbm?: boolean;
  npu?: boolean;
  /** 0.0.4b platform & validation choices */
  cooling?: CoolingId;
  socketId?: number;
  ocUnlocked?: boolean;
  strictVal?: boolean;
  /** 0.0.2b: derivative of this shipped product (same core: shrink, clock bump, cache/budget cut) */
  base?: number;
  /** 0.0.2b, stamped from research at design start (absent = legacy save, no gating) */
  mem?: string;
  feat?: string[];
  proc?: string[];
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
  /** 0.0.4b amortized EUV / multi-patterning mask surcharge on < 22 nm, 2026 $ */
  maskCost?: number;
}

export interface DesignEval extends YieldCost {
  /** 0.0.3b: fresh (prototype/pilot) techs that slow the project */
  fresh?: string[];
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
  /** 0.0.2b breakdown */
  fmaxBase?: number;
  memLag?: number;
  bwPenalty?: number;
  isaMult?: number;
  derivative?: boolean;
  /** 0.0.4b: a stepping / speed bump of a shipped chip (same core, node, caches; only clock, socket, cooling, ±10% die). */
  minorRev?: boolean;
  extCacheCost?: number;
  l2Ext?: boolean;
  /** 0.0.4b chiplet interconnect IPC multiplier & static I/O die power */
  chipletPenalty?: number;
  iodPower?: number;
  coolingCost?: number;
  hbmCost?: number;
}
