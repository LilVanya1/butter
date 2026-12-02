import type { ContractBidInput, PkgClass, Tender, TenderReq } from '../../types/contracts';
import type { DesignEval, DesignSpec } from '../../types/design';
import type { GameState } from '../../types/state';
import { gameYf } from '../calendar';
import { evalDesign } from '../design/eval';
import { waferSize } from '../economy/fab';
import { clamp } from '../math';
import { ensureClient } from './init';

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

export function rivalBenchmark(S: GameState, tender: Tender): { threshold: number; bestRival?: string } {
  let best = 0.91;
  let bestRival: string | undefined;
  const { req } = tender;
  S.rivals.forEach((r) => {
    if (r.dead) return;
    r.products.forEach((p) => {
      if (p.perf < req.minPerf * 0.85 || p.power > req.maxPower * 1.15 || p.temp > req.maxTemp + 5) return;
      const pScore = req.maxPrice / Math.max(1, p.price);
      const tFit = Math.min(1.2, p.perf / Math.max(0.01, req.minPerf));
      const sc = 0.45 * clamp(pScore, 0.7, 1.15) + 0.35 * clamp(tFit, 0.85, 1.15) + 0.08;
      if (sc > best) { best = sc; bestRival = r.name; }
    });
  });
  return { threshold: clamp(best, 0.85, 0.99), bestRival };
}

export interface BidScoreResult {
  score: number;
  threshold: number;
  bestRival?: string;
  wins: boolean;
  repBlocked: boolean;
  fits: { ok: boolean; reasons: string[] };
}

export function evaluateBid(S: GameState, tender: Tender, spec: DesignSpec, evalRes: DesignEval, bid: ContractBidInput): BidScoreResult {
  const fits = specFitsReq(spec, evalRes, tender.req);
  const cl = ensureClient(S, tender.clientId, tender.clientName);
  const repBlocked = cl.rep < 25 && tender.unitsTotal >= 5_000_000;
  const effPrice = tender.kind === 'cost_plus'
    ? Math.min(tender.req.maxPrice, evalRes.unitCost * (1 + (tender.costPlusMargin || 0.25)))
    : clamp(bid.unitPrice, tender.req.maxPrice * 0.85, tender.req.maxPrice * 1.15);
  const priceScore = clamp(tender.req.maxPrice / Math.max(1, effPrice), 0.7, 1.3);
  const techFit = Math.min(1.3, evalRes.perf / Math.max(0.01, tender.req.minPerf))
    * (1 - 0.12 * Math.max(0, evalRes.power / Math.max(0.1, tender.req.maxPower) - 0.85));
  const nreShare = clamp(bid.nreShare, 0, tender.maxNreShare);
  const score = 0.45 * priceScore + 0.35 * techFit + 0.2 * (cl.rep / 100) - nreShare * 0.12 + (bid.strictSla ? 0.05 : 0);
  const { threshold, bestRival } = rivalBenchmark(S, tender);
  const wins = fits.ok && !repBlocked && score >= threshold;
  return { score, threshold, bestRival, wins, repBlocked, fits };
}
