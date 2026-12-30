import { credit } from '../economy/spend';
import { END_YEAR } from '../../data/meta';
import { SEGMENTS } from '../../data/segments';
import { TAX_RATE } from '../../data/economy';
import { platformMonthly } from '../platform/actions';
import { foundryMonthly } from '../foundry/actions';
import { regulatorsMonthly } from '../regulators/actions';
import { weightedShare } from '../market/shares';
export { weightedShare };
import type { GameState, MonthBucket } from '../../types/state';
import { gameYf } from '../calendar';
import { clamp } from '../math';
import { score, valuation } from '../economy/books';
import { waferSize } from '../economy/fab';
import { yieldAndCost } from '../design/yield';
import { heatMonthly } from '../heat/month';
import { satisfactionMonthly } from '../market/satisfaction';
import { rivalActive } from '../rivals/init';
import { rivalValuation } from '../rivals/cost';
import { LEGEND_SHARE } from '../products/actions';
import { rivalsMonthly } from '../rivals/month';
import { fmtMoney } from '../format';
import { news } from './news';
import { achMonthly, achYear, unlock } from '../achievements';
import { goalsMonthly } from '../goals';

export function newMonth(): MonthBucket {
  return { income: { sales: 0 }, expense: { design: 0, research: 0, lab: 0, wafers: 0, fab: 0, overhead: 0, marketing: 0, interest: 0, holding: 0, recalls: 0, expansion: 0, tax: 0 } };
}

export function overallShare(S: GameState, who: string): number {
  let tot = 0;
  let me = 0;
  SEGMENTS.forEach((seg) => {
    const s = S.segStats[seg.id] || {};
    Object.keys(s).forEach((k) => { tot += s[k]; if (k === who) me += s[k]; });
  });
  return tot > 0 ? me / tot : 0;
}


export function snapshot(S: GameState): void {
  const vals: Record<string, number> = { you: valuation(S) };
  S.rivals.forEach((r) => { vals[r.id] = rivalActive(r) ? rivalValuation(S, r) : 0; });
  let tot = 0;
  Object.keys(vals).forEach((k) => { tot += vals[k]; });
  const share: Record<string, number> = {};
  Object.keys(vals).forEach((k) => {
    const v = tot > 0 ? Math.round(vals[k] / tot * 1e4) / 1e4 : 0;
    if (v > 0 || k === 'you') share[k] = v;
  });
  S.history.push({ day: S.day, cash: S.company.cash, val: vals.you, rev: S.stats.totalRevenue, score: score(S), share, debt: S.company.debt });
  if (S.history.length > 1000) S.history.shift();
}

import { updateFamilies } from '../series/reputation';

export function monthEnd(S: GameState, prev: { y: number; m: number }): void {
  const mo = S.month;
  let inc = 0;
  let exp = 0;
  Object.keys(mo.income).forEach((k) => { inc += mo.income[k as 'sales']; });
  Object.keys(mo.expense).forEach((k) => { exp += mo.expense[k]; });
  const taxable = inc - exp - (S.taxLoss || 0);
  if (taxable > 0) {
    const tax = taxable * TAX_RATE;
    credit(S, 'tax', -tax);
    mo.expense.tax = tax;
    exp += tax;
    S.taxLoss = 0;
  } else S.taxLoss = Math.min(-taxable, 1e15);
  S.months.push({ direct: mo.direct || 0, y: prev.y, m: prev.m, income: inc, expense: exp, net: inc - exp, detail: mo });
  if (S.months.length > 800) S.months.shift();
  const older = S.months[S.months.length - 25];
  if (older?.detail) {
    older.expenseTotals = Object.fromEntries(Object.entries(older.detail.expense).filter(([, value]) => value > 0));
    delete older.detail;
  }
  S.month = newMonth();
  const yf = gameYf(S);
  const w = waferSize(S);
  S.products.forEach((p) => {
    const yc = yieldAndCost(p.spec, yf, w);
    p.yield = yc.yield;
    p.dpw = yc.dpw;
    p.waferCost = yc.waferCost;
    p.unitCost = yc.unitCost;
    p.atp = yc.atp;
    let best = 0;
    Object.keys(p.seg || {}).forEach((k) => { if (p.seg[k] > best) best = p.seg[k]; });
    if (p.status === 'sale') p.peakShare = Math.max(p.peakShare, best);
    if (p.status === 'sale' && best >= LEGEND_SHARE) p.domMonths = (p.domMonths || 0) + 1;
    // A share of potential orders alone cannot create word of mouth. A new
    // model builds up to a full month's exposure as units reach customers.
    const exposure = S.setup?.marketRules === 2 ? Math.min(1, p.monthSold / Math.max(1, p.avgSales * 30)) : 1;
    p.pop = clamp(p.pop * 0.9 + (0.7 + best * 2 * exposure) * 0.1, 0.5, 1.6);
    if(p.status==='sale'||p.status==='contract') (p.monthlyUnits ??= []).push(p.monthSold);
    p.monthRev = p.monthSold * p.price;
  });
  heatMonthly(S);
  const sh = overallShare(S, 'you');
  const target = 10 + 80 * Math.sqrt(sh);
  S.company.brand = clamp(S.company.brand + (target - S.company.brand) * 0.05, 0, 100);
  satisfactionMonthly(S, yf);
  updateFamilies(S);
  S.products.forEach((p) => { p.monthSold = 0; });
  rivalsMonthly(S, yf);
  const rec = { day: S.day, seg: {} as Record<string, Record<string, number>> };
  SEGMENTS.forEach((seg) => {
    const s = S.segStats[seg.id] || {};
    let tot = 0;
    Object.keys(s).forEach((k) => { tot += s[k]; });
    rec.seg[seg.id] = {};
    Object.keys(s).forEach((k) => {
      const v = tot > 0 ? Math.round(s[k] / tot * 1000) / 1000 : 0;
      if (v > 0 || k === 'you') rec.seg[seg.id][k] = v;
    });
  });
  S.lastShares = rec.seg;
  S.shareHist.push(rec);
  if (S.shareHist.length > 800) S.shareHist.shift();
  S.segStats = {};
  snapshot(S);
  platformMonthly(S, yf);
  foundryMonthly(S, yf);
  regulatorsMonthly(S, yf);
  achMonthly(S);
  goalsMonthly(S);
}

export function yearEnd(S: GameState, y: number): void {
  const ranking = [{ id: 'you', v: valuation(S) }];
  S.rivals.forEach((r) => { if (rivalActive(r)) ranking.push({ id: r.id, v: rivalValuation(S, r) }); });
  ranking.sort((a, b) => b.v - a.v);
  const pos = 1 + ranking.map((x) => x.id).indexOf('you');
  news(S, 'year_report', { y: y - 1, val: fmtMoney(ranking[pos - 1].v), pos, n: ranking.length }, 'report');
  S._events.push({ type: 'newYear', y });
  achYear(S, y, pos);
  if (y >= END_YEAR && !S.gameOver && !S.endless) {
    S.gameOver = { reason: 'end', day: S.day, score: score(S), pos };
    news(S, 'game_end', {}, 'report');
    unlock(S, 'finale');
    S._events.push({ type: 'gameOver' });
  }
}
