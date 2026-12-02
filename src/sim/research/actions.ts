import { ARCH } from '../../data/arch';
import { MEMGENS } from '../../data/memgen';
import {
  LICENSE_AFTER, LICENSE_FEE, LICENSE_NODE_AFTER, LICENSE_NODE_FEE, LICENSE_NODE_ROYALTY, LICENSE_ROYALTY, LICENSE_YEARS, MAX_ACTIVE, PROTO_YEARS, ROYALTY_CAP, START_CASH, START_STAFF,
} from '../../data/research';
import type { DesignSpec } from '../../types/design';
import type { TechCat } from '../../types/ids';
import type { GameState } from '../../types/state';
import { gameYf, yearFrac } from '../calendar';
import { achTech } from '../achievements';
import { fmtMoney } from '../format';
import { spend } from '../economy/spend';
import { news } from '../tick/news';
import { findTech, isDone, TECH_LISTS, techCross, techKey, techPrereq } from './catalog';
import { allocate, drawRisk, jobSpeed, rnd, staffDay, staffNeed, techQuote } from './model';

export { TECH_CATS, TECH_LISTS, techPrereq, techCross, techKey, findTech } from './catalog';
export type { TechItem } from './catalog';

export function archList(S: GameState): string[] {
  return ARCH.filter((a) => S.researched.arch[a.id]).map((a) => a.id);
}

/** Researched ids of a category, in data order. */
export function researchedList(S: GameState, cat: TechCat): string[] {
  const done = S.researched[cat] || {};
  return TECH_LISTS[cat].filter((t) => done[t.id]).map((t) => t.id);
}

/** Newest memory interface the company can design for. */
export function bestMem(S: GameState): string {
  const l = researchedList(S, 'mem');
  return l.length ? l[l.length - 1] : MEMGENS[0].id;
}

/**
 * 0.0.2b: copies the company's research into a design spec (like `arch` before): memory interface,
 * on-die features and production technologies. Toggles the company cannot use are switched off.
 */
export function stampSpec(S: GameState, spec: DesignSpec): DesignSpec {
  spec.arch = archList(S);
  // A derivative keeps its parent's core: architecture features, ISA and pipeline.
  const parent = spec.base !== undefined ? S.products.find((p) => p.id === spec.base) : undefined;
  if (spec.base !== undefined && !parent) delete spec.base;
  if (parent) {
    const pa = parent.spec.arch || [];
    spec.arch = spec.arch.filter((a) => pa.indexOf(a) >= 0);
    spec.isa = parent.spec.isa;
    spec.pipe = parent.spec.pipe;
  }
  if (!S.researched.arch.smt) spec.smt = false;
  spec.mem = bestMem(S);
  spec.feat = researchedList(S, 'feat');
  spec.proc = researchedList(S, 'proc');
  return spec;
}

export type ResearchReason = 'prereq' | 'node' | 'proc' | 'max' | 'cash' | 'done' | 'active';

/**
 * 0.0.3b: there is no year lock. Anything whose prerequisites are met can be started; starting ahead of history
 * multiplies time and cost (see data/research.ts), starting late gives a catch-up discount.
 */
export function researchInfo(S: GameState, cat: TechCat, id: string) {
  const { item, idx } = findTech(cat, id);
  const yf = yearFrac(S.day);
  const q = techQuote(cat, id, yf);
  const done = isDone(S, cat, id);
  const active = S.researching.some((r) => r.cat === cat && r.id === id);
  const queued = rnd(S).queue.some((r) => r.cat === cat && r.id === id);
  const pre = techPrereq(cat, idx);
  const cross = techCross(cat, item);
  let reason: ResearchReason | null = null;
  const preOk = !pre.length || pre.some((p) => isDone(S, cat, p));
  const crossFail = cross.find((c) => !isDone(S, c.cat, c.id));
  if (done) reason = 'done';
  else if (active) reason = 'active';
  else if (!preOk) reason = 'prereq';
  else if (crossFail) reason = crossFail.cat === 'node' ? 'node' : 'proc';
  else if (S.researching.length >= MAX_ACTIVE) reason = 'max';
  else if (S.company.cash < q.total * START_CASH) reason = 'cash';
  const licAt = cat === 'node' ? q.H + LICENSE_NODE_AFTER : q.ship + LICENSE_AFTER;
  const licensable = !done && !active && preOk && !crossFail && yf >= licAt && q.total > 0;
  const licFee = (cat === 'node' ? LICENSE_NODE_FEE : LICENSE_FEE) * q.total;
  return {
    item, idx, cost: q.total, days: q.days, quote: q, done, active, queued, reason, pre, cross,
    can: !reason, licensable, licAt, licFee, canLicense: licensable && S.company.cash >= licFee,
  };
}

export function startResearch(S: GameState, cat: TechCat, id: string): { ok: boolean; reason?: string } {
  const inf = researchInfo(S, cat, id);
  if (!inf.can) return { ok: false, reason: inf.reason || 'done' };
  const q = inf.quote;
  S.researching.push({
    cat, id, progress: 0, days: q.days, nominal: q.nominal, mat: q.mat, matSpent: 0,
    ahead: q.ahead, risk: drawRisk(S, cat, id, q.sigma), started: S.day,
  });
  const R = rnd(S);
  (R.started = R.started || {})[techKey(cat, id)] = S.day;
  R.queue = R.queue.filter((x) => !(x.cat === cat && x.id === id));
  if (R.auto !== false) autoStaff(S);
  news(S, 'research_start', { cat, id, cost: fmtMoney(q.total) });
  return { ok: true };
}

/**
 * Auto staffing: the target follows what active research needs. Above the target, auto mode lets people leave by
 * natural attrition (no severance); only a manual cut is an immediate layoff with severance.
 */
export function autoStaff(S: GameState): void {
  const R = rnd(S);
  R.target = Math.max(START_STAFF / 2, Math.ceil(staffNeed(S)));
}

export function setStaff(S: GameState, v: number | undefined, auto?: boolean): void {
  const R = rnd(S);
  if (auto !== undefined) R.auto = !!auto;
  if (v !== undefined && Number.isFinite(+v)) { R.target = Math.max(0, Math.min(200000, Math.round(+v))); R.auto = auto ?? false; }
  if (R.auto) autoStaff(S);
}

export function queueResearch(S: GameState, cat: TechCat, id: string): boolean {
  const R = rnd(S);
  if (isDone(S, cat, id) || S.researching.some((j) => j.cat === cat && j.id === id) || R.queue.some((q) => q.cat === cat && q.id === id)) return false;
  if (R.queue.length >= 40) return false;
  R.queue.push({ cat, id });
  return true;
}

export function unqueueResearch(S: GameState, cat: TechCat, id: string): void {
  const R = rnd(S);
  R.queue = R.queue.filter((q) => !(q.cat === cat && q.id === id));
}

/** Move an active job (staff priority) or a queued item up (d < 0) or down. */
export function moveResearch(S: GameState, cat: TechCat, id: string, d: number): void {
  const mv = <T extends { cat: TechCat; id: string }>(a: T[]) => {
    const i = a.findIndex((x) => x.cat === cat && x.id === id);
    if (i < 0) return;
    const k = Math.max(0, Math.min(a.length - 1, i + (d < 0 ? -1 : 1)));
    const [x] = a.splice(i, 1);
    a.splice(k, 0, x);
  };
  mv(S.researching);
  mv(rnd(S).queue);
}

/** Abandon a job: work and materials already spent are lost. */
export function cancelResearch(S: GameState, cat: TechCat, id: string): boolean {
  const n = S.researching.length;
  S.researching = S.researching.filter((j) => !(j.cat === cat && j.id === id));
  if (S.researching.length === n) return false;
  news(S, 'research_cancel', { cat, id });
  return true;
}

/** Buy a licence for a tech the industry already ships: one-off fee + revenue royalty for some years; usable at once. */
export function licenseTech(S: GameState, cat: TechCat, id: string): { ok: boolean; reason?: string } {
  const inf = researchInfo(S, cat, id);
  if (!inf.licensable) return { ok: false, reason: inf.reason || 'lic' };
  if (!inf.canLicense) return { ok: false, reason: 'cash' };
  spend(S, 'license', inf.licFee);
  S.stats.researchSpent += inf.licFee;
  S.researched[cat] = S.researched[cat] || {};
  S.researched[cat][id] = true;
  const R = rnd(S);
  R.done[techKey(cat, id)] = S.day - Math.round(PROTO_YEARS * 365); // a licensed tech arrives as a pilot-stage process
  R.royalties.push({ key: techKey(cat, id), pct: cat === 'node' ? LICENSE_NODE_ROYALTY : LICENSE_ROYALTY, until: S.day + Math.round(LICENSE_YEARS * 365), from: 'lic' });
  unqueueResearch(S, cat, id);
  news(S, 'research_license', { cat, id, cost: fmtMoney(inf.licFee) }, 'good');
  return { ok: true };
}

/** Active royalty rate on revenue (capped). */
export function royaltyRate(S: GameState): number {
  const R = S.rnd;
  if (!R || !R.royalties.length) return 0;
  return Math.min(ROYALTY_CAP, R.royalties.filter((r) => r.until > S.day).reduce((a, r) => a + r.pct, 0));
}

/** One research day: staff, progress, materials paid with progress, hidden delays, completion, queue auto-start. */
export function researchDay(S: GameState): void {
  const R = rnd(S);
  if (R.auto !== false) autoStaff(S);
  staffDay(S);
  const alloc = allocate(S);
  const finished: number[] = [];
  S.researching.forEach((j, i) => {
    const v = jobSpeed(S, j, alloc[i]);
    if (v <= 0) return;
    const before = j.progress;
    j.progress += v;
    if (j.mat && (j.matSpent || 0) < j.mat) {
      const pay = Math.min(j.mat - (j.matSpent || 0), j.mat * (Math.min(j.progress, j.days) - Math.min(before, j.days)) / j.days);
      if (pay > 0) { spend(S, 'research', pay); S.stats.researchSpent += pay; j.matSpent = (j.matSpent || 0) + pay; }
    }
    const need = j.days * (j.risk || 1);
    if (!j.delayed && j.progress >= j.days && need > j.days + 1) {
      j.delayed = true;
      news(S, 'research_delay', { cat: j.cat, id: j.id, d: Math.round(need - j.days) }, 'warn');
    }
    if (j.progress >= need) finished.push(i);
  });
  for (let k = finished.length - 1; k >= 0; k--) {
    const j = S.researching[finished[k]];
    S.researching.splice(finished[k], 1);
    S.researched[j.cat] = S.researched[j.cat] || {};
    S.researched[j.cat][j.id] = true;
    R.done[techKey(j.cat, j.id)] = S.day;
    achTech(S, j, techQuote(j.cat, j.id, gameYf(S)).late);
    news(S, 'research_done', { cat: j.cat, id: j.id }, 'good');
    S._events.push({ type: 'toast', k: 'toast_research', p: { cat: j.cat, id: j.id } });
  }
  if (R.queue.length) {
    R.queue = R.queue.filter((q) => !isDone(S, q.cat, q.id));
    for (const q of R.queue.slice()) {
      const inf = researchInfo(S, q.cat, q.id);
      if (inf.can) startResearch(S, q.cat, q.id);
      else if (inf.reason === 'max') break;
    }
  }
}

export function setRdBudget(S: GameState, v: number): void {
  S.company.rdBudget = Math.max(0, Math.round(+v || 0));
}
