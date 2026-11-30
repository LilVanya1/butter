import type { SegmentId } from '../../types/ids';
import type { Logo } from '../../types/state';

export interface HistChipInput {
  co: string;
  y: number;
  m: number;
  name: string;
  ref: string;
  nm: number;
  T: number;
  die: number;
  mhz: number;
  cores: number;
  thr: number;
  l1: number;
  l2: number;
  l3: number;
  tdp: number;
  price: number;
  seg: SegmentId;
  flags: string;
  src: string;
}

export interface HistChip extends HistChipInput {
  idx: number;
  yf: number;
}

export interface HistCompany {
  id: string;
  name: string;
  full: string;
  ref: string;
  color: string;
  logo: Logo;
  enter: number;
  exit: number;
  focus: SegmentId;
  style: string;
  cash: number;
  brand: number;
  capShare: number;
  backed?: boolean;
  x86?: number;
  emb?: number;
  eco?: [number, number][];
  why?: string;
  by?: string;
  next?: string;
}
