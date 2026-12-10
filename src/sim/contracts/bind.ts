import type { ActiveContract } from '../../types/contracts';
import type { GameState, Product } from '../../types/state';
import { gameYf } from '../calendar';
import { evalDesign } from '../design/eval';
import { waferSize } from '../economy/fab';
import { bestPrice } from '../market/price';
import { isExclusiveContractKind, specFitsReq } from './eval';
import { shipProductContracts } from './ship';

export function formerCustomContracts(S: GameState, productId: number): ActiveContract[] {
  return (S.contracts?.history || []).filter((c) => (c.kind === 'exclusive' || c.kind === 'semi_custom') && c.productId === productId);
}

export function isFormerCustomChip(S: GameState, p: Product): boolean {
  return p.retailHold === true || formerCustomContracts(S, p.id).length > 0;
}

export function formerCustomClient(S: GameState, p: Product): string | undefined {
  return formerCustomContracts(S, p.id)[0]?.clientName;
}

function applyStatus(c: ActiveContract, pd: Product): void {
  if (isExclusiveContractKind(c.kind)) {
    if (pd.status === 'sale') pd.wasRetail = true;
    pd.status = 'contract';
    pd.retailHold = false;
  } else {
    // Serial OEM: a leftover custom SKU must behave like any other bound commercial chip.
    if (pd.status === 'disc' || pd.status === 'contract') pd.status = 'sale';
    pd.retailHold = false;
  }
}

export function unbindProduct(S: GameState, c: ActiveContract, prod: Product): void {
  const still = (S.contracts?.active || []).find((x) => x.status === 'active' && x.id !== c.id && x.productId === prod.id);
  if (still) {
    prod.contractId = still.id;
    return;
  }
  prod.contractId = undefined;
  if (prod.status === 'contract') {
    // T-28: a commercial chip that was on the shelf before the exclusive deal goes back to retail;
    // only a chip developed for this client stays off the shelf.
    const custom = isExclusiveContractKind(c.kind) && !prod.wasRetail;
    prod.wasRetail = undefined;
    prod.status = custom ? 'disc' : 'sale';
    prod.noSaleDays = 0;
    if (custom && prod.stock > 0) prod.retailHold = true;
  }
}

export function attachProduct(S: GameState, c: ActiveContract, pd: Product): void {
  c.productId = pd.id;
  pd.contractId = c.id;
  applyStatus(c, pd);
  const yf = gameYf(S);
  const freshEval = evalDesign(pd.spec, yf, waferSize(S));
  if (pd.price <= 0) pd.price = bestPrice(S, pd, freshEval.suggestedPrice);
  if (c.lines === undefined) c.lines = 0;
  shipProductContracts(S, pd.id);
}

export function sameOrBetterChip(S: GameState, c: ActiveContract, next: Product): boolean {
  const cur = c.productId !== undefined ? S.products.find((p) => p.id === c.productId) : undefined;
  const yf = gameYf(S);
  const w = waferSize(S);
  const ev = evalDesign(next.spec, yf, w);
  if (!specFitsReq(next.spec, ev, c.req).ok) return false;
  if (!cur) return true;
  const ev0 = evalDesign(cur.spec, yf, w);
  return ev.perf + 1e-9 >= ev0.perf && ev.power <= ev0.power + 1e-9 && ev.temp <= ev0.temp + 0.5;
}

export function eligibleSwapProducts(S: GameState, c: ActiveContract): Product[] {
  const yf = gameYf(S);
  const w = waferSize(S);
  const wantExcl = isExclusiveContractKind(c.kind);
  const active = (S.contracts?.active || []).filter((x) => x.status === 'active');
  return S.products.filter((p) => {
    if (p.status === 'recalled') return false;
    if (c.productId === p.id) return true;
    if (p.status === 'contract') return false;
    if (wantExcl && active.some((x) => x.productId === p.id)) return false;
    return specFitsReq(p.spec, evalDesign(p.spec, yf, w), c.req).ok;
  });
}

/**
 * T-28 (audit 058 #2): price factor of a swap. 1 before the first delivery or for a same-or-better chip.
 * A slower chip that still meets the spec is allowed, but the client re-prices the deal by (perf ratio)², floor 25 %,
 * so trading the winning chip for a cheap one never raises the margin (dealer bot).
 */
export function swapPriceFactor(S: GameState, c: ActiveContract, next: Product): number {
  if ((c.unitsDelivered || 0) < 0.5 || sameOrBetterChip(S, c, next)) return 1;
  const cur = c.productId !== undefined ? S.products.find((p) => p.id === c.productId) : undefined;
  if (!cur) return 1;
  const yf = gameYf(S);
  const w = waferSize(S);
  const r = evalDesign(next.spec, yf, w).perf / Math.max(1e-9, evalDesign(cur.spec, yf, w).perf);
  return Math.max(0.25, Math.min(1, r * r));
}

export function canSwapContractChip(S: GameState, c: ActiveContract, productId: number): { ok: boolean; reason?: string; factor?: number } {
  if (c.status !== 'active') return { ok: false, reason: 'notFound' };
  const pd = S.products.find((p) => p.id === productId);
  if (!pd) return { ok: false, reason: 'badTarget' };
  if (c.productId === productId) return { ok: true, factor: 1 };
  if (!eligibleSwapProducts(S, c).some((x) => x.id === productId)) return { ok: false, reason: 'badTarget' };
  return { ok: true, factor: swapPriceFactor(S, c, pd) };
}

export function swapContractChip(S: GameState, cid: number, productId: number): { ok: boolean; reason?: string } {
  const c = (S.contracts?.active || []).find((x) => x.id === cid && x.status === 'active');
  if (!c) return { ok: false, reason: 'notFound' };
  const allowed = canSwapContractChip(S, c, productId);
  if (!allowed.ok) return allowed;
  if (c.productId === productId) return { ok: true };
  const next = S.products.find((p) => p.id === productId);
  if (!next) return { ok: false, reason: 'badTarget' };
  const f = allowed.factor ?? 1;
  if (f < 1) c.unitPrice = Math.round(c.unitPrice * f * 100) / 100;
  if (c.productId !== undefined) {
    const prev = S.products.find((p) => p.id === c.productId);
    if (prev) unbindProduct(S, c, prev);
  }
  if (c.projectId !== undefined) {
    const pr = S.projects.find((x) => x.id === c.projectId);
    if (pr && pr.contractId === c.id) pr.contractId = undefined;
    c.projectId = undefined;
  }
  attachProduct(S, c, next);
  return { ok: true };
}
