import { CONTRACT_ARCHIVE_LIMIT, CONTRACT_CLIENTS, HIST_TENDERS, TENDER_MAX_OPEN } from '../../data/contracts';
import { hasSanctionsCrisis } from '../../data/crises';
import type { ActiveContract, ContractKind, Tender } from '../../types/contracts';
import type { GameState } from '../../types/state';
import { gameYf } from '../calendar';
import { frontier } from '../design/price';
import { spend } from '../economy/spend';
import { fmtMoney } from '../format';
import { clamp } from '../math';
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
    news(S, 'tender_open', { client: tender.clientName, title: tender.titleEn }, 'info');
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
  const fr = frontier(yf);
  const h = contractHash(S, S.day + 13);

  let kind: ContractKind = 'fixed';
  if (cid === 'aerospace') kind = 'cost_plus';
  else if (cid === 'cloud_dc') kind = yf >= 2014 && h > 0.45 ? 'semi_custom' : (h > 0.65 ? 'exclusive' : 'fixed');
  else if (cid === 'oem_pc' && h > 0.72) kind = 'exclusive';

  const scale = cid === 'aerospace' ? 0.45 : cid === 'industrial' || cid === 'automotors' ? 0.35 : cid === 'cloud_dc' ? 0.7 : 0.6;
  const minPerf = Math.max(0.05, +(fr * scale * (0.8 + 0.35 * h)).toPrecision(3));
  const maxPower = cid === 'aerospace' || cid === 'industrial'
    ? Math.max(4, Math.round(10 + Math.max(0, yf - 1985) * 0.8))
    : cid === 'cloud_dc'
      ? Math.max(25, Math.round(60 + Math.max(0, yf - 1995) * 6))
      : Math.max(5, Math.round(12 + Math.max(0, yf - 1985) * 2.5));
  const maxPrice = cid === 'aerospace' ? 480 : cid === 'cloud_dc' ? 360 : cid === 'industrial' || cid === 'automotors' ? 65 : 165;
  const unitsTotal = cid === 'aerospace' ? 350_000 : Math.round((4 + h * 14) * 1_000_000);
  const devDays = yf < 1985 ? 365 : yf < 2000 ? 600 : 820;

  const tender: Tender = {
    id: nextContractId(S),
    clientId: cid,
    clientName: cl.name,
    kind,
    titleRu: `${clDef.nameRu}: заказ ${Math.floor(yf)} г.`,
    titleEn: `${clDef.nameEn} Supply ${Math.floor(yf)}`,
    descRu: kind === 'cost_plus' ? 'Контракт с гарантированной маржой на малую серию.' : 'Процедурный OEM-тендер на крупную поставку процессоров.',
    descEn: kind === 'cost_plus' ? 'Low-volume guaranteed-margin supply contract.' : 'Procedural multi-year processor supply tender.',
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
      needFpu: yf >= 1992 && cid !== 'industrial',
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
    news(S, 'contract_breach', { client: c.clientName, title: c.titleEn, cost: fmtMoney(fine) }, 'bad');
  } else {
    cl.rep = clamp(cl.rep + 12, 0, 100);
    c.status = 'completed';
    unlock(S, 'contract_done');
    news(S, 'contract_done', { client: c.clientName, title: c.titleEn }, 'good');
  }
  if (c.productId !== undefined) {
    const p = S.products.find((x) => x.id === c.productId);
    if (p) {
      if (p.status === 'contract') p.status = 'disc';
      const stillBound = cs.active.find((x) => x.status === 'active' && x.id !== c.id && x.productId === p.id);
      p.contractId = stillBound ? stillBound.id : undefined;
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
    client: t.clientName, title: t.titleEn, rival: `${top.rivalName} (${top.chipName})`,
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
          news(S, 'contract_late', { client: c.clientName, title: c.titleEn }, 'warn');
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
      const quota = c.unitsTotal / Math.max(1, c.durationDays);
      const rem = Math.max(0, c.unitsTotal - c.unitsDelivered);
      const ship = Math.min(prod.stock, quota, rem);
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
        S.company.cash += rev;
        S.month.income.sales += rev;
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
