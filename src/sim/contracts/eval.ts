import { fxAdd } from '../founder';
import { HIST_CHIPS } from '../../data/history/chips';
import type { ContractBidInput, PkgClass, Tender, TenderReq } from '../../types/contracts';
import type { DesignEval, DesignSpec } from '../../types/design';
import type { GameState, Product, Project, Rival, RivalProduct } from '../../types/state';
import { gameYf } from '../calendar';
import { evalDesign } from '../design/eval';
import { frontier } from '../design/price';
import { waferSize } from '../economy/fab';
import { clamp } from '../math';
import { histStats } from '../rivals/hist-model';
import { ensureClient } from './init';
import { bidBand, costPlusPrice, priceScoreOf, snapBid } from './pricing';

export function isExclusiveContractKind(kind: Tender['kind']): boolean {
  return kind === 'exclusive' || kind === 'semi_custom';
}

export function eligibleProductsForTender(S: GameState, tender: Tender): Product[] {
  const active = S.contracts?.active || [];
  const wantExcl = isExclusiveContractKind(tender.kind);
  return S.products.filter((p) => {
    if (p.status === 'recalled' || p.status === 'contract') return false;
    if (wantExcl) return !active.some((c) => c.status === 'active' && c.productId === p.id);
    return true;
  });
}

export function eligibleProjectsForTender(S: GameState, tender: Tender): Project[] {
  const active = S.contracts?.active || [];
  const wantExcl = isExclusiveContractKind(tender.kind);
  return S.projects.filter((pr) => {
    if (wantExcl) return !active.some((c) => c.status === 'active' && c.projectId === pr.id);
    return !active.some((c) => c.status === 'active' && c.projectId === pr.id && isExclusiveContractKind(c.kind));
  });
}

const SPEC_KEYS = ['node', 'trans', 'pkg', 'area', 'cores', 'l1', 'l2', 'l3', 'smt', 'isa', 'pipe', 'fpu', 'igpu', 'hbm', 'npu', 'base'] as const;

/** T-28 (audit 058 #8): same chip design (name and cosmetic fields aside). */
export function sameDesign(a: DesignSpec, b: DesignSpec): boolean {
  if (JSON.stringify(a.layout?.order) !== JSON.stringify(b.layout?.order)) return false;
  if (!!a.compact32 !== !!b.compact32) return false;
  if (Math.abs(a.freq - b.freq) > 1e-6 * Math.max(1, a.freq)) return false;
  return SPEC_KEYS.every((k) => (a[k] ?? null) === (b[k] ?? null) || (!a[k] && !b[k]));
}

/** A running project with the very design a «draft» bid would start again: the bid reuses it instead of cloning it. */
export function twinProject(S: GameState, tender: Tender, spec: DesignSpec): Project | undefined {
  return eligibleProjectsForTender(S, tender).find((pr) => sameDesign(pr.spec, spec));
}

export function pkgMatchesClass(pkgId: string, cls?: PkgClass): boolean {
  if (!cls || cls === 'any') return true;
  if (cls === 'compact') return pkgId === 'DIP' || pkgId === 'PLCC' || pkgId === 'BGA';
  if (cls === 'desktop') return pkgId !== 'DIP';
  if (cls === 'server') return pkgId === 'PGA' || pkgId === 'FC' || pkgId === 'LGA' || pkgId === 'MCM' || pkgId === '3D';
  return true;
}

export function specFitsReq(spec: DesignSpec, e: DesignEval, req: TenderReq): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (e.errors.length) reasons.push(...e.errors);
  if (e.perf < req.minPerf) reasons.push('reqPerf');
  if (e.power > req.maxPower) reasons.push('reqPower');
  if (e.temp > req.maxTemp) reasons.push('reqTemp');
  if (!pkgMatchesClass(spec.pkg, req.pkgClass)) reasons.push('reqPkg');
  if (req.needFpu && !spec.fpu) reasons.push('reqFpu');
  if (req.needIgpu && !spec.igpu) reasons.push('reqIgpu');
  if (req.minCores && spec.cores < req.minCores) reasons.push('reqCores');
  if (req.isa === 'cisc' && spec.isa !== undefined && spec.isa !== 'cisc') reasons.push('reqIsa');
  return { ok: reasons.length === 0, reasons };
}

export function resolveBidTargetEval(S: GameState, bid: ContractBidInput): { spec?: DesignSpec; evalRes?: DesignEval } {
  const yf = gameYf(S);
  const w = waferSize(S);
  if (bid.targetType === 'product' && bid.targetId !== undefined) {
    const p = S.products.find((x) => x.id === bid.targetId);
    if (!p) return {};
    return { spec: p.spec, evalRes: evalDesign(p.spec, yf, w) };
  }
  if (bid.targetType === 'project' && bid.targetId !== undefined) {
    const pr = S.projects.find((x) => x.id === bid.targetId);
    if (!pr) return {};
    return { spec: pr.spec, evalRes: evalDesign(pr.spec, yf, w) };
  }
  if (bid.targetType === 'new' && bid.spec) {
    return { spec: bid.spec, evalRes: evalDesign(bid.spec, yf, w) };
  }
  return {};
}

/** A bid must beat the best rival's score by this much (a tie goes to the incumbent supplier). */
export const BEAT_MARGIN = 0.005;

export interface RivalBidInfo {
  rivalId: string;
  rivalName: string;
  chipName: string;
  unitPrice: number;
  unitCost: number;
  score: number;
  semiCustom?: boolean;
}

export interface RivalBenchmarkResult {
  threshold: number;
  bestRival?: string;
  bestRivalId?: string;
  bestChipName?: string;
  bestRivalPrice?: number;
  rivalBids: RivalBidInfo[];
}

function rivalFitsCapabilities(r: Rival, q: RivalProduct, req: TenderReq, yf: number): boolean {
  const hc = q.hist !== undefined ? HIST_CHIPS[q.hist] : undefined;
  const pkgId = hc
    ? histStats(hc).pkg.id
    : (q.power <= 12 && yf < 1995 ? 'DIP' : q.mainSeg === 'mobile' ? 'BGA' : r.nodeIdx >= 6 ? 'LGA' : 'PGA');
  if (!pkgMatchesClass(pkgId, req.pkgClass)) return false;
  const cores = hc
    ? hc.cores
    : (yf >= 2005 && q.mainSeg !== 'emb' ? Math.min(64, Math.max(2, 1 << Math.min(5, Math.floor((yf - 2004) / 3)))) : 1);
  if (req.minCores && cores < req.minCores) return false;
  const hasFpu = hc ? (hc.y >= 1991 || hc.name.includes('DX') || hc.name === '68040') : (yf >= 1991 && q.mainSeg !== 'emb');
  if (req.needFpu && !hasFpu) return false;
  const hasIgpu = hc
    ? (hc.y >= 2009 && (hc.seg === 'laptop' || hc.seg === 'mobile' || hc.seg === 'mid' || hc.seg === 'low'))
    : (yf >= 2008 && q.mainSeg !== 'server' && q.mainSeg !== 'high');
  if (req.needIgpu && !hasIgpu) return false;
  return true;
}

function scoreRivalOffer(r: Rival, perf: number, power: number, unitPrice: number, tender: Tender, ready: boolean): number {
  const { req } = tender;
  const pScore = priceScoreOf(tender, unitPrice);
  const techFit = Math.min(1.3, perf / Math.max(0.01, req.minPerf))
    * Math.max(0.2, 1 - 0.12 * Math.max(0, power / Math.max(0.1, req.maxPower) - 0.85));
  return 0.45 * pScore + 0.35 * techFit + 0.14 * (r.brand / 100) + (ready ? 0.04 : -0.04);
}

/** Evaluates active competitors' real catalog chips (and semi-custom proposals for custom RFPs) against a tender. */
export function rivalBenchmark(S: GameState, tender: Tender): RivalBenchmarkResult {
  const yf = gameYf(S);
  const { req } = tender;
  const allowCustom = tender.kind === 'semi_custom' || tender.kind === 'cost_plus';
  const rivalBids: RivalBidInfo[] = [];
  const band = bidBand(S, tender);
  // A rival quotes its usual OEM price (≈ 0.8 × retail, never below cost + 18 %) inside the buyer's band.
  const quote = (unitCost: number, oem: number) => (tender.kind === 'cost_plus'
    ? Math.round(costPlusPrice(tender, unitCost) * 100) / 100
    : Math.round(clamp(oem, band.floor, band.ceil) * 100) / 100);

  S.rivals.forEach((r) => {
    if (r.dead || (r.hist && r.entered === false) || !r.products.length) return;
    let bestForRival: RivalBidInfo | null = null;

    r.products.forEach((q) => {
      if (q.perf < req.minPerf * 0.92 || q.power > req.maxPower * 1.08 || q.temp > req.maxTemp + 4) return;
      if (!rivalFitsCapabilities(r, q, req, yf)) return;
      const oemPrice = Math.max(q.unitCost * 1.18, q.price * 0.8);
      if (q.unitCost * 1.05 > band.ceil) return; // would sell at a loss
      const quotePrice = quote(q.unitCost, oemPrice);
      const sc = scoreRivalOffer(r, q.perf, q.power, quotePrice, tender, true);
      if (!bestForRival || sc > bestForRival.score) {
        bestForRival = { rivalId: r.id, rivalName: r.name, chipName: q.name, unitPrice: quotePrice, unitCost: q.unitCost, score: sc };
      }
    });

    if (!bestForRival && allowCustom && (r.cash > 20_000_000 || r.backed)) {
      const lead = r.products.slice().sort((a, b) => b.perf - a.perf)[0];
      if (lead && lead.perf >= req.minPerf * 0.65 && frontier(yf) >= req.minPerf * 0.85 && lead.unitCost * 1.18 <= band.ceil) {
        const quotePrice = quote(lead.unitCost, Math.max(lead.unitCost * 1.2, band.ref * 0.96));
        const sc = scoreRivalOffer(r, Math.max(lead.perf, req.minPerf), Math.min(lead.power, req.maxPower * 0.95), quotePrice, tender, false);
        bestForRival = {
          rivalId: r.id, rivalName: r.name, chipName: `${lead.name} Custom`,
          unitPrice: quotePrice, unitCost: lead.unitCost, score: sc, semiCustom: true,
        };
      }
    }

    if (bestForRival) rivalBids.push(bestForRival);
  });

  rivalBids.sort((a, b) => b.score - a.score);
  const top = rivalBids[0];
  const floor = allowCustom || tender.kind === 'exclusive' ? 0.85 : 0.86;
  // T-28 (audit 058 #7): the bar is the best rival's real score (to beat, not tie), with no 0.99 cap — before, any bid
  // ≥ 0.99 won even against a rival at 1.09, so contracts were nearly free money. Without a rival the buyer's floor holds.
  return {
    threshold: top ? Math.max(floor, top.score + BEAT_MARGIN) : floor,
    bestRival: top?.rivalName,
    bestRivalId: top?.rivalId,
    bestChipName: top?.chipName,
    bestRivalPrice: top?.unitPrice,
    rivalBids,
  };
}

export interface BidScoreResult {
  score: number;
  threshold: number;
  bestRival?: string;
  bestChipName?: string;
  bestRivalPrice?: number;
  rivalBids: RivalBidInfo[];
  wins: boolean;
  repBlocked: boolean;
  fits: { ok: boolean; reasons: string[] };
}

export function evaluateBid(S: GameState, tender: Tender, spec: DesignSpec, evalRes: DesignEval, bid: ContractBidInput): BidScoreResult {
  const fits = specFitsReq(spec, evalRes, tender.req);
  const cl = ensureClient(S, tender.clientId, tender.clientName);
  const repBlocked = cl.rep < 25 && (tender.unitsTotal >= 2_000_000 || isExclusiveContractKind(tender.kind) || tender.kind === 'second_source');
  const effPrice = tender.kind === 'cost_plus' ? costPlusPrice(tender, evalRes.unitCost) : snapBid(S, tender, bid.unitPrice);
  const priceScore = priceScoreOf(tender, effPrice);
  const techFit = Math.min(1.3, evalRes.perf / Math.max(0.01, tender.req.minPerf))
    * Math.max(0.2, 1 - 0.12 * Math.max(0, evalRes.power / Math.max(0.1, tender.req.maxPower) - 0.85));
  const nreShare = clamp(bid.nreShare, 0, tender.maxNreShare);
  const readyBonus = bid.targetType === 'product' && (tender.kind === 'fixed' || tender.kind === 'second_source') ? 0.04 : 0;
  const score = 0.45 * priceScore + 0.35 * techFit + 0.2 * (cl.rep / 100) - nreShare * 0.12 + (bid.strictSla ? 0.05 : 0) + readyBonus + fxAdd(S, 'bid');
  const rb = rivalBenchmark(S, tender);
  const wins = fits.ok && !repBlocked && score >= rb.threshold;
  return {
    score, threshold: rb.threshold, bestRival: rb.bestRival, bestChipName: rb.bestChipName,
    bestRivalPrice: rb.bestRivalPrice, rivalBids: rb.rivalBids, wins, repBlocked, fits,
  };
}
