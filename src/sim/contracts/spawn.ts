// Tender generation: the dated historical calendar (src/data/contracts-*.ts) and the procedural sector tenders.
// Prices come from ./pricing.ts (sourced reference price → buyer ceiling, see REALISM.md §14).
import { CONTRACT_CLIENTS, HIST_TENDERS, OEM_PC_FROM, PROC_DESC, PROC_TITLE, TENDER_MAX_OPEN } from '../../data/contracts';
import { PRICE_SLACK, PROC_DISCOUNT, PROC_DOWN } from '../../data/contract-prices';
import { hasSanctionsCrisis } from '../../data/crises';
import { DEMAND } from '../../data/demand';
import type { ContractKind, Tender, TenderReq } from '../../types/contracts';
import type { GameState } from '../../types/state';
import { frontier, suggestPrice } from '../design/price';
import { logInterp } from '../math';
import { news } from '../tick/news';
import { contractHash, ensureClient, initContracts, nextContractId } from './init';
import { histPricing, marketComparable, qualCostAt, sectorOf } from './pricing';

export function spawnHistTenders(S: GameState, yf: number): void {
  if (!S.histRivals) return;
  const cs = initContracts(S);
  for (const h of HIST_TENDERS) {
    if (yf < h.yearOpen || cs.firedHist.includes(h.id)) continue;
    cs.firedHist.push(h.id);
    // A save from an older version may meet a tender added later whose window has long closed: skip it, no anachronism.
    if (yf > h.yearOpen + h.windowDays / 365) continue;
    const cl = ensureClient(S, h.clientId);
    const pr = histPricing(S, h.id, h.clientId, h.req, h.kind, yf);
    const tender: Tender = {
      id: nextContractId(S),
      templateId: h.id,
      clientId: h.clientId,
      clientName: cl.name,
      kind: h.kind,
      titleRu: h.titleRu,
      titleEn: h.titleEn,
      descRu: h.descRu,
      descEn: h.descEn,
      yearOpen: h.yearOpen,
      openDay: S.day,
      expiresDay: S.day + h.windowDays,
      devDays: h.devDays,
      durationDays: h.durationDays,
      unitsTotal: h.unitsTotal,
      req: { ...h.req, maxPrice: pr.maxPrice },
      costPlusMargin: h.costPlusMargin,
      maxNreShare: h.maxNreShare,
      secondSourceRival: h.secondSourceRival,
      refPrice: pr.refPrice,
      priceDown: pr.priceDown,
      qualCost: pr.qualCost,
      status: 'open',
    };
    cs.tenders.unshift(tender);
    news(S, 'tender_open', { client: tender.clientName, title: tender.titleEn, titleRu: tender.titleRu }, 'info');
  }
}



export function spawnProcTender(S: GameState, yf: number): void {
  const cs = initContracts(S);
  const openCount = cs.tenders.filter((t) => t.status === 'open').length;
  if (openCount >= 2 || S.day < cs.nextGenDay) return;
  cs.nextGenDay = S.day + 180 + Math.floor(contractHash(S, S.day) * 180);

  const pool = [yf >= OEM_PC_FROM ? 'oem_pc' : 'oem_term', 'industrial', 'aerospace'];
  if (yf >= 1976) pool.push('automotors');
  if (yf >= 1995) pool.push('cloud_dc');
  const cid = hasSanctionsCrisis(S) && contractHash(S, S.day + 11) < 0.65
    ? (contractHash(S, S.day + 13) < 0.5 ? 'aerospace' : 'industrial')
    : pool[Math.floor(contractHash(S, S.day + 7) * pool.length)];
  const clDef = CONTRACT_CLIENTS[cid];
  const cl = ensureClient(S, cid, clDef.nameEn);
  const h = contractHash(S, S.day + 13);

  let kind: ContractKind = 'fixed';
  if (cid === 'aerospace') kind = 'cost_plus';
  else if (cid === 'cloud_dc') kind = yf >= 2014 && h > 0.45 ? 'semi_custom' : (h > 0.65 ? 'exclusive' : 'fixed');
  else if ((cid === 'oem_pc' || cid === 'oem_term') && h > 0.72) kind = 'exclusive';

  // Embedded / auto / space buy proven silicon 8–10 years behind the frontier (GM 1998 ECU ≈ MPC555 ≈ 50 MIPS vs a
  // Pentium II; RAD750 2001 ≈ PowerPC 750 1997). PC OEMs buy mainstream (≈45% of the flagship), cloud buys near the top.
  const lag = cid === 'aerospace' ? 10 : cid === 'automotors' ? 8 : cid === 'industrial' ? 9 : 0;
  const scale = cid === 'aerospace' ? 0.7 : cid === 'industrial' || cid === 'automotors' ? 0.6 : cid === 'cloud_dc' ? 0.7 : 0.45;
  const minPerf = yf - lag < 1972 ? 0.05 : Math.max(0.05, +(frontier(yf - lag) * scale * (0.8 + 0.35 * h)).toPrecision(3));
  const embPow = yf < 2000 ? 3.4 : yf < 2010 ? 5 : 10;
  const maxPower = cid === 'aerospace'
    ? (yf < 2000 ? 2.8 : 5)
    : cid === 'industrial' || cid === 'automotors'
      ? embPow
      : cid === 'cloud_dc'
        ? Math.round(logInterp([[1995, 40], [2005, 110], [2015, 150], [2022, 240], [2030, 280]], yf))
        // Mainstream desktop TDP by era: 386 ≈ 3 W, Pentium ≈ 15 W, P4 ≈ 90 W, then flat around 65–125 W.
        : Math.max(3, Math.round(logInterp([[1971, 3], [1990, 6], [1995, 16], [2000, 38], [2005, 90], [2030, 105]], yf)));
  const special = S.setup?.dynamicMarket && kind === 'fixed' ? contractHash(S,S.day+33) : 0.5;
  const pilot = special < 0.22;
  const efficient = special > 0.78;
  const durationDays = pilot ? 365 : cid === 'aerospace' || cid === 'automotors' ? 1825 : 1460;
  const worldDay = logInterp(DEMAND, yf);
  // Share of world CPU demand one customer takes over the contract: GM ≈ 2–5%, a PC OEM (Compaq/Dell) ≈ 3–7%,
  // a hyperscaler ≈ 1–3%, an industrial group ≈ 0.4–1.2%. Space buys thousands, not millions.
  const shareW = cid === 'cloud_dc'
    ? 0.01 + h * 0.02
    : cid === 'automotors'
      ? 0.02 + h * 0.03
      : cid === 'industrial'
        ? 0.004 + h * 0.008
        : cid === 'oem_term'
          ? 0.01 + h * 0.02
          : 0.03 + h * 0.04;
  // Space buys hundreds of screened chips, not millions (RAD6000/RAD750 flew on a few hundred spacecraft in total).
  const unitsTotal = cid === 'aerospace'
    ? Math.round((150 + h * 850) / 10) * 10
    : Math.max(5_000, Math.round((worldDay * durationDays * shareW) / 1000) * 1000);
  const req: TenderReq = {
    minPerf,
    maxPower: efficient ? maxPower * 0.75 : maxPower,
    maxTemp: cid === 'aerospace' ? 68 : 82,
    maxPrice: 0,
    pkgClass: cid === 'cloud_dc' ? 'server' : cid === 'industrial' || cid === 'automotors' ? 'compact' : 'any',
    needFpu: (cid === 'oem_pc' && yf >= 1992) || cid === 'cloud_dc' || (cid === 'aerospace' && yf >= 1996) || (cid === 'automotors' && yf >= 2008),
    minCores: cid === 'cloud_dc' && yf >= 2006 ? 4 : undefined,
    isa: cid === 'oem_pc' ? 'cisc' : undefined,
  };
  // Price: the cheapest comparable chip on the market (or the era price curve) minus the buyer's volume discount.
  const comp = marketComparable(S, req) ?? suggestPrice(minPerf, 0, yf);
  const slack = PRICE_SLACK[sectorOf(cid)] ?? 0.08;
  let refPrice: number;
  let qualCost: number | undefined;
  if (kind === 'cost_plus') {
    qualCost = qualCostAt(yf);
    refPrice = Math.round((qualCost + comp * 0.5) * 1.1);
  } else {
    refPrice = Math.round(comp * (PROC_DISCOUNT[cid] ?? 0.85) * (0.95 + 0.1 * h) * 100) / 100;
  }
  if (efficient || pilot) refPrice = Math.round(refPrice * (efficient ? 115 : 108)) / 100;
  req.maxPrice = Math.round(refPrice * (1 + slack) * 100) / 100;
  const devDays = yf < 1978 ? 320 : yf < 1985 ? 450 : yf < 2000 ? 680 : 880;

  const tender: Tender = {
    id: nextContractId(S),
    clientId: cid,
    clientName: cl.name,
    kind,
    titleRu: (pilot ? 'Пробная партия · ' : efficient ? 'Энергоэффективность · ' : '') + `${PROC_TITLE[cid]?.[0] || 'Поставка процессоров'}, ${Math.floor(yf)} г.`,
    titleEn: (pilot ? 'Pilot run · ' : efficient ? 'Low power · ' : '') + `${PROC_TITLE[cid]?.[1] || 'Processor supply'} ${Math.floor(yf)}`,
    descRu: PROC_DESC[cid]?.[0] || 'Многолетняя поставка процессоров.',
    descEn: PROC_DESC[cid]?.[1] || 'Multi-year processor supply.',
    yearOpen: yf,
    openDay: S.day,
    expiresDay: S.day + 420,
    devDays,
    durationDays,
    unitsTotal: pilot ? Math.max(1000, Math.round(unitsTotal / 4)) : unitsTotal,
    req,
    refPrice,
    priceDown: pilot ? 0 : PROC_DOWN[cid] ?? 0.05,
    qualCost,
    costPlusMargin: kind === 'cost_plus' ? 0.1 : undefined,
    maxNreShare: kind === 'semi_custom' ? 0.5 : kind === 'cost_plus' ? 0.35 : kind === 'exclusive' ? 0.25 : 0,
    status: 'open',
  };
  cs.tenders.unshift(tender);
  if (cs.tenders.length > 24) {
    const closedIdx = cs.tenders.findIndex((t, i) => i >= TENDER_MAX_OPEN && t.status !== 'open');
    if (closedIdx >= 0) cs.tenders.splice(closedIdx, 1);
  }
}
