import type { GameState, Lineup, Series } from '../../types/state';
import { dateOf } from '../calendar';
import {
  MAX_MODEL_NAME,
  appendFormerName,
  buildTemplateCtx,
  defaultPresetForYear,
  findProductOrProject,
  isModelNameTaken,
  modelKey,
  nextSeriesModelName,
  normalizeRev,
  renderTemplate,
  splitLegacyRev,
  uniqueModelName,
  validateTemplate,
} from './naming';

export const SERIES_NAME_MAX = 24;
export const LINEUP_NAME_MAX = 24;

export function initSeriesState(S: GameState): void {
  if (!S.series) S.series = [];
  if (!S.lineups) S.lineups = [];
}

export function seriesById(S: GameState, id?: number): Series | undefined {
  if (id === undefined) return undefined;
  return (S.series || []).find((x) => x.id === id);
}

export function lineupById(S: GameState, id?: number): Lineup | undefined {
  if (id === undefined) return undefined;
  return (S.lineups || []).find((x) => x.id === id);
}

export function activeSeries(S: GameState): Series[] {
  return (S.series || []).filter((x) => !x.archived && !x.system);
}

export function createLineup(S: GameState, name: string): { ok: boolean; reason?: string; lineup?: Lineup } {
  initSeriesState(S);
  const clean = (name || '').trim().slice(0, LINEUP_NAME_MAX);
  if (!clean) return { ok: false, reason: 'lineupName' };
  if (S.lineups!.some((l) => l.name.toLowerCase() === clean.toLowerCase())) return { ok: false, reason: 'lineupDup' };
  const lineup: Lineup = { id: S.nextId++, name: clean };
  S.lineups!.push(lineup);
  return { ok: true, lineup };
}

export function renameLineup(S: GameState, id: number, name: string): { ok: boolean; reason?: string } {
  const l = lineupById(S, id);
  if (!l) return { ok: false, reason: 'notFound' };
  const clean = (name || '').trim().slice(0, LINEUP_NAME_MAX);
  if (!clean) return { ok: false, reason: 'lineupName' };
  if (S.lineups!.some((x) => x.id !== id && x.name.toLowerCase() === clean.toLowerCase())) return { ok: false, reason: 'lineupDup' };
  const prevName = l.name;
  l.name = clean;
  appendFormerName(l, prevName);
  return { ok: true };
}

export function renameBrand(S: GameState, name: string): { ok: boolean; reason?: string } {
  const clean = (name || '').trim().slice(0, SERIES_NAME_MAX);
  if (!clean) return { ok: false, reason: 'brandEmpty' };
  S.brandName = clean;
  return { ok: true };
}

export function createSeries(
  S: GameState,
  opt: { name: string; lineId?: number; template?: string; startN?: number; step?: number },
): { ok: boolean; reason?: string; series?: Series } {
  initSeriesState(S);
  const clean = (opt.name || '').trim().slice(0, SERIES_NAME_MAX);
  if (!clean) return { ok: false, reason: 'seriesName' };
  if (S.series!.some((x) => !x.system && x.name.toLowerCase() === clean.toLowerCase())) return { ok: false, reason: 'seriesDup' };
  const tpl = (opt.template || defaultPresetForYear(dateOf(S.day).y).template).trim();
  const check = validateTemplate(tpl);
  if (!check.ok) return { ok: false, reason: check.reason || 'badTemplate' };
  const lineId = opt.lineId !== undefined && lineupById(S, opt.lineId) ? opt.lineId : undefined;
  const startN = Number.isFinite(opt.startN) ? Math.max(0, Math.min(9999, Math.round(opt.startN as number))) : 1;
  const step = Number.isFinite(opt.step) ? Math.max(1, Math.min(100, Math.round(opt.step as number))) : 1;
  const ser: Series = {
    id: S.nextId++,
    name: clean,
    lineId,
    template: tpl,
    nextN: startN,
    step,
    founded: S.day,
    rep: 50,
  };
  S.series!.push(ser);
  return { ok: true, series: ser };
}

export function renameSeries(
  S: GameState,
  id: number,
  name: string,
  retitleModels = false,
): { ok: boolean; reason?: string } {
  const ser = seriesById(S, id);
  if (!ser || ser.system) return { ok: false, reason: 'notFound' };
  const clean = (name || '').trim().slice(0, SERIES_NAME_MAX);
  if (!clean) return { ok: false, reason: 'seriesName' };
  if ((S.series || []).some((x) => x.id !== id && !x.system && x.name.toLowerCase() === clean.toLowerCase())) return { ok: false, reason: 'seriesDup' };
  const old = ser.name;
  ser.name = clean;
  appendFormerName(ser, old);
  for (const p of S.products) if (p.seriesId === id) p.brand = clean;
  for (const pr of S.projects) if (pr.seriesId === id) { pr.brand = clean; pr.spec.brand = clean; }
  if (retitleModels && ser.template) {
    for (const p of S.products) {
      if (p.seriesId !== id) continue;
      const cand = renderTemplate(ser.template, buildTemplateCtx(S, { series: ser, n: p.modelNo ?? ser.nextN, spec: p.spec, year: dateOf(p.launch).y }));
      if (cand && cand !== p.name) {
        const uniq = isModelNameTaken(S, cand, p.rev, { productId: p.id })
          ? uniqueModelName(S, cand, { series: ser, spec: p.spec, rev: p.rev, ignore: { productId: p.id } }).name
          : cand;
        const prevName = p.name;
        p.name = uniq;
        p.spec.name = uniq;
        appendFormerName(p, prevName);
      }
    }
    for (const pr of S.projects) {
      if (pr.seriesId !== id) continue;
      const cand = renderTemplate(ser.template, buildTemplateCtx(S, { series: ser, n: pr.modelNo ?? ser.nextN, spec: pr.spec }));
      if (cand && cand !== pr.name) {
        const rev = pr.rev ?? pr.spec.rev;
        const uniq = isModelNameTaken(S, cand, rev, { projectId: pr.id })
          ? uniqueModelName(S, cand, { series: ser, spec: pr.spec, rev, ignore: { projectId: pr.id } }).name
          : cand;
        pr.name = uniq;
        pr.spec.name = uniq;
      }
    }
  }
  return { ok: true };
}

export function updateSeriesTemplate(
  S: GameState,
  id: number,
  opt: { template?: string; nextN?: number; step?: number; lineId?: number | null },
): { ok: boolean; reason?: string } {
  const ser = seriesById(S, id);
  if (!ser || ser.system) return { ok: false, reason: 'notFound' };
  if (opt.template !== undefined) {
    const check = validateTemplate(opt.template);
    if (!check.ok) return { ok: false, reason: check.reason || 'badTemplate' };
    ser.template = opt.template.trim();
  }
  if (opt.nextN !== undefined && Number.isFinite(opt.nextN)) ser.nextN = Math.max(0, Math.min(9999, Math.round(opt.nextN)));
  if (opt.step !== undefined && Number.isFinite(opt.step)) ser.step = Math.max(1, Math.min(100, Math.round(opt.step)));
  if (opt.lineId === null) ser.lineId = undefined;
  else if (opt.lineId !== undefined && lineupById(S, opt.lineId)) ser.lineId = opt.lineId;
  return { ok: true };
}

export function archiveSeries(S: GameState, id: number, archived: boolean): { ok: boolean; reason?: string } {
  const ser = seriesById(S, id);
  if (!ser || ser.system) return { ok: false, reason: 'notFound' };
  if (typeof archived !== 'boolean') return { ok: false };
  ser.archived = archived;
  return { ok: true };
}

export function renameProduct(S: GameState, id: number, newName: string): { ok: boolean; reason?: string } {
  const found = findProductOrProject(S, id);
  if (!found) return { ok: false, reason: 'notFound' };
  const clean = (newName || '').trim().slice(0, MAX_MODEL_NAME);
  if (!clean) return { ok: false, reason: 'nameEmpty' };
  if (found.kind === 'product') {
    const p = found.item;
    if (isModelNameTaken(S, clean, p.rev, { productId: p.id })) return { ok: false, reason: 'nameDup' };
    const prevName = p.name;
    p.name = clean;
    p.spec.name = clean;
    appendFormerName(p, prevName);
  } else {
    const pr = found.item;
    const rev = pr.rev ?? pr.spec.rev;
    if (isModelNameTaken(S, clean, rev, { projectId: pr.id })) return { ok: false, reason: 'nameDup' };
    pr.name = clean;
    pr.spec.name = clean;
  }
  return { ok: true };
}

export function moveProductSeries(S: GameState, id: number, seriesId: number | null): { ok: boolean; reason?: string } {
  const found = findProductOrProject(S, id);
  if (!found) return { ok: false, reason: 'notFound' };
  const target = seriesId === null ? undefined : seriesById(S, seriesId);
  if (seriesId !== null && (!target || target.system || target.archived)) return { ok: false, reason: 'notFound' };
  if (found.kind === 'product') {
    const p = found.item;
    p.seriesId = target?.id;
    p.brand = target ? target.name : '';
    p.spec.seriesId = target?.id;
    p.spec.brand = target ? target.name : '';
  } else {
    const pr = found.item;
    pr.seriesId = target?.id;
    pr.brand = target ? target.name : '';
    pr.spec.seriesId = target?.id;
    pr.spec.brand = target ? target.name : '';
  }
  return { ok: true };
}

/** Format 6 → 7 migration: converts string `brand` into Series objects and moves trailing `Rev.N` to `.rev`. */
export function migrate6to7(S: GameState): void {
  initSeriesState(S);
  const byBrand = new Map<string, Series>();
  for (const s of S.series!) {
    if (!s.system) byBrand.set(s.name.trim().toLowerCase(), s);
  }
  let noneSer = S.series!.find((x) => x.system === 'none');
  const ensureNone = () => {
    if (!noneSer) {
      noneSer = { id: S.nextId++, name: '', template: '{series}-{mhz}', nextN: 1, step: 1, founded: S.day, rep: 50, system: 'none' };
      S.series!.push(noneSer);
    }
    return noneSer;
  };
  const ensureBrandSeries = (brand: string, day: number): Series => {
    const key = brand.trim().toLowerCase();
    const existing = byBrand.get(key);
    if (existing) {
      existing.founded = Math.min(existing.founded, day);
      return existing;
    }
    const ser: Series = {
      id: S.nextId++,
      name: brand.trim().slice(0, SERIES_NAME_MAX),
      template: defaultPresetForYear(dateOf(day).y).template,
      nextN: 1,
      step: 1,
      founded: day,
      rep: 50,
    };
    S.series!.push(ser);
    byBrand.set(key, ser);
    return ser;
  };

  for (const p of S.products) {
    const split = splitLegacyRev(p.name);
    if (!p.rev && split.rev) {
      p.rev = split.rev;
      p.name = split.name;
      p.spec.name = split.name;
      p.spec.rev = split.rev;
    } else if (p.rev) {
      p.rev = normalizeRev(p.rev);
    }
    if (p.seriesId === undefined || !seriesById(S, p.seriesId)) {
      const b = (p.brand || p.spec.brand || '').trim();
      const ser = b ? ensureBrandSeries(b, p.launch) : ensureNone();
      p.seriesId = ser.id;
      p.spec.seriesId = ser.id;
      if (!ser.system) {
        p.modelNo = ser.nextN;
        ser.nextN += ser.step;
      }
    }
  }
  for (const pr of S.projects) {
    const split = splitLegacyRev(pr.name);
    if (!pr.rev && split.rev) {
      pr.rev = split.rev;
      pr.name = split.name;
      pr.spec.name = split.name;
      pr.spec.rev = split.rev;
    }
    if (pr.seriesId === undefined || !seriesById(S, pr.seriesId)) {
      const b = (pr.brand || pr.spec.brand || '').trim();
      const ser = b ? ensureBrandSeries(b, pr.started) : ensureNone();
      pr.seriesId = ser.id;
      pr.spec.seriesId = ser.id;
      if (!ser.system) {
        pr.modelNo = ser.nextN;
        ser.nextN += ser.step;
      }
    }
  }
  // Ensure legacy saves with identical (name, rev) become cleanly unique under format 7.
  const used = new Set<string>();
  const ensureUniqueLegacy = (item: { id: number; name: string; rev?: string; formerNames?: string[]; spec: { name?: string } }) => {
    const base = (item.name || 'CPU').trim().slice(0, MAX_MODEL_NAME) || 'CPU';
    let cand = base;
    let i = 2;
    while (used.has(modelKey(cand, item.rev))) {
      const suf = '-' + i++;
      cand = base.slice(0, MAX_MODEL_NAME - suf.length).trim() + suf;
    }
    used.add(modelKey(cand, item.rev));
    if (cand !== item.name) {
      const prevName = item.name;
      item.name = cand;
      item.spec.name = cand;
      appendFormerName(item, prevName);
    }
  };
  for (const p of S.products) ensureUniqueLegacy(p);
  for (const pr of S.projects) {
    pr.rev ??= pr.spec.rev;
    ensureUniqueLegacy(pr);
  }
  // Compute deterministic initial series reputation from migrated sales/share without inventing bonuses.
  for (const ser of S.series!) {
    if (ser.system) continue;
    const prods = S.products.filter((p) => p.seriesId === ser.id);
    if (!prods.length) continue;
    const avgPeak = prods.reduce((a, p) => a + (p.peakShare || 0), 0) / prods.length;
    const recalls = prods.filter((p) => p.status === 'recalled').length;
    ser.rep = Math.round(Math.max(10, Math.min(90, 50 + avgPeak * 40 - recalls * 18)));
  }
}

export { nextSeriesModelName };
