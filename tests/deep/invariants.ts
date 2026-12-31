// Engine invariants: rules that must hold after every simulated day, whatever the player does.
// Used by the fuzzers, the bot harness and the vitest suites. A violation carries the rule id so a failing run
// prints seed + day + rule (see tests/deep/harness.ts).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { dateOf } from '../../src/sim/calendar';
import { effectiveFoundryLines } from '../../src/sim/foundry/actions';
import { perLineGood } from '../../src/sim/production/alloc';
import { contractAheadDays, TUNE } from '../../src/sim/production/auto';
import { modelKey } from '../../src/sim/series/naming';
import type { GameState } from '../../src/types/state';

export interface Violation { rule: string; msg: string }
export interface Snap {
  day: number;
  quotaLines: number;
  sold: Map<number, number>;
  revenue: Map<number, number>;
  delivered: Map<number, number>;
  cpusSold: number;
  totalRevenue: number;
  done: number;
  histLen: number;
  monthsLen: number;
  contractDelivByProduct: Map<number, number>;
  status: Map<number, string>;
}

const fin = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
const EPS = 1e-6;
const STATUSES = new Set(['sale', 'disc', 'recalled', 'contract']);
const CSTAT = new Set(['active', 'completed', 'breached', 'abandoned']);
const TSTAT = new Set(['open', 'awarded_player', 'awarded_rival', 'expired']);

function delivByProduct(S: GameState): Map<number, number> {
  const m = new Map<number, number>();
  for (const c of [...(S.contracts?.active || []), ...(S.contracts?.history || [])]) {
    if (c.productId === undefined) continue;
    m.set(c.productId, (m.get(c.productId) || 0) + c.unitsDelivered);
  }
  return m;
}

export function snap(S: GameState): Snap {
  return {
    day: S.day,
    quotaLines: S.foundry?.quotaLines ?? 0,
    sold: new Map(S.products.map((p) => [p.id, p.sold])),
    revenue: new Map(S.products.map((p) => [p.id, p.revenue])),
    delivered: new Map((S.contracts?.active || []).map((c) => [c.id, c.unitsDelivered])),
    cpusSold: S.stats.cpusSold,
    totalRevenue: S.stats.totalRevenue,
    done: Object.keys(S.rnd?.done || {}).length,
    histLen: S.history.length,
    monthsLen: S.months.length,
    contractDelivByProduct: delivByProduct(S),
    status: new Map(S.products.map((p) => [p.id, p.status])),
  };
}

// Production runs before monthly billing. If renewal failed, use the reservation
// that covered that run, but keep the production day's shortage and WSA status.
function productionPool(S: GameState, prev?: Snap): number {
  const f = S.foundry;
  if (f?.bizModel === 'fabless' && f.quotaLines === 0 && prev && prev.quotaLines > 0
      && prev.day + 1 === S.day && dateOf(S.day).d === 1) {
    return effectiveFoundryLines({ ...S, foundry: { ...f, quotaLines: prev.quotaLines } });
  }
  return effectiveFoundryLines(S);
}

/** Day-flow rules (production, shipping) only hold after a simulated day, not right after a player command. */
const FLOW = new Set(['product.closed.noProduction', 'lines.used<=pool', 'fab.used<=pool', 'contract.drainsStock', 'contract.pinsRun', 'contract.starved', 'inventoryValue=Σstock×cost']);

export function checkState(S: GameState, afterCommand = false, prev?: Snap): Violation[] {
  const v: Violation[] = [];
  const bad = (rule: string, msg: string) => { if (!(afterCommand && FLOW.has(rule))) v.push({ rule, msg }); };
  const c = S.company;
  if (!fin(c.cash)) bad('cash.finite', String(c.cash));
  if (!fin(c.debt) || c.debt < -EPS) bad('debt.nonneg', String(c.debt));
  if (!fin(c.brand) || c.brand < -EPS || c.brand > 100 + EPS) bad('brand.range', String(c.brand));
  if (!fin(c.rdBudget) || c.rdBudget < 0) bad('rdBudget.nonneg', String(c.rdBudget));
  if (!Number.isInteger(S.day) || S.day < 0) bad('day.int', String(S.day));
  if (!Number.isInteger(S.fab.lines) || S.fab.lines < 0) bad('fab.lines.int', String(S.fab.lines));
  if (!fin(S.negDays) || S.negDays < 0) bad('negDays.nonneg', String(S.negDays));
  if (S.negDays >= 60 && !S.gameOver) bad('bankrupt.after60', `negDays ${S.negDays}`);

  const pool = productionPool(S, prev);
  const f = S.foundry;
  if (f && (f.leasedOutLines < 0 || f.leasedOutLines > S.fab.lines + EPS)) bad('foundry.lease<=lines', `${f.leasedOutLines}/${S.fab.lines}`);
  if (f && (!fin(f.quotaLines) || f.quotaLines < 0)) bad('foundry.quota.nonneg', String(f.quotaLines));

  const ids = new Set<number>();
  let prodSum = 0;
  const active = (S.contracts?.active || []).filter((x) => x.status === 'active');
  for (const p of S.products) {
    const tag = `${p.name}#${p.id}`;
    if (ids.has(p.id)) bad('product.id.unique', tag);
    ids.add(p.id);
    if (!STATUSES.has(p.status)) bad('product.status.enum', `${tag} ${p.status}`);
    if (!fin(p.stock) || p.stock < -1e-3) bad('product.stock.nonneg', `${tag} ${p.stock}`);
    if (!fin(p.price) || p.price < 0) bad('product.price.nonneg', `${tag} ${p.price}`);
    if (!Number.isInteger(p.lines) || p.lines < 0) bad('product.pin.int', `${tag} ${p.lines}`);
    if (!fin(p.prodLines ?? 0) || (p.prodLines ?? 0) < -EPS) bad('product.prodLines.nonneg', `${tag} ${p.prodLines}`);
    if (!fin(p.unitCost) || p.unitCost <= 0) bad('product.unitCost.pos', `${tag} ${p.unitCost}`);
    if (!fin(p.yield) || p.yield <= 0 || p.yield > 1 + EPS) bad('product.yield.range', `${tag} ${p.yield}`);
    if (!fin(p.avgSales) || p.avgSales < 0) bad('product.avgSales.nonneg', `${tag} ${p.avgSales}`);
    if (!fin(p.sold) || p.sold < 0 || !fin(p.revenue) || p.revenue < -EPS) bad('product.sold.nonneg', tag);
    for (const k of Object.keys(p.seg || {})) if (!fin(p.seg[k]) || p.seg[k] < -EPS || p.seg[k] > 1 + EPS) bad('product.share.range', `${tag} ${k}=${p.seg[k]}`);
    prodSum += p.prodLines || 0;
    const bound = active.filter((x) => x.productId === p.id);
    if (p.status === 'contract' && !bound.length) bad('contract.status<=>binding', `${tag} is 'contract' without an active contract`);
    if (p.contractId !== undefined && !bound.some((x) => x.id === p.contractId)) bad('product.contractId.dangling', `${tag} -> ${p.contractId}`);
    // stock drain: contracts ship before the market, so stock and an unmet remainder cannot coexist at day end
    if (bound.length && (p.status === 'sale' || p.status === 'contract')) {
      const rem = bound.reduce((a, x) => a + Math.max(0, x.unitsTotal - x.unitsDelivered), 0);
      // T-28: a retail chip keeps its daily retail floor on the shelf (contracts/ship.ts retailReserve)
      const shelf = p.status === 'sale' && !p.retailHold ? p.avgSales * TUNE.floor * 1.2 + 1 : 0;
      if (Math.min(rem, p.stock - shelf) > 1) bad('contract.drainsStock', `${tag} stock ${p.stock.toFixed(0)} while ${rem.toFixed(0)} owed`);
      // T-28 (audit 058 #5): an auto-allocated contract that is behind schedule must get lines while auto lines run elsewhere
      const behindOn = (q: { id: number }) => active.some((x) => x.productId === q.id && x.unitsTotal - x.unitsDelivered > 1 && contractAheadDays(S, x) < 0);
      // a contract that closed in today's step still shows the lines it pinned until tomorrow's allocation (production runs before contracts ship)
      const closedToday = (q: { id: number }) => (S.contracts?.history || []).some((h) => h.productId === q.id && h.closedDay === S.day);
      const autoElsewhere = S.products.some((q) => q.id !== p.id && q.lines === 0 && (q.prodLines || 0) > 0.5 && !behindOn(q) && !closedToday(q) && !active.some((x) => x.productId === q.id && (x.lines || 0) > 0));
      const unpinned = p.lines === 0 && bound.every((x) => (x.lines || 0) === 0);
      if (unpinned && autoElsewhere && perLineGood(p) > EPS && (p.prodLines || 0) < 1e-6 && p.stock < 1 && bound.some((x) => x.unitsTotal - x.unitsDelivered > 1 && contractAheadDays(S, x) < 0)) {
        bad('contract.starved', `${tag} 0 lines while behind schedule and auto lines run on other chips`);
      }
      const pin = (p.lines || 0) + bound.reduce((a, x) => a + (x.lines || 0), 0);
      // A reservation that never actually runs (wrong status, leftover pin on a closed SKU, etc.)
      if (pin > 0 && rem > 1 && pool > EPS && perLineGood(p) > EPS && (p.prodLines || 0) < 1e-6 && p.stock < rem - 1) {
        bad('contract.pinsRun', `${tag} pin ${pin} but prodLines 0, stock ${p.stock.toFixed(0)}, owed ${rem.toFixed(0)}`);
      }
    }
    for (const x of bound) if (p.status !== 'sale' && p.status !== 'contract') bad('contract.productShippable', `${tag} ${p.status} bound to #${x.id}`);
  }
  if (prodSum > pool + 1e-6) bad('lines.used<=pool', `${prodSum.toFixed(3)} > ${pool}`);
  if (fin(S.fab.used) && (S.fab.used as number) > pool + 1e-6) bad('fab.used<=pool', `${S.fab.used} > ${pool}`);

  const pids = new Set<number>();
  for (const pr of S.projects) {
    if (pids.has(pr.id) || ids.has(pr.id)) bad('project.id.unique', `${pr.name}#${pr.id}`);
    pids.add(pr.id);
    if (!fin(pr.progress) || pr.progress < 0) bad('project.progress.nonneg', `${pr.name} ${pr.progress}`);
    if (!fin(pr.days) || pr.days <= 0) bad('project.days.pos', `${pr.name} ${pr.days}`);
    if (!(pr.invest >= 0.25 && pr.invest <= 3)) bad('project.invest.range', `${pr.name} ${pr.invest}`);
    if (pr.contractId !== undefined && !active.some((x) => x.id === pr.contractId && x.projectId === pr.id)) bad('project.contractId.dangling', `${pr.name} -> ${pr.contractId}`);
  }
  const maxId = Math.max(
    0,
    ...S.products.map((p) => p.id),
    ...S.projects.map((p) => p.id),
    ...(S.series || []).map((s) => s.id),
    ...(S.lineups || []).map((l) => l.id),
  );
  if (S.nextId <= maxId) bad('nextId>maxId', `${S.nextId} <= ${maxId}`);

  const serIds = new Set<number>();
  for (const s of S.series || []) {
    if (serIds.has(s.id)) bad('series.id.unique', `${s.name}#${s.id}`);
    serIds.add(s.id);
  }
  const mkeys = new Set<string>();
  for (const p of S.products) {
    const k = modelKey(p.name, p.rev);
    if (mkeys.has(k)) bad('product.name.unique', `${p.name} (${p.rev || ''})`);
    mkeys.add(k);
  }
  for (const pr of S.projects) {
    const rev = pr.rev ?? pr.spec.rev;
    const k = modelKey(pr.name, rev);
    if (mkeys.has(k)) bad('product.name.unique', `${pr.name} (${rev || ''})`);
    mkeys.add(k);
  }

  for (const j of S.researching) if (!fin(j.progress) || j.progress < 0 || !fin(j.days) || j.days <= 0) bad('research.job.finite', `${j.cat}:${j.id}`);
  if (S.rnd && (!fin(S.rnd.staff) || S.rnd.staff < 0)) bad('rnd.staff.nonneg', String(S.rnd?.staff));
  const keys = new Set(S.researching.map((j) => j.cat + ':' + j.id));
  if (keys.size !== S.researching.length) bad('research.job.unique', [...keys].join(','));
  for (const j of S.researching) if (S.researched[j.cat]?.[j.id]) bad('research.notTwice', `${j.cat}:${j.id} researched and in progress`);

  const cids = new Set<number>();
  for (const x of [...(S.contracts?.active || []), ...(S.contracts?.history || [])]) {
    if (cids.has(x.id)) bad('contract.id.unique', String(x.id));
    cids.add(x.id);
    if (!CSTAT.has(x.status)) bad('contract.status.enum', x.status);
    if (!fin(x.unitsDelivered) || x.unitsDelivered < -EPS || x.unitsDelivered > x.unitsTotal + 0.5) bad('contract.delivered<=total', `#${x.id} ${x.unitsDelivered}/${x.unitsTotal}`);
    if (x.endDay < x.signedDay) bad('contract.endAfterSign', `#${x.id}`);
    if (!Number.isInteger(x.lines ?? 0) || (x.lines ?? 0) < 0) bad('contract.pin.int', `#${x.id} ${x.lines}`);
    if (!fin(x.unitPrice) || x.unitPrice < 0) bad('contract.price.nonneg', `#${x.id} ${x.unitPrice}`);
    // 0.0.5b price model: a signed price never exceeds the buyer's ceiling, cost-plus fee stays within FAR limits
    if (x.refPrice !== undefined && x.unitPrice > x.req.maxPrice + 0.011) bad('contract.price<=ceiling', `#${x.id} ${x.unitPrice} > ${x.req.maxPrice}`);
    if (x.kind === 'cost_plus' && x.refPrice !== undefined && (x.costPlusMargin ?? 0) > 0.15 + EPS) bad('contract.costPlus.fee<=15%', `#${x.id} ${x.costPlusMargin}`);
    if (x.priceDown !== undefined && (!fin(x.priceDown) || x.priceDown < 0 || x.priceDown > 0.5)) bad('contract.priceDown.range', `#${x.id} ${x.priceDown}`);
  }
  for (const x of S.contracts?.active || []) {
    if (x.status !== 'active') bad('contract.activeList.onlyActive', `#${x.id} ${x.status}`);
    if (x.productId !== undefined && !ids.has(x.productId)) bad('contract.product.exists', `#${x.id} -> ${x.productId}`);
    if (x.projectId !== undefined && x.productId === undefined && !pids.has(x.projectId)) bad('contract.project.exists', `#${x.id} -> project ${x.projectId}`);
  }
  for (const t of S.contracts?.tenders || []) {
    if (!TSTAT.has(t.status)) bad('tender.status.enum', t.status);
    if (t.expiresDay < t.openDay) bad('tender.window', `#${t.id}`);
    if ((t.status === 'awarded_player' || t.status === 'awarded_rival') && !t.winnerName) bad('tender.winner', `#${t.id}`);
    if (t.refPrice !== undefined && (!fin(t.refPrice) || t.refPrice <= 0 || !fin(t.req.maxPrice) || t.req.maxPrice < t.refPrice * 0.99 || t.req.maxPrice > t.refPrice * 1.51 + 0.02)) bad('tender.price.band', `#${t.id} ref ${t.refPrice} cap ${t.req.maxPrice}`);
  }

  // 0.0.5b user satisfaction: bounded, only on consumer chips (or console deals judged as 'mid')
  for (const p of S.products) {
    if (p.sat === undefined) continue;
    if (!fin(p.sat) || p.sat < 0 || p.sat > 100) bad('sat.range', `${p.name} ${p.sat}`);
    if (!['high', 'mid', 'low', 'laptop', 'mobile'].includes(p.satSeg || '')) bad('sat.consumerOnly', `${p.name} ${p.satSeg}`);
  }
  if (S.sat?.v !== undefined && (!fin(S.sat.v) || S.sat.v < 0 || S.sat.v > 100)) bad('sat.range', `company ${S.sat.v}`);
  for (const r of S.rivals) {
    if (!fin(r.cash)) bad('rival.cash.finite', r.id);
    if (!fin(r.capacity) || r.capacity < 0) bad('rival.capacity.nonneg', `${r.id} ${r.capacity}`);
    if (!fin(r.brand) || r.brand < -EPS || r.brand > 100 + EPS) bad('rival.brand.range', `${r.id} ${r.brand}`);
    for (const q of r.products) if (!fin(q.perf) || q.perf <= 0 || !fin(q.price) || q.price <= 0 || !fin(q.sold) || q.sold < 0) bad('rival.product.finite', `${r.id}/${q.name}`);
  }
  for (const k of Object.keys(S.month.expense)) if (!fin(S.month.expense[k])) bad('month.expense.finite', k);
  for (const k of Object.keys(S.month.income)) if (!fin((S.month.income as any)[k])) bad('month.income.finite', k);
  for (const m of S.months) if (Math.abs(m.net - (m.income - m.expense)) > 1e-3 * Math.max(1, Math.abs(m.income))) bad('months.net=inc-exp', `${m.y}/${m.m}`);
  for (let i = 1; i < S.history.length; i++) if (S.history[i].day <= S.history[i - 1].day) { bad('history.monotonic', `${i}`); break; }
  const inv = S.products.reduce((a, p) => a + p.stock * p.unitCost, 0);
  if (S.inventoryValue !== undefined && Math.abs(inv - S.inventoryValue) > 1e-6 * Math.max(1, inv) + 1) bad('inventoryValue=Σstock×cost', `${S.inventoryValue} vs ${inv}`);
  for (const seg of Object.keys(S.lastShares || {})) {
    const tot = Object.values(S.lastShares[seg] || {}).reduce((a, b) => a + (b as number), 0);
    if (!fin(tot) || tot > 1.02) bad('shares.sum<=1', `${seg} ${tot}`);
  }
  return v;
}

/** Rules across one day (prev → now). */
export function checkStep(prev: Snap, S: GameState): Violation[] {
  const v: Violation[] = [];
  const bad = (rule: string, msg: string) => v.push({ rule, msg });
  if (S.day !== prev.day + 1 && !(S.gameOver && S.day === prev.day)) bad('day.+1', `${prev.day} -> ${S.day}`);
  for (const p of S.products) {
    const st0 = prev.status.get(p.id);
    const closed = (x?: string) => x === 'disc' || x === 'recalled';
    if (closed(st0) && closed(p.status) && (p.prodLines || 0) > EPS) bad('product.closed.noProduction', `${p.name} ${p.status} ${p.prodLines}`);
    const s0 = prev.sold.get(p.id);
    if (s0 !== undefined && p.sold < s0 - EPS) bad('product.sold.monotonic', `${p.name} ${s0} -> ${p.sold}`);
    const r0 = prev.revenue.get(p.id);
    if (r0 !== undefined && p.revenue < r0 - 1e-3) bad('product.revenue.monotonic', `${p.name}`);
  }
  for (const c of S.contracts?.active || []) {
    const d0 = prev.delivered.get(c.id);
    if (d0 !== undefined && c.unitsDelivered < d0 - EPS) bad('contract.delivered.monotonic', `#${c.id}`);
  }
  if (S.stats.cpusSold < prev.cpusSold - EPS) bad('stats.cpusSold.monotonic', '');
  if (S.stats.totalRevenue < prev.totalRevenue - 1e-3) bad('stats.revenue.monotonic', '');
  if (Object.keys(S.rnd?.done || {}).length < prev.done) bad('rnd.done.monotonic', '');
  // exclusive SKUs never reach the shelf: their sold delta equals their contract deliveries
  const dNow = delivByProduct(S);
  for (const p of S.products) {
    const excl = (S.contracts?.active || []).some((c) => c.status === 'active' && c.productId === p.id && (c.kind === 'exclusive' || c.kind === 'semi_custom'));
    if (!excl && !p.retailHold) continue;
    const s0 = prev.sold.get(p.id);
    if (s0 === undefined) continue;
    const dSold = p.sold - s0;
    // a chip swap moves a contract's delivered count to the new chip: never below zero for the old one
    const dDel = Math.max(0, (dNow.get(p.id) || 0) - (prev.contractDelivByProduct.get(p.id) || 0));
    if (dSold > dDel + 1e-3) bad('exclusive.noRetail', `${p.name} sold ${dSold.toFixed(1)} vs delivered ${dDel.toFixed(1)}`);
  }
  return v;
}

export const RULES = [
  'cash.finite', 'debt.nonneg', 'brand.range', 'rdBudget.nonneg', 'day.int', 'fab.lines.int', 'negDays.nonneg', 'bankrupt.after60',
  'foundry.lease<=lines', 'foundry.quota.nonneg', 'product.id.unique', 'product.status.enum', 'product.stock.nonneg', 'product.price.nonneg',
  'product.pin.int', 'product.prodLines.nonneg', 'product.unitCost.pos', 'product.yield.range', 'product.avgSales.nonneg', 'product.sold.nonneg',
  'product.share.range', 'product.closed.noProduction', 'contract.status<=>binding', 'product.contractId.dangling', 'contract.drainsStock', 'contract.pinsRun', 'contract.starved',
  'contract.productShippable', 'lines.used<=pool', 'fab.used<=pool', 'project.id.unique', 'project.progress.nonneg', 'project.days.pos',
  'project.invest.range', 'project.contractId.dangling', 'nextId>maxId', 'series.id.unique', 'product.name.unique', 'research.job.finite', 'rnd.staff.nonneg', 'research.job.unique',
  'research.notTwice', 'contract.id.unique', 'contract.status.enum', 'contract.delivered<=total', 'contract.endAfterSign', 'contract.pin.int',
  'contract.price.nonneg', 'contract.activeList.onlyActive', 'contract.product.exists', 'contract.project.exists', 'tender.status.enum',
  'tender.window', 'tender.winner', 'tender.price.band', 'contract.price<=ceiling', 'contract.costPlus.fee<=15%', 'contract.priceDown.range', 'sat.range', 'sat.consumerOnly', 'rival.cash.finite', 'rival.capacity.nonneg', 'rival.brand.range', 'rival.product.finite',
  'month.expense.finite', 'month.income.finite', 'months.net=inc-exp', 'history.monotonic', 'inventoryValue=Σstock×cost', 'shares.sum<=1',
  'day.+1', 'product.sold.monotonic', 'product.revenue.monotonic', 'contract.delivered.monotonic', 'stats.cpusSold.monotonic',
  'stats.revenue.monotonic', 'rnd.done.monotonic', 'exclusive.noRetail', 'ledger.cash', 'ledger.income', 'save.roundtrip', 'save.schema', 'save.resaveStable', 'command.throws', 'step.throws',
];
