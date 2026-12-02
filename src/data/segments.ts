import type { SegmentId } from '../types/ids';
import type { SegmentDef } from './types';

export const SEGMENTS: SegmentDef[] = [
  { id: 'high', name: 'High-end', nameRu: 'Флагманы', share: 0.05, anchor: [[1971, 1], [2030, 1]], elast: 0.9, perfRel: 1, powHalf: 400, perfExp: 1.6, overK: 1 },
  { id: 'mid', name: 'Mid-range', nameRu: 'Средний класс', share: 0.17, anchor: [[1971, 0.3], [1995, 0.32], [2022, 0.5], [2030, 0.5]], elast: 1.3, perfRel: 0.55, powHalf: 150, perfExp: 1.15, overK: 0.8 },
  { id: 'low', name: 'Budget', nameRu: 'Бюджетный', share: 0.23, anchor: [[1971, 0.08], [1995, 0.1], [2022, 0.22], [2030, 0.22]], elast: 1.3, perfRel: 0.25, powHalf: 60, perfExp: 0.8, overK: 0.4 },
  { id: 'laptop', name: 'Laptops', nameRu: 'Ноутбуки', share: 0.17, anchor: [[1971, 0.35], [2003, 0.38], [2020, 0.48], [2030, 0.5]], elast: 1.2, perfRel: 0.45, powHalf: 28, perfExp: 1.0, overK: 0.65, minYear: 1990 },
  { id: 'server', name: 'Servers & Cloud', nameRu: 'Серверы и ЦОД', share: 0.10, anchor: [[1971, 0.9], [2010, 1.3], [2022, 2.2], [2030, 2.5]], elast: 0.85, perfRel: 1.15, powHalf: 240, perfExp: 1.7, overK: 1, minYear: 1995 },
  { id: 'mobile', name: 'Mobile / Smartphones', nameRu: 'Смартфоны/планшеты', share: 0.11, anchor: [[1971, 0.08], [2016, 0.1], [2025, 0.14], [2030, 0.15]], elast: 1.3, perfRel: 0.22, powHalf: 6, perfExp: 0.95, overK: 0.5, minYear: 2007 },
  { id: 'emb', name: 'Industrial/Embedded', nameRu: 'Промышленный/встраиваемый', share: 0.17, anchor: [[1971, 0.03], [1995, 0.03], [2022, 0.05], [2030, 0.05]], elast: 1.2, perfRel: 0.08, powHalf: 4, perfExp: 0.6, overK: 0.25 },
];

export const PRICE_REF: [number, number][] = [[1971, 500], [1978, 1400], [1982, 1200], [1985, 1100], [1989, 1900], [1993, 2200], [2000, 1700], [2007, 1600], [2015, 1100], [2022, 800], [2030, 800]];

const BASE_PRE90: Record<'high' | 'mid' | 'low' | 'emb', number> = { high: 0.06, mid: 0.24, low: 0.4, emb: 0.3 };

/** Normalized market share of a segment at fractional year `yf` (pre-1990 = 4 original segments summing to 1). */
export function segShare(id: SegmentId, yf: number): number {
  const laptop = yf < 1990 ? 0 : Math.min(0.22, 0.03 + (yf - 1990) * 0.014);
  const server = yf < 1995 ? 0 : Math.min(0.13, 0.02 + (yf - 1995) * 0.008);
  const mobile = yf < 2007 ? 0 : Math.min(0.19, 0.03 + (yf - 2007) * 0.015);
  if (id === 'laptop') return laptop;
  if (id === 'server') return server;
  if (id === 'mobile') return mobile;
  const rem = Math.max(0.2, 1 - (laptop + server + mobile));
  return rem * BASE_PRE90[id];
}

export function activeSegments(yf: number): SegmentDef[] {
  return SEGMENTS.filter((s) => segShare(s.id, yf) > 0);
}

export { FRONTIER } from './frontier';
