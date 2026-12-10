import type { DifficultyId, SegmentId } from '../types/ids';
import type { Logo } from '../types/state';

export interface ProcessNode {
  id: string;
  idx: number;
  nm: number;
  year: number;
  fmax: number;
  wafer: number;
  label: string;
  labelEn: string;
  density: number;
  waferPrice: number;
  d0New: number;
  d0Mature: number;
  kPow: number;
  vdd: number;
  cost: number;
  days: number;
  designRef: number;
  /** 0.0.2b: research of this node also needs a production technology (`data/process.ts`). */
  reqProc?: string;
}

export interface TransistorTech {
  id: string;
  name: string;
  nameRu?: string;
  year: number;
  fm: number;
  pm: number;
  leak: number;
  cost: number;
  days: number;
  minNode: number;
  /** Ниже этого техпроцесса (нм) преимущество по частоте пропадает (BiCMOS). */
  maxNm?: number;
  /** 0.0.2b: side branch (SOI) — not a prerequisite of the next item in the list. */
  alt?: boolean;
  /** 0.0.2b: explicit prerequisites; any one of them is enough. Default: previous non-alt item. */
  reqAny?: string[];
  /** 0.0.2b: wafer price multiplier (SOI wafers cost more). */
  waferMult?: number;
}

export interface PackageTech {
  id: string;
  name: string;
  year: number;
  maxArea: number;
  maxPow: number;
  rth: number;
  cost: number;
  maxCores: number;
  cost0: number;
  days: number;
  chiplet?: boolean;
  /** 0.0.2b: L3 sits on a stacked die (V-Cache) and does not take logic area. */
  stackL3?: boolean;
}

export interface ArchTech {
  id: string;
  /** 0.0.2b: research can start (≈ design start of the first real chip, ship − 3 years) */
  year: number;
  /** first real chip that shipped it */
  ship?: number;
  ipc: number;
  reqT: number;
  cost: number;
  days: number;
  name: string;
  nameRu: string;
  desc: string;
  descEn: string;
  req?: string;
  smt?: number;
  pow?: number;
}

/** 0.0.2b: memory interface generation (FPM → DDR5). */
export interface MemTech {
  id: string;
  name: string;
  /** research can start (standard / first samples) */
  year: number;
  /** first mainstream PC platform — the market counts this generation from ship + 1 */
  ship: number;
  /** cores one channel generation feeds without losses */
  cores: number;
  /** last year of the memory-wall curve this interface reaches (see data/memory.ts) */
  upto: number;
  /** peak bandwidth of one channel, GB/s (Wikipedia) */
  bw: number;
  cost: number;
  days: number;
  desc: string;
  descEn: string;
  src: string;
}

/** 0.0.2b: on-die blocks and micro-architecture options. */
export interface FeatTech {
  id: string;
  name: string;
  nameRu: string;
  /** research can start (≈ design start of the first real chip) */
  year: number;
  /** first real chip that shipped it */
  ship: number;
  cost: number;
  days: number;
  req?: string;
  /** player switches it on per design; otherwise applies automatically */
  toggle?: boolean;
  desc: string;
  descEn: string;
  src: string;
}

/** 0.0.2b: interconnect / lithography technologies, bonuses on some nodes and gates for others. */
export interface ProcTech {
  id: string;
  name: string;
  nameRu: string;
  year: number;
  cost: number;
  days: number;
  req?: string;
  /** node index that must be researched first */
  minNode: number;
  /** bonus applies on nodes with nm in [minNm, maxNm] */
  maxNm: number;
  minNm: number;
  fm?: number;
  pm?: number;
  /** defect density multiplier on its node range */
  d0?: number;
  /** first real chip made with it */
  ship?: number;
  wafer?: number;
  desc: string;
  descEn: string;
  src: string;
}

export interface SegmentDef {
  id: SegmentId;
  name: string;
  nameRu: string;
  share: number;
  anchor: [number, number][];
  elast: number;
  perfRel: number;
  powHalf: number;
  perfExp: number;
  /** 0.0.2b: how much of the over-spec bonus this segment pays for (1 = all) */
  overK?: number;
  minYear?: number;
}

export interface MarketingTier {
  id: string;
  year: number;
  cost: number;
  days: number;
  boost: number;
  brand: number;
  name: string;
  nameRu: string;
}

export interface RivalDef {
  id: string;
  name: string;
  color: string;
  focus: SegmentId;
  style: string;
  lag: number;
  cash: number;
  brand: number;
  prefix: string;
}

export interface DifficultyDef {
  cash: number;
  lines: number;
  demand: number;
  rival: number;
  rate: number;
  brand: number;
  loanBase: number;
}

export interface WorldEventDef {
  id: string;
  y: number;
  m: number;
  days: number;
  mult: Record<string, number>;
  ru: string;
  en: string;
  /** In historical-rival mode this demand shock is supplied by an x86 event instead. */
  x86Replaces?: boolean;
  /** Designer source note; not shown in the UI. */
  src?: string;
}

export type { DifficultyId, Logo };
