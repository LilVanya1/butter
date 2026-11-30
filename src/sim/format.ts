import { CPI } from '../data/cpi';
import { logInterp } from './math';

export function cpi(yf: number): number {
  return logInterp(CPI, yf);
}

export function toNominal(usd2026: number, yf: number): number {
  return usd2026 * cpi(yf) / cpi(2026);
}

export function fromNominal(usd: number, yf: number): number {
  return usd * cpi(2026) / cpi(yf);
}

export function fmtMoney(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  const s = v < 0 ? '-' : '';
  const a = Math.abs(v);
  if (a >= 1e12) return s + '$' + (a / 1e12).toFixed(2) + 'T';
  if (a >= 1e9) return s + '$' + (a / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return s + '$' + (a / 1e6).toFixed(2) + 'M';
  if (a >= 1e4) return s + '$' + (a / 1e3).toFixed(1) + 'K';
  if (a >= 100) return s + '$' + a.toFixed(0);
  return s + '$' + a.toFixed(2);
}

export function fmtNum(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e12) return (v / 1e12).toFixed(2) + 'T';
  if (a >= 1e9) return (v / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return (v / 1e6).toFixed(2) + 'M';
  if (a >= 1e4) return (v / 1e3).toFixed(1) + 'K';
  return Math.round(v).toString();
}

export function fmtPerf(mips: number): string {
  if (mips >= 1e6) return (mips / 1e6).toFixed(2) + ' TIPS';
  if (mips >= 1e3) return (mips / 1e3).toFixed(2) + ' GIPS';
  if (mips >= 1) return mips.toFixed(mips >= 100 ? 0 : 2) + ' MIPS';
  return (mips * 1000).toFixed(0) + ' KIPS';
}

export function fmtFreq(mhz: number): string {
  return mhz >= 1000 ? (mhz / 1000).toFixed(2) + ' GHz' : mhz.toFixed(mhz < 10 ? 2 : 0) + ' MHz';
}

export function fmtKB(kb: number): string {
  return kb >= 1024 ? (kb / 1024) + ' MB' : kb + ' KB';
}

export function fmtPct(v: number, d?: number): string {
  return (v * 100).toFixed(d === undefined ? 1 : d) + '%';
}
