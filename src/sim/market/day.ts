import { activeSegments } from '../../data/segments';
import type { GameState } from '../../types/state';
import { gameYf } from '../calendar';
import { spend, credit } from '../economy/spend';
import { attract, segDemand } from './demand';
import { offers } from './offers';
import { royaltyRate } from '../research/actions';

const SHARP = 2.2;
const OUTSIDE = 0.6;

function addSeg(S: GameState, seg: string, who: string, u: number): void {
  const s = S.segStats[seg] = S.segStats[seg] || {};
  s[who] = (s[who] || 0) + u;
}

export function marketDay(S: GameState, yf = gameYf(S)): void {
  const rl = royaltyRate(S);
  const list = offers(S, yf);
  const rivalWant: Record<string, number> = {};
  const activeSegs = activeSegments(yf);
  activeSegs.forEach((seg) => {
    const D = segDemand(S, seg, yf);
    let W = 0;
    const ws = list.map((o) => { const w = Math.pow(attract(seg, o, yf), SHARP); W += w; return w; });
    const cap = W / (W + OUTSIDE);
    list.forEach((o, i) => {
      const want = W > 0 ? D * cap * ws[i] / W : 0;
      o.want = (o.want || 0) + want;
      o.segWant = o.segWant || {};
      o.segWant[seg.id] = want;
      o.share = o.share || {};
      o.share[seg.id] = W > 0 ? ws[i] / W : 0;
    });
  });
  // T-28 (audit 058 #18): a discontinued or recalled chip that is no longer on the shelf sells nothing — its average
  // decays instead of freezing at the last value («sales/day 62» on a chip that is gone).
  S.products.forEach((p) => {
    if ((p.status === 'disc' || p.status === 'recalled') && !list.some((o) => o.p === p)) { p.avgSales *= 0.97; p.dayUnits = 0; }
  });
  list.forEach((o) => {
    if (o.owner === 'you' && o.p) {
      const p = o.p;
      const units = Math.min(p.stock, o.want || 0);
      p.stock -= units;
      const rev = units * p.price;
      p.sold += units;
      p.revenue += rev;
      p.profit += units * (p.price - p.unitCost);
      p.monthSold += units;
      p.avgSales = p.avgSales * 0.97 + (o.want || 0) * 0.03;
      p.dayUnits = units;
      p.noSaleDays = units > 0.5 ? 0 : p.noSaleDays + 1;
      p.listLow = Math.min(p.price, (p.listLow ?? p.price) * 1.01);
      credit(S, 'sales', rev);
      S.month.income.sales += rev;
      if (S.x86 && S.x86.licensed && S.x86.royalty && rev > 0) spend(S, 'royalty', rev * S.x86.royalty);
      if (rl > 0 && rev > 0) spend(S, 'royalty', rev * rl);
      S.stats.cpusSold += units;
      S.stats.totalRevenue += rev;
      p.seg = o.share || {};
      p.segWant = o.segWant;
      const ratio = (o.want || 0) > 0 ? units / (o.want || 1) : 0;
      const activeSegs = activeSegments(yf);
  activeSegs.forEach((seg) => { addSeg(S, seg.id, 'you', (o.segWant?.[seg.id] || 0) * ratio); });
    } else {
      rivalWant[o.owner] = (rivalWant[o.owner] || 0) + (o.want || 0);
    }
  });
  list.forEach((o) => {
    if (o.owner === 'you' || !o.r || !o.q) return;
    const r = o.r;
    const tot = rivalWant[r.id] || 1;
    const ratio = Math.min(1, r.capacity / tot);
    const units = (o.want || 0) * ratio;
    const rev = units * o.q.price;
    r.cash += rev - units * o.q.unitCost;
    r.monthRev += rev;
    r.monthUnits += units;
    r.util = Math.min(1.5, tot / r.capacity);
    o.q.sold += units;
    o.q.seg = o.share || {};
    const activeSegs = activeSegments(yf);
  activeSegs.forEach((seg) => { addSeg(S, seg.id, r.id, ((o.segWant || {})[seg.id] || 0) * ratio); });
  });
}
