import { brandGain } from '../marketing/brand';
import { CONTRACT_ARCHIVE_LIMIT, CONTRACT_CLIENTS, HIST_TENDERS, PROC_DESC, PROC_TITLE, TENDER_MAX_OPEN } from '../../data/contracts';
import { hasSanctionsCrisis } from '../../data/crises';
import { DEMAND } from '../../data/demand';
import { segById } from '../../data/lookup';
import type { ActiveContract, ContractKind, Tender } from '../../types/contracts';
import type { GameState } from '../../types/state';
import { gameYf } from '../calendar';
import { frontier, segAnchor } from '../design/price';
import { spend, credit } from '../economy/spend';
import { fmtMoney } from '../format';
import { clamp, logInterp } from '../math';
import { royaltyRate } from '../research/actions';
import { news } from '../tick/news';
import { unlock } from '../achievements';
import { breachContract } from './actions';
import { rivalBenchmark } from './eval';
import { contractHash, ensureClient, initContracts, nextContractId } from './init';

function spawnHistTenders(S: GameState, yf: number): void {
  if (!S.histRivals) return;
  const cs = initContracts(S);
  for (const h of HIST_TENDERS) {
    if (yf < h.yearOpen || cs.firedHist.includes(h.id)) continue;
    cs.firedHist.push(h.id);
    // A save from an older version may meet a tender added later whose window has long closed: skip it, no anachronism.
    if (yf > h.yearOpen + h.windowDays / 365) continue;
    const cl = ensureClient(S, h.clientId);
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
      req: { ...h.req },
      costPlusMargin: h.costPlusMargin,
      maxNreShare: h.maxNreShare,
      secondSourceRival: h.secondSourceRival,
      status: 'open',
    };
    cs.tenders.unshift(tender);
    news(S, 'tender_open', { client: tender.clientName, title: tender.titleEn, titleRu: tender.titleRu }, 'info');
  }
}



function spawnProcTender(S: GameState, yf: number): void {
  const cs = initContracts(S);
  const openCount = cs.tenders.filter((t) => t.status === 'open').length;
  if (openCount >= 2 || S.day < cs.nextGenDay) return;
  cs.nextGenDay = S.day + 180 + Math.floor(contractHash(S, S.day) * 180);

  const pool = ['oem_pc', 'industrial', 'aerospace'];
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
  else if (cid === 'oem_pc' && h > 0.72) kind = 'exclusive';

  // Embedded / auto / space buy proven silicon 8–10 years behind the frontier (GM 1998 ECU ≈ MPC555 ≈ 50 MIPS vs a
  // Pentium II; RAD750 2001 ≈ PowerPC 750 1997). PC OEMs buy mainstream (≈45% of the flagship), cloud buys near the top.
  const lag = cid === 'aerospace' ? 10 : cid === 'automotors' ? 8 : cid === 'industrial' ? 9 : 0;
  const scale = cid === 'aerospace' ? 0.7 : cid === 'industrial' || cid === 'automotors' ? 0.6 : cid === 'cloud_dc' ? 0.7 : 0.45;
  const minPerf = yf - lag < 1972 ? 0.05 : Math.max(0.05, +(frontier(yf - lag) * scale * (0.8 + 0.35 * h)).toPrecision(3));
  const segRef = segById(cid === 'aerospace' ? 'high' : cid === 'cloud_dc' ? 'server' : cid === 'oem_pc' ? 'mid' : 'emb');
  const embPow = yf < 2000 ? 3.4 : yf < 2010 ? 5 : 10;
  const maxPower = cid === 'aerospace'
    ? (yf < 2000 ? 2.8 : 5)
    : cid === 'industrial' || cid === 'automotors'
      ? embPow
      : cid === 'cloud_dc'
        ? Math.round(logInterp([[1995, 40], [2005, 110], [2015, 150], [2022, 240], [2030, 280]], yf))
        // Mainstream desktop TDP by era: 386 ≈ 3 W, Pentium ≈ 15 W, P4 ≈ 90 W, then flat around 65–125 W.
        : Math.max(3, Math.round(logInterp([[1971, 3], [1990, 6], [1995, 16], [2000, 38], [2005, 90], [2030, 105]], yf)));
  const anchor = segAnchor(segRef, yf);
  const maxPrice = Math.max(18, Math.round(
    cid === 'aerospace' ? anchor * (1.25 + 0.35 * h)
      : cid === 'cloud_dc' ? anchor * (0.95 + 0.25 * h)
        : cid === 'industrial' || cid === 'automotors' ? anchor * (1.1 + 0.4 * h)
          : anchor * (0.75 + 0.2 * h),
  ));
  const durationDays = cid === 'aerospace' || cid === 'automotors' ? 1825 : 1460;
  const worldDay = logInterp(DEMAND, yf);
  // Share of world CPU demand one customer takes over the contract: GM ≈ 2–5%, a PC OEM (Compaq/Dell) ≈ 3–7%,
  // a hyperscaler ≈ 1–3%, an industrial group ≈ 0.4–1.2%. Space buys thousands, not millions.
  const shareW = cid === 'cloud_dc'
    ? 0.01 + h * 0.02
    : cid === 'automotors'
      ? 0.02 + h * 0.03
      : cid === 'industrial'
        ? 0.004 + h * 0.008
        : 0.03 + h * 0.04;
  const unitsTotal = cid === 'aerospace'
    ? Math.round((5_000 + h * 55_000) / 1000) * 1000
    : Math.max(5_000, Math.round((worldDay * durationDays * shareW) / 1000) * 1000);
  const devDays = yf < 1978 ? 320 : yf < 1985 ? 450 : yf < 2000 ? 680 : 880;

  const tender: Tender = {
    id: nextContractId(S),
    clientId: cid,
    clientName: cl.name,
    kind,
    titleRu: `${PROC_TITLE[cid]?.[0] || 'Поставка процессоров'}, ${Math.floor(yf)} г.`,
    titleEn: `${PROC_TITLE[cid]?.[1] || 'Processor supply'} ${Math.floor(yf)}`,
    descRu: PROC_DESC[cid]?.[0] || 'Многолетняя поставка процессоров.',
    descEn: PROC_DESC[cid]?.[1] || 'Multi-year processor supply.',
    yearOpen: yf,
    openDay: S.day,
    expiresDay: S.day + 420,
    devDays,
    durationDays: cid === 'aerospace' || cid === 'automotors' ? 1825 : 1460,
    unitsTotal,
    req: {
      minPerf,
      maxPower,
      maxTemp: cid === 'aerospace' ? 68 : 82,
      maxPrice,
      pkgClass: cid === 'cloud_dc' ? 'server' : cid === 'industrial' || cid === 'automotors' ? 'compact' : 'any',
      needFpu: (cid === 'oem_pc' && yf >= 1992) || cid === 'cloud_dc' || (cid === 'aerospace' && yf >= 1996) || (cid === 'automotors' && yf >= 2008),
      minCores: cid === 'cloud_dc' && yf >= 2006 ? 4 : undefined,
    },
    costPlusMargin: kind === 'cost_plus' ? 0.3 : undefined,
    maxNreShare: kind === 'semi_custom' ? 0.5 : kind === 'cost_plus' ? 0.35 : kind === 'exclusive' ? 0.25 : 0,
    status: 'open',
  };
  cs.tenders.unshift(tender);
  if (cs.tenders.length > 24) {
    const closedIdx = cs.tenders.findIndex((t, i) => i >= TENDER_MAX_OPEN && t.status !== 'open');
    if (closedIdx >= 0) cs.tenders.splice(closedIdx, 1);
  }
}

function finishContract(S: GameState, c: ActiveContract): void {
  const cs = initContracts(S);
  const cl = ensureClient(S, c.clientId, c.clientName);
  const pctDelivered = c.unitsDelivered / Math.max(1, c.unitsTotal);
  if (pctDelivered < 0.8) {
    const shortfall = Math.max(0, c.unitsTotal - c.unitsDelivered);
    const fine = Math.round(shortfall * c.unitPrice * 0.12 * (c.strictSla ? 1.5 : 1));
    spend(S, 'contract_penalty', fine);
    cl.rep = clamp(cl.rep - 15, 0, 100);
    cl.failed++;
    c.status = 'breached';
    news(S, 'contract_breach', { client: c.clientName, title: c.titleEn, titleRu: c.titleRu, cost: fmtMoney(fine) }, 'bad');
  } else {
    cl.rep = clamp(cl.rep + 12, 0, 100);
    S.company.brand = brandGain(S.company.brand, 2);
    c.status = 'completed';
    unlock(S, 'contract_done');
    news(S, 'contract_done', { client: c.clientName, title: c.titleEn, titleRu: c.titleRu }, 'good');
  }
  if (c.productId !== undefined) {
    const p = S.products.find((x) => x.id === c.productId);
    if (p) {
      const stillBound = cs.active.find((x) => x.status === 'active' && x.id !== c.id && x.productId === p.id);
      if (!stillBound) {
        p.contractId = undefined;
        if (p.status === 'contract') {
          // Exclusive custom leftover stays off the shelf (user can resume). OEM leftover goes back to retail.
          const custom = c.kind === 'exclusive' || c.kind === 'semi_custom';
          p.status = custom ? 'disc' : 'sale';
          p.noSaleDays = 0;
          if (custom && p.stock > 0) p.retailHold = true;
        }
      } else p.contractId = stillBound.id;
    }
  }
  cs.active = cs.active.filter((x) => x.id !== c.id);
  cs.history.unshift(c);
  if (cs.history.length > CONTRACT_ARCHIVE_LIMIT) cs.history.length = CONTRACT_ARCHIVE_LIMIT;
}

function awardRivalTender(S: GameState, t: Tender): void {
  const rb = rivalBenchmark(S, t);
  const top = rb.rivalBids[0];
  if (!top) {
    t.status = 'expired';
    return;
  }
  t.status = 'awarded_rival';
  t.winnerName = top.rivalName;
  t.winnerChip = top.chipName;
  const r = S.rivals.find((x) => x.id === top.rivalId && !x.dead);
  if (r) {
    r.brand = clamp(r.brand + 1.2, 0, 100);
    const unitsDay = t.unitsTotal / Math.max(1, t.durationDays);
    const margin = Math.max(0, top.unitPrice - top.unitCost);
    const cs = initContracts(S);
    if (!cs.rivalActive) cs.rivalActive = [];
    cs.rivalActive.push({
      rivalId: r.id,
      chipName: top.chipName,
      endDay: S.day + t.durationDays,
      cashDay: unitsDay * margin * 0.25,
      unitsDay,
    });
  }
  news(S, 'contract_lost', {
    client: t.clientName, title: t.titleEn, titleRu: t.titleRu, rival: `${top.rivalName} (${top.chipName})`,
  }, 'rival');
}

export function contractsDay(S: GameState, yf = gameYf(S)): void {
  const cs = initContracts(S);
  spawnHistTenders(S, yf);
  spawnProcTender(S, yf);

  cs.tenders.forEach((t) => {
    if (t.status !== 'open') return;
    if (S.day > t.expiresDay) {
      awardRivalTender(S, t);
    } else if (!t.templateId && S.day > t.openDay + Math.round((t.expiresDay - t.openDay) * 0.8)) {
      const rb = rivalBenchmark(S, t);
      if (rb.rivalBids[0] && rb.rivalBids[0].score >= 0.92) awardRivalTender(S, t);
    }
  });

  if (cs.rivalActive?.length) {
    cs.rivalActive = cs.rivalActive.filter((rc) => {
      if (S.day > rc.endDay) return false;
      const r = S.rivals.find((x) => x.id === rc.rivalId && !x.dead);
      if (!r) return false;
      r.cash += rc.cashDay;
      r.monthRev += rc.cashDay;
      r.monthUnits += rc.unitsDay;
      const qp = r.products.find((q) => q.name === rc.chipName);
      if (qp) qp.sold += rc.unitsDay;
      return true;
    });
  }

  const rl = royaltyRate(S);
  const shareOf = new Map<number, number>();
  for (const c of cs.active.slice()) {
    if (c.status !== 'active') continue;
    if (c.projectId !== undefined && c.productId === undefined) {
      if (!S.projects.some((p) => p.id === c.projectId)) {
        breachContract(S, c.id, 'breached');
        continue;
      }
      if (S.day > c.devDeadlineDay) {
        c.lateDays++;
        if (c.lateDays === 1) {
          const cl = ensureClient(S, c.clientId, c.clientName);
          cl.rep = clamp(cl.rep - 5, 0, 100);
          news(S, 'contract_late', { client: c.clientName, title: c.titleEn, titleRu: c.titleRu }, 'warn');
        }
        const dailyFine = c.unitsTotal * c.unitPrice * 0.0004 * (c.strictSla ? 1.5 : 1);
        spend(S, 'contract_penalty', dailyFine);
        if (c.lateDays > 180) {
          breachContract(S, c.id, 'breached');
          continue;
        }
      }
      continue;
    }

    const prod = c.productId !== undefined ? S.products.find((p) => p.id === c.productId) : undefined;
    if (!prod || prod.status === 'recalled') {
      breachContract(S, c.id, 'breached');
      continue;
    }

    if (prod.status === 'sale' || prod.status === 'contract') {
      const rem = Math.max(0, c.unitsTotal - c.unitsDelivered);
      // Ship from the warehouse first, ahead of the daily quota: leftover stock from retail (or overproduction)
      // can close the contract in one day. Several contracts on one SKU split the stock pro rata to remaining units.
      if (!shareOf.has(prod.id)) {
        const demand = cs.active.reduce((a, x) => a + (x.status === 'active' && x.productId === prod.id ? Math.max(0, x.unitsTotal - x.unitsDelivered) : 0), 0);
        shareOf.set(prod.id, demand > prod.stock && demand > 0 ? prod.stock / demand : 1);
      }
      const share = shareOf.get(prod.id) || 0;
      const ship = Math.min(prod.stock, rem * share, rem);
      if (ship > 0) {
        const unitPrice = c.kind === 'cost_plus' ? prod.unitCost * (1 + (c.costPlusMargin || 0.25)) : c.unitPrice;
        const rev = ship * unitPrice;
        prod.stock -= ship;
        prod.sold += ship;
        prod.revenue += rev;
        prod.profit += ship * (unitPrice - prod.unitCost);
        prod.monthSold += ship;
        prod.dayUnits = (prod.dayUnits || 0) + ship;
        c.unitsDelivered += ship;
        credit(S, 'contract', rev);
        S.month.income.sales += rev;
        S.month.direct = (S.month.direct || 0) + rev;
        S.stats.contractUnits = (S.stats.contractUnits || 0) + ship;
        S.stats.contractRevenue = (S.stats.contractRevenue || 0) + rev;
        S.stats.contractProfit = (S.stats.contractProfit || 0) + ship * (unitPrice - prod.unitCost);
        if (S.x86 && S.x86.licensed && S.x86.royalty && rev > 0) spend(S, 'royalty', rev * S.x86.royalty);
        if (rl > 0 && rev > 0) spend(S, 'royalty', rev * rl);
        S.stats.cpusSold += ship;
        S.stats.totalRevenue += rev;
      }
    }

    if (c.unitsDelivered >= c.unitsTotal - 0.5 || S.day >= c.endDay) {
      finishContract(S, c);
    }
  }
}
