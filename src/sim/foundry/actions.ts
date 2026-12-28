import { DEMAND } from '../../data/demand';
import { externalLines, hasWsa, isFoundryShortage, offlineLines } from './capacity';
import { WAFERS_PER_LINE_MONTH } from '../../data/economy';
import { NODES } from '../../data/nodes';
import type { BizModel, FoundryPartnerId, FoundryState } from '../../types/platform';
import type { GameState, Product } from '../../types/state';
import { gameYf } from '../calendar';
import { waferPrice } from '../design/yield';
import { lineCost, waferSize } from '../economy/fab';
import { spend, credit } from '../economy/spend';
import { fmtMoney } from '../format';
import { clamp, logInterp } from '../math';
import { news } from '../tick/news';

/**
 * T-28 (audit 058 #13): business models and partners follow real dates. The first fabless chip companies (Xilinx 1984,
 * Chips and Technologies 1985) bought wafers from IDMs' spare capacity (UMC was founded in 1980); the pure-play
 * foundry starts with TSMC in 1987; GlobalFoundries is AMD's 2009 spin-off. Before 1984 a chip company owns its fab.
 */
export const BIZ_MODEL_FROM: Record<BizModel, number> = { idm: 1971, fabless: 1984, foundry: 1987 };

export const FOUNDRY_PARTNERS: { id: FoundryPartnerId; name: string; nameEn: string; waferMult: number; maxQuota: number; from: number }[] = [
  { id: 'tsmc_like', name: 'TMSC (ведущие нормы, полная цена)', nameEn: 'TMSC (leading-edge, 1.0x wafer)', waferMult: 1.0, maxQuota: 400, from: 1987 },
  { id: 'umc_like', name: 'UMS (зрелые нормы, −12%)', nameEn: 'UMS (mature value, -12%)', waferMult: 0.88, maxQuota: 200, from: 1984 },
  { id: 'glo_like', name: 'GlobFoundries (WSA партнёрство)', nameEn: 'GlobFoundries (spin-off WSA)', waferMult: 0.94, maxQuota: 280, from: 2009 },
];


export function initFoundry(S: GameState): FoundryState {
  if (!S.foundry) {
    S.foundry = {
      bizModel: 'idm',
      foundryPartner: 'tsmc_like',
      quotaLines: 0,
      leasedOutLines: 0,
      ipPublished: false,
      ipDeals: 0,
      ipRevenueTotal: 0,
    };
  }
  return S.foundry;
}

export function partnerDef(id: FoundryPartnerId | undefined) {
  return FOUNDRY_PARTNERS.find((p) => p.id === id) || FOUNDRY_PARTNERS[0];
}

export { effectiveFoundryLines, isFoundryShortage } from './capacity';

function reservationFee(S: GameState, lines: number) {
  return Math.round(lineCost(S) * 0.0015 * lines);
}

export function quoteFoundry(S: GameState, lines: number) {
  const limit = partnerDef(S.foundry?.foundryPartner).maxQuota;
  const requested = Number.isFinite(lines) ? Math.round(lines) : 0;
  const accepted = clamp(requested, 0, limit);
  const extra = Math.max(0, accepted - (S.foundry?.quotaLines ?? 0));
  const deposit = Math.round(lineCost(S) * 0.025 * extra);
  const reason = requested > limit ? 'limit' : requested < 0 || !Number.isFinite(lines) ? 'invalid' : undefined;
  const supply = externalLines(accepted, isFoundryShortage(S), hasWsa(S));
  return { requested, accepted, limit, deposit, monthly: reservationFee(S, accepted), reason, ...supply };
}

/** Largest pool the partner can offer at today's cash and shortage level. */
export function affordableFoundryLines(S: GameState) {
  let lo = S.foundry?.quotaLines ?? 0;
  let hi = partnerDef(S.foundry?.foundryPartner).maxQuota;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (quoteFoundry(S, mid).deposit <= S.company.cash) lo = mid;
    else hi = mid - 1;
  }
  return externalLines(lo, isFoundryShortage(S), hasWsa(S)).available;
}

export function partnerForSale(S: GameState) {
  const yf = gameYf(S);
  return partnerDef(yf >= 2009 ? 'glo_like' : yf >= 1987 ? 'tsmc_like' : 'umc_like');
}

export function quoteSpinoff(S: GameState) {
  const partner = partnerForSale(S);
  const n = S.fab.lines;
  const proceeds = Math.round(lineCost(S) * n * 0.65);
  const requested = Math.max(16, Math.round(n * 1.5));
  const quota = S.setup?.economy === 2 ? Math.min(partner.maxQuota, requested) : requested;
  return { n, proceeds, partner, quota, monthly: reservationFee(S, quota), until: S.day + 5 * 365 };
}

/** Multiplier over internal `p.waferCost` (`waferPrice * 0.45`) when purchasing external foundry wafers. */
export function fablessWaferMult(S: GameState, _p: Product, yf = gameYf(S)): number {
  const f = initFoundry(S);
  const p = partnerDef(f.foundryPartner);
  const wsaActive = hasWsa(S);
  const wsaDisc = wsaActive ? 0.9 : 1;
  const eraFoundry = yf < 1987 ? 1.2 : yf < 1995 ? 1.02 : 0.86;
  const shortagePrem = isFoundryShortage(S, yf) && !wsaActive ? 1.3 : 1;
  return (0.95 / 0.45) * p.waferMult * wsaDisc * eraFoundry * shortagePrem;
}

export function setBizModel(S: GameState, mode: BizModel): { ok: boolean; reason?: string } {
  const f = initFoundry(S);
  if (f.bizModel === mode) return { ok: true };
  if (gameYf(S) < BIZ_MODEL_FROM[mode]) return { ok: false, reason: mode === 'foundry' ? 'eraFoundry' : 'eraFabless' };
  if (mode === 'fabless' && S.fab.lines > 0) return { ok: false, reason: 'hasFabs' };
  if (mode !== 'fabless' && S.fab.lines <= 0) return { ok: false, reason: 'noFabs' };
  if (mode === 'foundry' && S.fab.lines < 2) return { ok: false, reason: 'fewFabs' };
  f.bizModel = mode;
  if (mode === 'fabless') f.leasedOutLines = 0;
  news(S, 'biz_model', { m: mode }, 'info');
  return { ok: true };
}

/** Spins off all fabs into an independent foundry partner (AMD -> GlobalFoundries model). */
export function sellAllFabs(S: GameState): { ok: boolean; reason?: string; proceeds?: number } {
  if (offlineLines(S)) return {ok:false,reason:'toolBusy'};
  const f = initFoundry(S);
  if (S.fab.lines <= 0) return { ok: false, reason: 'noFabs' };
  const yf = gameYf(S);
  if (yf < BIZ_MODEL_FROM.fabless) return { ok: false, reason: 'eraFabless' };
  const { n, proceeds, partner, quota, until } = quoteSpinoff(S);
  S.fab.lines = 0;
  delete S.fab.refit;
  S.fab.used = 0;
  credit(S, 'fabSale', proceeds);
  S.products.forEach((p) => { p.lines = 0; });
  f.bizModel = 'fabless';
  // the spin-off becomes the partner (AMD → GlobalFoundries, 2009); earlier the buyer is an existing wafer supplier
  f.foundryPartner = partner.id;
  f.leasedOutLines = 0;
  f.quotaLines = quota;
  f.wsaUntilDay = until;
  news(S, 'fab_spinoff', { n, cash: fmtMoney(proceeds) }, 'info');
  return { ok: true, proceeds };
}

export function setFoundryPartner(S: GameState, partner: FoundryPartnerId): { ok: boolean; reason?: string } {
  const f = initFoundry(S);
  const def = FOUNDRY_PARTNERS.find((p) => p.id === partner);
  if (!def) return { ok: false };
  const current = S.setup?.economy === 2;
  const legacyPartner = !current && partner === 'glo_like' && f.wsaUntilDay !== undefined;
  if (gameYf(S) < def.from && !legacyPartner) return { ok: false, reason: 'eraPartner' };
  if (current && f.bizModel !== 'fabless') return { ok: false, reason: 'hasFabs' };
  if (current && f.foundryPartner !== partner) {
    delete f.wsaUntilDay;
    f.quotaLines = 0;
  }
  f.foundryPartner = partner;
  return { ok: true };
}

export function orderFoundry(S: GameState, lines: number): { ok: boolean; reason?: string } {
  const f = initFoundry(S);
  if (S.setup?.economy === 2 && f.bizModel !== 'fabless') return { ok: false, reason: 'hasFabs' };
  if (!Number.isFinite(lines)) return { ok: false, reason: 'limit' };
  const { accepted: target, deposit } = quoteFoundry(S, lines);
  const delta = target - f.quotaLines;
  if (delta > 0) {
    if (S.company.cash < deposit) return { ok: false, reason: 'cash' };
    if (deposit > 0) spend(S, 'expansion', deposit);
  }
  f.quotaLines = target;
  if (gameYf(S) < 1987 && delta > 0) news(S, 'foundry_quota', { q: target }, 'info');
  return { ok: true };
}

export function leaseLines(S: GameState, lines: number): { ok: boolean; reason?: string } {
  if (offlineLines(S) && Math.round(lines) > S.fab.lines-offlineLines(S)) return {ok:false,reason:'toolBusy'};
  const f = initFoundry(S);
  if (S.fab.lines <= 1) return { ok: false, reason: 'fewFabs' };
  f.leasedOutLines = clamp(Math.round(Number(lines) || 0), 0, Math.max(0, S.fab.lines - 1));
  return { ok: true };
}

export function toggleIpLicensing(S: GameState, on: boolean): { ok: boolean; reason?: string } {
  const f = initFoundry(S);
  if (on && S.stats.cpusDeveloped < 1 && !S.researched.feat.risc) return { ok: false, reason: 'needDesign' };
  f.ipPublished = !!on;
  if (on) news(S, 'ip_published', {}, 'info');
  return { ok: true };
}

/** Daily contract foundry revenue for leased lines (IDM idle capacity or pure Foundry mode). */
export function foundryDay(S: GameState, yf: number): void {
  const f = initFoundry(S);
  if (f.leasedOutLines <= 0 || S.fab.lines <= 0) return;
  const leased = Math.min(f.leasedOutLines, S.fab.lines);
  let best = NODES[0];
  let frontierIdx = 0;
  NODES.forEach((n, i) => {
    if (S.researched.node[n.id]) best = n;
    if (n.year <= yf) frontierIdx = i;
  });
  const nodeRel = clamp(1 - Math.max(0, frontierIdx - best.idx) * 0.12, 0.35, 1.1);
  const modeBonus = f.bizModel === 'foundry' ? 1.35 : 0.9;
  const shortageBoost = isFoundryShortage(S, yf) ? 1.35 : 1;
  const wp = waferPrice(best, yf) * (waferSize(S) >= 300 ? 1.15 : 1);
  const perLineDay = WAFERS_PER_LINE_MONTH / 30;
  const margin = leased * perLineDay * wp * 0.42 * nodeRel * modeBonus * shortageBoost;
  if (margin > 0) {
    credit(S, 'foundry', margin);
    S.month.income.foundry = (S.month.income.foundry || 0) + margin;
  }
}

/** Monthly ARM-like IP licensing revenue and reserved wafer capacity retainer. */
export function foundryMonthly(S: GameState, yf: number): void {
  const f = initFoundry(S);
  if (f.bizModel === 'fabless' && f.quotaLines > 0) {
    const fee = reservationFee(S, f.quotaLines);
    if (S.setup?.economy === 2 && S.company.cash < fee) {
      news(S, 'quota_lapsed', { q: f.quotaLines, fee: fmtMoney(fee) }, 'warn');
      f.quotaLines = 0;
    } else if (fee > 0 && (S.company.cash > fee || S.setup?.economy === 2)) spend(S, 'fab', fee);
  }
  if (!f.ipPublished) return;
  const archDone = Object.keys(S.researched.arch).filter((k) => S.researched.arch[k]).length;
  const featDone = Object.keys(S.researched.feat).filter((k) => S.researched.feat[k]).length;
  if (archDone + featDone < 2 && S.stats.cpusDeveloped < 1) return;
  const demScale = Math.sqrt(Math.max(100, logInterp(DEMAND, yf)) / 1000);
  const sdkMult = 0.6 + (S.platform?.sdkLevel ?? 0.4) * 0.8;
  const riscBonus = S.researched.feat.risc ? 1.4 : 0.85;
  const npuBonus = S.researched.feat.npu && yf >= 2017 ? 1.35 : 1;
  const monthly = Math.round(
    180_000 * demScale * (1 + (archDone + featDone) * 0.25) * sdkMult * riscBonus * npuBonus * (0.6 + S.company.brand / 150),
  );
  if (monthly > 0) {
    f.ipDeals = Math.max(1, Math.round((archDone + featDone) * 0.8 + S.company.brand / 20));
    f.ipRevenueTotal += monthly;
    credit(S, 'ip', monthly);
    S.month.income.ip = (S.month.income.ip || 0) + monthly;
  }
}
