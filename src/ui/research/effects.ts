// Human-readable effect of a technology, from the data tables (no hard-coded numbers).
import { getLang } from '../../i18n/lang';
import { t } from '../../i18n/t';
import { findTech, fmtFreq, fmtMoney, fmtNum } from '../../sim';
import type { TechCat } from '../../types/ids';

export function techEffect(cat: TechCat, id: string): string {
  const raw = findTech(cat, id).item as unknown as Record<string, number | string>;
  const en = getLang() === 'en';
  if (cat === 'node') return t('nodeInfo', { d: fmtNum(Number(raw.density)), f: fmtFreq(Number(raw.fmax)), w: Number(raw.wafer), v: Number(raw.vdd), c: fmtMoney(Number(raw.waferPrice)) });
  if (cat === 'trans') return t('transInfo', { f: Number(raw.fm), p: Number(raw.pm) });
  if (cat === 'pkg') return t('pkgInfo', { a: Number(raw.maxArea), p: Number(raw.maxPow), c: Number(raw.maxCores) });
  const text = en ? String(raw.descEn || '') : String(raw.desc || '');
  if (cat === 'arch') {
    const ipc = Number(raw.ipc || 0);
    const smt = Number(raw.smt || 0);
    return text + (ipc ? ' · ×' + (1 + ipc).toFixed(2) + ' IPC (≥' + fmtNum(Number(raw.reqT || 0)) + ' tr/core)' : '') + (smt ? ' · +' + Math.round(smt * 100) + '%' : '');
  }
  return text;
}
