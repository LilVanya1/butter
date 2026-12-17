import type { DesignSpec } from '../../types/design';
import type { GameState, Product, Project, Series } from '../../types/state';
import { dateOf, gameYear } from '../calendar';

export const MAX_MODEL_NAME = 32;

export const TEMPLATE_TOKENS = ['brand', 'line', 'series', 'gen', 'n', 'mhz', 'ghz', 'year', 'suffix'] as const;

export interface TemplatePreset {
  id: string;
  template: string;
  fromYear: number;
}

export const TEMPLATE_PRESETS: readonly TemplatePreset[] = [
  { id: 'num70', template: '{series}{n}', fromYear: 1971 },
  { id: 'dashMhz', template: '{series}-{mhz}', fromYear: 1980 },
  { id: 'slashMhz', template: '{series}/{mhz}', fromYear: 1985 },
  { id: 'brandNum', template: '{brand} {series} {n}00', fromYear: 2000 },
] as const;

export function defaultPresetForYear(year: number): TemplatePreset {
  let picked = TEMPLATE_PRESETS[0];
  for (const p of TEMPLATE_PRESETS) if (year >= p.fromYear) picked = p;
  return picked;
}

export function normalizeRev(rev?: string): string {
  const s = (rev || '').trim();
  if (!s) return '';
  return s.replace(/^rev\.?\s*/i, '').trim().slice(0, 8);
}

export function fmtRev(rev?: string): string {
  const r = normalizeRev(rev);
  return r ? 'Rev.' + r : '';
}

export function nextRev(cur?: string): string {
  const r = normalizeRev(cur);
  if (!r) return 'B';
  if (/^[A-Ya-y]$/.test(r)) return String.fromCharCode(r.toUpperCase().charCodeAt(0) + 1);
  if (/^\d+$/.test(r)) return String(+r + 1);
  return 'B';
}

export function splitLegacyRev(name: string): { name: string; rev?: string } {
  const m = (name || '').match(/^(.+?)\s+Rev\.([A-Za-z0-9]+)$/i);
  if (!m) return { name: (name || '').trim() };
  return { name: m[1].trim(), rev: normalizeRev(m[2]) };
}

export function validateTemplate(tpl: string): { ok: boolean; reason?: string; unknownTokens: string[] } {
  const s = (tpl || '').trim();
  if (!s) return { ok: false, reason: 'badTemplate', unknownTokens: [] };
  const unknown: string[] = [];
  for (const m of s.matchAll(/\{([^}]*)\}/g)) {
    const tok = m[1].trim();
    if (!tok || !(TEMPLATE_TOKENS as readonly string[]).includes(tok)) unknown.push(tok || '?');
  }
  if (/\{[^}]*$|\}[^{]*\}$/.test(s.replace(/\{[^}]+\}/g, ''))) {
    return { ok: false, reason: 'badTemplate', unknownTokens: unknown };
  }
  return unknown.length ? { ok: false, reason: 'badTemplate', unknownTokens: unknown } : { ok: true, unknownTokens: [] };
}

export interface TemplateCtx {
  brand: string;
  line: string;
  series: string;
  gen: number;
  n: number;
  freqMhz: number;
  year: number;
  suffix: string;
}

function collapseSpacesAndDelims(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/--+/g, '-')
    .replace(/\/\/+/g, '/')
    .replace(/\s+([-/,])/g, '$1')
    .replace(/^[-/\s]+|[-/\s]+$/g, '')
    .trim();
}

export function renderTemplateRaw(tpl: string, ctx: TemplateCtx): string {
  let effective = tpl;
  if (ctx.suffix && !tpl.includes('{suffix}')) {
    if (effective.includes('-{mhz}')) effective = effective.replace('-{mhz}', '{suffix}-{mhz}');
    else if (effective.includes('/{mhz}')) effective = effective.replace('/{mhz}', '{suffix}/{mhz}');
    else if (effective.includes('-{ghz}')) effective = effective.replace('-{ghz}', '{suffix}-{ghz}');
    else effective = effective + (effective.endsWith(' ') ? '' : ' ') + '{suffix}';
  }
  const freq = Math.max(0.01, ctx.freqMhz);
  const ghz = freq >= 100 ? (freq / 1000).toFixed(1) : (freq / 1000).toFixed(2);
  const vals: Record<string, string> = {
    brand: ctx.brand.trim(),
    line: ctx.line.trim(),
    series: ctx.series.trim(),
    gen: String(Math.max(1, Math.round(ctx.gen))),
    n: String(Math.max(0, Math.round(ctx.n))),
    mhz: String(Math.max(1, Math.round(freq))),
    ghz,
    year: String(Math.round(ctx.year)),
    suffix: ctx.suffix.trim(),
  };
  const replaced = effective.replace(/\{([a-z]+)\}/g, (full, k: string) => (k in vals ? vals[k] : full));
  return collapseSpacesAndDelims(replaced);
}

export function renderTemplate(tpl: string, ctx: TemplateCtx): string {
  return renderTemplateRaw(tpl, ctx).slice(0, MAX_MODEL_NAME).trim();
}

export function companyMark(S: GameState): string {
  return (S.brandName || S.company.name || 'Nova').trim();
}

export function coreGeneration(S: GameState, seriesId?: number, baseId?: number): number {
  if (baseId !== undefined) {
    const par = S.products.find((p) => p.id === baseId);
    if (par?.spec?.base === undefined) return 2;
    return 3;
  }
  if (!seriesId) return 1;
  const roots = new Set<string>();
  for (const p of S.products) if (p.seriesId === seriesId && p.spec.base === undefined) roots.add(String(p.id));
  for (const pr of S.projects) if (pr.seriesId === seriesId && pr.spec.base === undefined) roots.add('p' + pr.id);
  return roots.size + 1;
}

export function buildTemplateCtx(
  S: GameState,
  opts: { series?: Series; seriesName?: string; lineName?: string; n?: number; spec?: Partial<DesignSpec>; year?: number },
): TemplateCtx {
  const ser = opts.series;
  const line = opts.lineName ?? (ser?.lineId ? S.lineups?.find((l) => l.id === ser.lineId)?.name || '' : '');
  return {
    brand: companyMark(S),
    line,
    series: opts.seriesName ?? ser?.name ?? companyMark(S),
    gen: coreGeneration(S, ser?.id, opts.spec?.base),
    n: opts.n ?? ser?.nextN ?? 1,
    freqMhz: opts.spec?.freq ?? 16,
    year: opts.year ?? gameYear(S),
    suffix: opts.spec?.variantSuffix ?? '',
  };
}

export function previewTemplate(
  S: GameState,
  opts: { seriesName: string; template: string; nextN: number; step: number; lineId?: number; year?: number },
): { samples: string[]; tooLong: boolean } {
  const lineName = opts.lineId ? S.lineups?.find((l) => l.id === opts.lineId)?.name || '' : '';
  const y = opts.year ?? gameYear(S);
  const clocks = y < 1980 ? [2, 4, 8] : y < 1995 ? [16, 20, 25] : y < 2003 ? [233, 300, 450] : [1800, 2400, 3200];
  let tooLong = false;
  const samples = clocks.map((mhz, i) => {
    const ctx: TemplateCtx = {
      brand: companyMark(S),
      line: lineName,
      series: opts.seriesName || '86',
      gen: 1,
      n: opts.nextN + i * Math.max(1, opts.step),
      freqMhz: mhz,
      year: y,
      suffix: '',
    };
    const raw = renderTemplateRaw(opts.template, ctx);
    if (raw.length > MAX_MODEL_NAME) tooLong = true;
    return raw.slice(0, MAX_MODEL_NAME).trim();
  });
  return { samples, tooLong };
}

export function modelKey(name: string, rev?: string): string {
  return name.trim().toLowerCase() + '|' + normalizeRev(rev).toLowerCase();
}

export function isModelNameTaken(
  S: GameState,
  name: string,
  rev?: string,
  ignore?: { productId?: number; projectId?: number },
): boolean {
  const trimmed = name.trim();
  if (!trimmed) return false;
  const target = modelKey(trimmed, rev);
  for (const p of S.products) {
    if (ignore?.productId === p.id) continue;
    if (modelKey(p.name, p.rev) === target) return true;
  }
  for (const pr of S.projects) {
    if (ignore?.projectId === pr.id) continue;
    if (modelKey(pr.name, pr.rev ?? pr.spec.rev) === target) return true;
  }
  return false;
}

export function uniqueModelName(
  S: GameState,
  candidate: string,
  opts?: { series?: Series; spec?: Partial<DesignSpec>; rev?: string; ignore?: { productId?: number; projectId?: number } },
): { name: string; modelNo?: number } {
  const rev = opts?.rev ?? opts?.spec?.rev;
  const ser = opts?.series;
  const baseTrim = candidate.trim().slice(0, MAX_MODEL_NAME).trim();
  if (baseTrim && !isModelNameTaken(S, baseTrim, rev, opts?.ignore)) {
    return { name: baseTrim, modelNo: ser ? ser.nextN : undefined };
  }
  if (ser && ser.template.includes('{n}')) {
    const step = Math.max(1, ser.step || 1);
    for (let k = 0; k < 200; k++) {
      const n = ser.nextN + k * step;
      const cand = renderTemplate(ser.template, buildTemplateCtx(S, { series: ser, n, spec: opts?.spec }));
      if (cand && !isModelNameTaken(S, cand, rev, opts?.ignore)) return { name: cand, modelNo: n };
    }
  }
  const stem = baseTrim || (ser && !ser.system ? ser.name : 'CPU');
  for (let i = 2; i <= 999; i++) {
    const suf = '-' + i;
    const cand = stem.slice(0, MAX_MODEL_NAME - suf.length).trim() + suf;
    if (!isModelNameTaken(S, cand, rev, opts?.ignore)) return { name: cand };
  }
  return { name: (stem.slice(0, 24) + '-' + S.nextId).slice(0, MAX_MODEL_NAME) };
}

export function nextSeriesModelName(
  S: GameState,
  ser: Series,
  spec: Partial<DesignSpec>,
): { name: string; modelNo: number } {
  const step = Math.max(1, ser.step || 1);
  for (let k = 0; k < 200; k++) {
    const n = ser.nextN + k * step;
    const ctx = buildTemplateCtx(S, { series: ser, n, spec });
    const cand = renderTemplate(ser.template, ctx) || (ser.name + '-' + n).slice(0, MAX_MODEL_NAME);
    if (!isModelNameTaken(S, cand, spec.rev)) return { name: cand, modelNo: n };
  }
  const fallback = uniqueModelName(S, ser.name, { series: ser, spec, rev: spec.rev });
  return { name: fallback.name, modelNo: ser.nextN };
}

export function suggestAutoModelName(S: GameState, spec: Partial<DesignSpec>): string {
  const ser = spec.seriesId !== undefined ? S.series?.find((x) => x.id === spec.seriesId && !x.system) : undefined;
  if (ser) return nextSeriesModelName(S, ser, spec).name;
  const start = S.stats.cpusDeveloped + S.projects.length + 1;
  for (let n = start; n < start + 200; n++) {
    const cand = 'NOVA-' + n;
    if (!isModelNameTaken(S, cand, spec.rev)) return cand;
  }
  return uniqueModelName(S, 'NOVA-' + start, { rev: spec.rev }).name;
}

export function seriesDisplayYears(S: GameState, ser: Series): { from: number; to?: number } {
  const prods = S.products.filter((p) => p.seriesId === ser.id);
  if (!prods.length) return { from: dateOf(ser.founded).y };
  const from = Math.min(dateOf(ser.founded).y, ...prods.map((p) => dateOf(p.launch).y));
  const anyActive = prods.some((p) => p.status === 'sale' || p.status === 'contract');
  if (anyActive || S.projects.some((pr) => pr.seriesId === ser.id)) return { from };
  return { from, to: dateOf(Math.max(...prods.map((p) => p.launch))).y };
}

export function appendFormerName(item: { name: string; formerNames?: string[] }, oldName: string): void {
  const t = oldName.trim();
  if (!t || t === item.name.trim()) return;
  if (!item.formerNames) item.formerNames = [];
  if (item.formerNames[item.formerNames.length - 1] !== t) item.formerNames.push(t);
}

export function findProductOrProject(S: GameState, id: number): { kind: 'product'; item: Product } | { kind: 'project'; item: Project } | null {
  const prod = S.products.find((p) => p.id === id);
  if (prod) return { kind: 'product', item: prod };
  const proj = S.projects.find((p) => p.id === id);
  if (proj) return { kind: 'project', item: proj };
  return null;
}
