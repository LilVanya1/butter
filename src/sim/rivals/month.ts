import { DEMAND } from '../../data/demand';
import { TAX_RATE } from '../../data/economy';
import { activeSegments, segShare } from '../../data/segments';
import type { GameState, Rival } from '../../types/state';
import { diff } from '../economy/books';
import { fmtMoney } from '../format';
import { clamp, logInterp, rand } from '../math';
import { brandGain } from '../marketing/brand';
import { news } from '../tick/news';
import { x86Share } from '../x86/bonus';
import { rivalCapexPerUnit, rivalCreditMonthly, rivalDraw, rivalOpexForDie, rivalOpexPerUnit } from './cost';
import { respond } from './strategy';
import { histMonthly } from './hist-life';
import { rivalActive } from './init';
import { pickSegment, rivalLaunch } from './launch';

export function rivalsDay(S: GameState, yf: number): void {
  S.rivals.forEach((r) => {
    if (!rivalActive(r)) return;
    if (r.adLeft > 0 && --r.adLeft === 0) r.adBoost = 0;
    r.opexU = r.opexU || rivalOpexPerUnit(yf, r.nodeIdx);
    r.cash -= r.capacity * r.opexU;
    rivalDraw(r);
  });
}

// Rival launches have no project ledger. Fund development from new surplus
// (up to 18% of sales, at most half the gain), then tax the remainder.
// Netting debt and carrying the previous peak excludes loans and loss recovery.
export function settleRivalCosts(r: Rival, sales: number) {
  const net = r.cash - (r.debt || 0);
  const peak = r.retainedPeak ?? net;
  const gain = Math.max(0, net - peak);
  const development = Math.min(sales * .18, gain * .5);
  const retained = (gain - development) * (1 - TAX_RATE);
  r.cash -= gain - retained;
  const results = r.profit12 ??= [];
  results.push(net - gain + retained - (r.lastNetCash ?? peak));
  if (results.length > 12) results.shift();
  r.lastNetCash = r.cash - (r.debt || 0);
  r.retainedPeak = peak + retained;
}

export function rivalsMonthly(S: GameState, yf: number): void {
  const d = diff(S);
  const shares = S.lastShares || {};
  S.rivals.forEach((r) => {
    if (r.hist) {
      let ysh = 0;
      activeSegments(yf).forEach((sg) => { ysh += ((shares[sg.id] || {}).you || 0) * segShare(sg.id, yf); });
      if (!histMonthly(S, r, yf, ysh)) return;
    }
    if (r.dead) return;
    r.rev12.push(r.monthRev);
    if (r.rev12.length > 12) r.rev12.shift();
    r.cash -= r.monthRev * 0.06;
    r.monthRev = 0;
    r.monthUnits = 0;

    const focusShare = shares[r.focus] ? (shares[r.focus][r.id] || 0) : 0;
    const youShare = shares[r.focus] ? (shares[r.focus].you || 0) : 0;
    const hasFocus = r.products.some((q) => q.mainSeg === r.focus);
    const react = !S.setup?.dynamicMarket && youShare > 0.3 && youShare > focusShare * 1.5 && S.day - r.lastLaunch > 240;
    if (r.hist) {
      if (react && rand(S) < 0.5) r.products.forEach((q) => { q.price = Math.max((q.fullCost || q.unitCost) * 1.05, q.price * 0.92); });
    } else if (react) {
      r.products.forEach((q) => { q.price = Math.max((q.fullCost || q.unitCost) * 1.1, q.price * 0.9); });
      rivalLaunch(S, r, yf, r.focus, 'react');
    } else if (S.day >= r.nextLaunch || !hasFocus) {
      const seg = (!hasFocus || rand(S) < 0.65) ? r.focus : pickSegment(S);
      rivalLaunch(S, r, yf, seg, 'normal');
    }

    if (r.hist) r.products.forEach((q) => {
      q.price *= 0.991;
      if (r.util < 0.3) q.price *= 0.93;
      else if (r.util < 0.5) q.price *= 0.96;
      else if (r.util < 0.7) q.price *= 0.985;
      else if (r.util > 0.98) q.price *= 1.02;
      const qs = q.seg && q.seg[q.mainSeg] !== undefined ? q.seg[q.mainSeg] : 0.2;
      if (qs < 0.05) q.price *= 0.92;
      else if (qs < 0.12) q.price *= 0.97;
      q.price = Math.max(q.price, (q.fullCost || q.unitCost) * 1.05);
    });
    else r.products.forEach((q) => {
      const s = q.seg && q.seg[q.mainSeg] !== undefined ? q.seg[q.mainSeg] : 0.2;
      q.price *= 0.988;
      if (s < 0.08) q.price *= 0.93;
      else if (s < 0.15 && rand(S) < 0.5) q.price *= 0.97;
      else if (s > 0.45) q.price *= 1.03;
      q.price = Math.max(q.price, (q.fullCost || q.unitCost) * 1.1);
    });
    r.products = r.products.filter((q) => S.day - q.launch < 365 * (r.hist ? (q.mainSeg === 'emb' ? 12 : 6) : 7) || r.products.length === 1);

    r.opexU = r.hist && r.dieRef ? rivalOpexForDie(yf, r.nodeIdx, r.dieRef) : rivalOpexPerUnit(yf, r.nodeIdx);
    const opexM = r.capacity * r.opexU * 30;
    respond(S, r, youShare, focusShare, opexM);
    if (r.adLeft <= 0 && r.cash > opexM * 6 && rand(S) < 0.1 * d.rival) {
      const ad = Math.min(r.cash * 0.04, 150e6);
      r.cash -= ad;
      r.adBoost = 0.25;
      r.adLeft = 60;
      r.brand = brandGain(r.brand, 4);
      news(S, 'rival_ad', { r: r.name, cost: fmtMoney(ad) }, 'rival');
    }
    if (r.hist) {
      const want = r.util * r.capacity;
      const tgt = Math.max(60, want * 1.1);
      if (tgt > r.capacity) {
        const addH = Math.min(tgt - r.capacity, r.capacity * 0.6 + 200);
        const costH = addH * (r.opexU || 0) * 7 * 365 * 0.4;
        if (r.cash > costH || r.backed) { r.cash -= costH; r.capacity += addH; }
      } else if (r.util < 0.75) r.capacity = Math.max(60, r.capacity * 0.9 + tgt * 0.1);
    } else if (r.util > 0.9) {
      const add = r.capacity * 0.25;
      const cost = add * rivalCapexPerUnit(yf, r.nodeIdx);
      if (r.cash > cost * 2) {
        r.cash -= cost;
        r.capacity += add;
        if (rand(S) < 0.25) news(S, 'rival_expand', { r: r.name }, 'rival');
      }
    } else if (r.util < 0.6 && r.capacity > 30) {
      r.capacity *= r.util < 0.35 ? 0.85 : 0.93;
    }
    let mine = 0;
    const actSegs = activeSegments(yf);
    actSegs.forEach((seg) => { const sh = shares[seg.id] || {}; mine += sh[r.id] || 0; });
    let target = 10 + 80 * Math.sqrt(mine / Math.max(1, actSegs.length));
    if (r.hist) target = Math.max(target, r.brandBase || 0);
    if (r.hist && S.x86 && x86Share(S, r.id) >= 1) target = Math.max(target, (r.brandBase || 0) + 6 * S.x86.fired.length);
    r.brand = clamp(r.brand + (target - r.brand) * 0.03, 0, 100);
    rivalCreditMonthly(r, r.capacity * (r.opexU || 0) * 30);
    if (S.setup?.rivalCosts) settleRivalCosts(r, r.rev12[r.rev12.length - 1]);
    if (r.cash < 0 && r.backed) { r.cash = 0; r.capacity *= 0.95; }
    if (r.hist && r.backed) r.capacity = Math.max(r.capacity, logInterp(DEMAND, yf) * d.demand * (r.capShare || 0) * 0.4);
    if (r.cash < 0) {
      r.capacity *= 0.9;
      const rev = r.rev12.reduce((a, b) => a + b, 0);
      if (r.cash < -(rev * 0.5 + 65e6)) {
        r.dead = true;
        r.products = [];
        news(S, 'rival_bankrupt', { r: r.name }, 'rival');
      }
    }
  });
}

export function rivalName(S: GameState, id: string): string {
  if (id === 'you') return S.company.name;
  const r = S.rivals.filter((x) => x.id === id)[0];
  return r ? r.name : id;
}

export { rivalActive };
