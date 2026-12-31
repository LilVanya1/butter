import { FIRST_USE_SLIP } from '../../data/research';
import type { TechCat } from '../../types/ids';
import { maturity } from '../research/model';
import { DERIV_COST, DERIV_DAYS, PROJECT_SLOTS } from '../../data/economy';
import type { DesignEval, DesignSpec } from '../../types/design';
import type { GameState, Product, Project } from '../../types/state';
import { gameYf } from '../calendar';
import { evalDesign } from '../design/eval';
import { dieModel, validLayout } from '../design/floorplan/layout';
import { pkgById } from '../../data/lookup';
import { waferSize } from '../economy/fab';
import { fmtMoney, fmtPerf } from '../format';
import { clamp } from '../math';
import { bestPrice, estimateDemand } from '../market/price';
import { stampSpec } from '../research/actions';
import { news } from '../tick/news';
import { onPlatformProductShip } from '../platform/actions';
import { seriesById } from '../series/actions';
import {
  isModelNameTaken, MAX_MODEL_NAME, nextSeriesModelName, normalizeRev, suggestAutoModelName, uniqueModelName,
} from '../series/naming';

function logicPerCore(spec: DesignSpec, T: number): number {
  return T * (spec.igpu ? 0.75 : 1) / Math.max(1, spec.cores);
}

/** 0.0.2b: largest core (transistors per core) a derivative of `parent` may have: +15% (cache, small fixes). */
export function derivLimit(parent: Product): number {
  return logicPerCore(parent.spec, parent.transistors) * 1.15;
}

/**
 * 0.0.2b: a derivative (386SX, 486DX2, Celeron, a shrink) reuses a shipped core (`spec.base`): it inherits the
 * parent's architecture, ISA and pipeline and may be at most 15% bigger per core.
 */
export function isDerivative(S: GameState, spec: DesignSpec, T: number): boolean {
  if (spec.base === undefined) return false;
  const parent = S.products.find((p) => p.id === spec.base);
  return !!parent && logicPerCore(spec, T) <= derivLimit(parent);
}

/** Techs used by a design that are still in prototype or pilot stage. */
export function freshTechs(S: GameState, spec: DesignSpec): string[] {
  const used: [TechCat, string][] = [['node', spec.node], ['trans', spec.trans], ['pkg', spec.pkg]];
  if (spec.mem) used.push(['mem', spec.mem]);
  (spec.arch || []).forEach((a) => used.push(['arch', a]));
  return used.filter(([c, id]) => maturity(S, c, id) !== 'volume').map(([c, id]) => c + ':' + id);
}

const REV_DAYS = 0.25;
const REV_COST = 0.22;

/** Same silicon, retuned: node, transistors, cores, caches and architecture blocks unchanged, die within ±10%. */
export function isMinorRevision(par: DesignSpec, spec: DesignSpec): boolean {
  const same = (a?: string[], b?: string[]) => (a || []).slice().sort().join() === (b || []).slice().sort().join();
  return par.node === spec.node && par.trans === spec.trans && par.cores === spec.cores && par.l1 === spec.l1
    && par.l2 === spec.l2 && par.l3 === spec.l3 && !!par.smt === !!spec.smt && !!par.fpu === !!spec.fpu
    && !!par.igpu === !!spec.igpu && same(par.arch, spec.arch) && Math.abs(spec.area - par.area) <= par.area * 0.1 + 0.5;
}

/** evalDesign + company context: research stamped into the spec, derivative discount on time and cost. */
/** Clamps numeric spec fields into their legal ranges (a hostile or broken command must not reach the cost model:
 * found by the monkey fuzzer — area −1e9 gave a NaN unit cost). Mutates and returns the spec. */
export function sanitizeSpec(spec: DesignSpec): DesignSpec {
  const pkg = pkgById(spec.pkg);
  const num = (v: unknown, lo: number, hi: number, dflt: number) => (v != null && Number.isFinite(+(v as number)) ? clamp(+(v as number), lo, hi) : dflt);
  spec.area = num(spec.area, 2, pkg?.maxArea || 900, Math.min(12, pkg?.maxArea || 12));
  spec.freq = num(spec.freq, 0.01, 1e5, 1);
  spec.cores = Math.round(num(spec.cores, 1, 1024, 1));
  spec.l1 = num(spec.l1, 0, 1e4, 0);
  spec.l2 = num(spec.l2, 0, 1e6, 0);
  spec.l3 = num(spec.l3, 0, 1e6, 0);
  return spec;
}

export function planDesign(S: GameState, spec: DesignSpec): DesignEval {
  sanitizeSpec(spec);
  stampSpec(S, spec);
  const e = evalDesign(spec, gameYf(S), waferSize(S));
  if (spec.base !== undefined) {
    const inherited = S.products.find(p => p.id === spec.base)?.spec.layout;
    if (inherited && validLayout(dieModel(spec), inherited)) spec.layout = inherited;
    else delete spec.layout;
  } else if (spec.layout !== undefined) {
    if (!validLayout(dieModel(spec), spec.layout)) e.errors.push('layoutInvalid');
    else spec.layout = { version: 1, order: [...spec.layout.order] };
  }
  if (spec.base !== undefined && !isDerivative(S, spec, e.transistors)) e.errors.push('derivTooBig');
  else if (isDerivative(S, spec, e.transistors)) {
    e.derivative = true;
    const par = S.products.find((p) => p.id === spec.base);
    if (par && isMinorRevision(par.spec, spec)) {
      // A new stepping (e.g. 486DX → 486DX "C-step", Pentium 60 → 66): validation and masks for a few layers,
      // ~3–6 months and about a quarter of the cost of a new derivative design.
      e.minorRev = true;
      e.rdDays = Math.max(90, Math.round(e.rdDays * REV_DAYS));
      e.rdCost *= REV_COST;
    } else {
      e.rdDays = Math.max(90, Math.round(e.rdDays * DERIV_DAYS));
      e.rdCost *= DERIV_COST;
    }
  }
  // 0.0.3b: first products on a fresh (prototype / pilot) technology take longer — bring-up, errata, respins.
  const fresh = freshTechs(S, spec);
  // Engineering against an unfinished process started ahead of its historical
  // date requires extra verification. Use the same lead as the research quote.
  if (S.setup?.marketRules === 2) {
    const process = S.researching.find(job => job.cat === 'node' && job.id === spec.node);
    const rework = FIRST_USE_SLIP * clamp(process?.ahead ?? 0, 0, 1);
    if (rework > 0) {
      e.rdCost *= 1 + rework;
      e.rdDays = Math.round(e.rdDays * (1 + rework));
    }
  }
  if (fresh.length) { e.rdDays = Math.round(e.rdDays * (1 + FIRST_USE_SLIP * Math.min(3, fresh.length))); e.fresh = fresh; }
  if (S.foundry?.bizModel === 'fabless') {
    e.fabPerWafer = 0;
    e.fullUnitCost = e.unitCost;
  }
  return e;
}

/**
 * 0.0.2b: a design may target a process that is still being researched (co-development, as Intel did with
 * P5 on 0.8 µm); the project then waits for the process before it can ship.
 */
export function nodeAvailable(S: GameState, id: string): boolean {
  return !!S.researched.node[id] || S.researching.some((r) => r.cat === 'node' && r.id === id);
}

export function startDesign(S: GameState, spec: DesignSpec): { ok: boolean; reason?: string; project?: Project } {
  const selected = seriesById(S, spec.seriesId);
  if (spec.seriesId !== undefined && !selected) return { ok: false, reason: 'notFound' };
  const parent = S.products.find(x => x.id === spec.base);
  let ser = selected ?? seriesById(S, parent?.seriesId);
  if (ser?.archived) return { ok: false, reason: 'seriesArchived' };
  if (ser?.system) ser = undefined;
  if (!nodeAvailable(S, spec.node) || !S.researched.trans[spec.trans] || !S.researched.pkg[spec.pkg]) return { ok: false, reason: 'tech' };
  if (spec.name !== undefined && (typeof spec.name !== 'string' || spec.name.trim().length > MAX_MODEL_NAME))
    return { ok: false, reason: 'nameLong' };
  spec = { ...spec };
  const e = planDesign(S, spec);
  if (e.errors.length) return { ok: false, reason: e.errors[0] };
  if (S.projects.length >= PROJECT_SLOTS) return { ok: false, reason: 'projSlots' };
  if (S.company.cash < e.rdCost * 0.1) return { ok: false, reason: 'cash' };
  const rev = normalizeRev(spec.rev) || undefined;
  const suffix = (spec.variantSuffix || '').trim().slice(0, 12) || undefined;
  const raw = (spec.name || '').trim().slice(0, MAX_MODEL_NAME).trim();
  let name = raw;
  let modelNo: number | undefined;
  if (!name) {
    if (ser) {
      const gen = nextSeriesModelName(S, ser, { ...spec, seriesId: ser.id, variantSuffix: suffix, rev });
      name = gen.name;
      modelNo = gen.modelNo;
    } else {
      name = suggestAutoModelName(S, { ...spec, rev });
    }
  } else if (isModelNameTaken(S, name, rev)) {
    const uniq = uniqueModelName(S, name, { series: ser, spec, rev });
    name = uniq.name;
    modelNo = uniq.modelNo;
  } else if (ser && !rev) {
    modelNo = ser.nextN;
  }
  if (ser && !rev && modelNo !== undefined) {
    ser.nextN = Math.max(ser.nextN, modelNo + Math.max(1, ser.step || 1));
  }
  const brand = ser ? ser.name : (spec.brand || '').trim();
  const cleanSpec = JSON.parse(JSON.stringify(spec)) as DesignSpec;
  cleanSpec.name = name;
  cleanSpec.brand = brand;
  if (ser) cleanSpec.seriesId = ser.id;
  else delete cleanSpec.seriesId;
  if (rev) cleanSpec.rev = rev;
  else delete cleanSpec.rev;
  if (suffix) cleanSpec.variantSuffix = suffix;
  else delete cleanSpec.variantSuffix;
  const p: Project = {
    id: S.nextId++, name, brand, spec: cleanSpec, est: e,
    progress: 0, days: e.rdDays, invest: 1, spent: 0, baseDaily: e.rdCost / e.rdDays, started: S.day,
    contractId: undefined, seriesId: ser?.id, modelNo, variantSuffix: suffix, rev,
  };
  S.projects.push(p);
  const milestone=S.seriesPlan?.find(x=>!x.done && x.seriesId===p.seriesId && x.name.toLowerCase()===p.name.toLowerCase());
  if(milestone){milestone.done=true;milestone.projectId=p.id;}
  news(S, 'design_start', { name, days: e.rdDays, cost: fmtMoney(e.rdCost) });
  return { ok: true, project: p };
}

export function setInvest(S: GameState, pid: number, v: number): void {
  S.projects.forEach((p) => { if (p.id === pid) p.invest = clamp(+v || 1, 0.25, 3); });
}

export function cancelProject(S: GameState, pid: number): void {
  const p = S.projects.filter((x) => x.id === pid)[0];
  if (!p) return;
  S.projects = S.projects.filter((x) => x.id !== pid);
  for (const item of S.seriesPlan ?? []) if (item.projectId === pid) {
    delete item.projectId;
    delete item.done;
  }
  news(S, 'design_cancel', { name: p.name, spent: fmtMoney(p.spent) }, 'warn');
}

export function releaseProduct(S: GameState, p: Project): Product {
  const yf = gameYf(S);
  const e = evalDesign(p.spec, yf, waferSize(S));
  if (p.est && p.est.derivative) e.derivative = true;
  const prod: Product = {
    id: p.id, name: p.name, brand: p.brand, spec: p.spec, perf: e.perf, power: e.power, temp: e.temp, ipc: e.ipc,
    transistors: e.transistors, yield: e.yield, unitCost: e.unitCost, dpw: e.dpw, waferCost: e.waferCost, atp: e.atp,
    launchRep: S.series?.find(s => !s.system && s.id === p.seriesId)?.rep,
    price: 0, lines: 0, status: 'sale', stock: 0, launch: S.day,
    sold: 0, revenue: 0, profit: 0, pop: 1, rep: 1, avgSales: 0, noSaleDays: 0, seg: {}, peakShare: 0,
    heatLevel: 0, incidents: 0, rdCost: p.spent, monthSold: 0, invWarn: false,
    seriesId: p.seriesId, modelNo: p.modelNo, variantSuffix: p.variantSuffix, rev: p.rev,
  };
  prod.price = Math.round(bestPrice(S, prod, e.suggestedPrice) * 100) / 100;
  prod.avgSales = Math.max(1, estimateDemand(S, prod) * 0.8);
  S.products.push(prod);
  S.stats.cpusDeveloped++;
  onPlatformProductShip(S, prod);
  news(S, 'launch', { name: prod.name, perf: fmtPerf(prod.perf), price: fmtMoney(prod.price) }, 'good');
  S._events.push({ type: 'toast', k: 'toast_launch', p: { name: prod.name } });
  return prod;
}
