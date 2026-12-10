import { brandGain } from '../marketing/brand';
import { CONTRACT_ARCHIVE_LIMIT } from '../../data/contracts';
import type { ActiveContract, Tender } from '../../types/contracts';
import type { GameState } from '../../types/state';
import { gameYf } from '../calendar';
import { spend } from '../economy/spend';
import { fmtMoney } from '../format';
import { clamp } from '../math';
import { news } from '../tick/news';
import { unlock } from '../achievements';
import { breachContract } from './actions';
import { rivalBenchmark } from './eval';
import { ensureClient, initContracts } from './init';
import { spawnHistTenders, spawnProcTender } from './spawn';
import { retailReserve, shipOneContract, stockShareFor } from './ship';
import { TUNE } from '../production/auto';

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
          // Exclusive custom leftover stays off the shelf (user can resume). OEM leftover and a retail chip that an
          // exclusive deal borrowed (wasRetail) go back to retail.
          const custom = (c.kind === 'exclusive' || c.kind === 'semi_custom') && !p.wasRetail;
          p.wasRetail = undefined;
          p.status = custom ? 'disc' : 'sale';
          p.noSaleDays = 0;
          if (custom && p.stock > 0) p.retailHold = true;
        }
      } else p.contractId = stillBound.id;
    }
  }
  cs.active = cs.active.filter((x) => x.id !== c.id);
  c.closedDay = S.day;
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

  const shareOf = new Map<number, number>();
  const reserveOf = new Map<number, number>();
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
      // Ship from the warehouse first, ahead of the daily quota: leftover stock from retail (or overproduction)
      // can close the contract in one day. Several contracts on one SKU split the stock pro rata to remaining units.
      // The retail floor stays on the shelf (see retailReserve); reserve is fixed per SKU for the day.
      if (!shareOf.has(prod.id)) {
        const rsv = retailReserve(prod, TUNE.floor);
        reserveOf.set(prod.id, rsv);
        shareOf.set(prod.id, stockShareFor(S, prod.id, rsv));
      }
      const rsvLeft = Math.min(prod.stock, reserveOf.get(prod.id) || 0);
      shipOneContract(S, c, shareOf.get(prod.id) || 0, rsvLeft);
    }

    if (c.unitsDelivered >= c.unitsTotal - 0.5 || S.day >= c.endDay) {
      finishContract(S, c);
    }
  }
}
