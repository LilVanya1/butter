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
}

export interface ArchTech {
  id: string;
  year: number;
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
