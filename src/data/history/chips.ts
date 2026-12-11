import type { HistChip } from './types';
import { CHIPS_INTOL } from './chips-intol';
import { CHIPS_EARLY } from './chips-early';
import { CHIPS_AMB } from './chips-amb';
import { CHIPS_X86 } from './chips-x86';
import { CHIPS_MOBILE } from './chips-mobile';
import { CHIPS_EMB } from './chips-emb';
import { CHIPS_APPLE } from './chips-apple';
import { CHIPS_GRADES } from './chips-grades';

const RAW = [
  ...CHIPS_INTOL,
  ...CHIPS_EARLY,
  ...CHIPS_AMB,
  ...CHIPS_X86,
  ...CHIPS_MOBILE,
  ...CHIPS_EMB,
  ...CHIPS_APPLE,
  ...CHIPS_GRADES
];

export const HIST_CHIPS: HistChip[] = RAW.map((c, idx) => ({
  ...c,
  idx,
  yf: c.y + (c.m - 1) / 12,
}));

export function histChipsOf(id: string): HistChip[] {
  return HIST_CHIPS.filter((c) => c.co === id).sort((a, b) => a.yf - b.yf || a.idx - b.idx);
}
