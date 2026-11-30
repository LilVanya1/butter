import { HEAT } from '../../data/economy';
import type { GameState } from '../../types/state';
import { spend } from '../economy/spend';
import { fmtMoney } from '../format';
import { rand } from '../math';
import { news } from '../tick/news';

export function heatMonthly(S: GameState): void {
  S.products.forEach((p) => {
    if (p.status !== 'sale' || p.monthSold < 1) { p.heatLevel = 0; return; }
    const lvl = p.temp >= HEAT.l3 ? 3 : p.temp >= HEAT.l2 ? 2 : p.temp >= HEAT.l1 ? 1 : 0;
    p.heatLevel = lvl;
    if (!lvl) return;
    const r = rand(S);
    if (lvl === 1 && r < 0.3) {
      p.rep *= 0.95;
      p.incidents++;
      S.company.brand = Math.max(0, S.company.brand - 0.5);
      news(S, 'heat1', { name: p.name, t: Math.round(p.temp) }, 'warn');
    } else if (lvl >= 2 && r < 0.55) {
      p.rep *= 0.85;
      p.incidents++;
      S.company.brand = Math.max(0, S.company.brand - 2);
      const refund = (p.monthRev || 0) * 0.05;
      spend(S, 'recalls', refund);
      news(S, 'heat2', { name: p.name, t: Math.round(p.temp), cost: fmtMoney(refund) }, 'bad');
    }
    if (lvl === 3 && p.incidents >= 2 && rand(S) < 0.4) {
      const cost = Math.min(p.revenue * 0.2, Math.max(0, S.company.cash) * 0.5 + p.revenue * 0.05);
      spend(S, 'recalls', cost);
      p.status = 'recalled';
      p.stock = 0;
      p.lines = 0;
      S.company.brand = Math.max(0, S.company.brand - 10);
      news(S, 'recall', { name: p.name, cost: fmtMoney(cost) }, 'bad');
      S._events.push({ type: 'toast', k: 'toast_recall', p: { name: p.name }, t: 'bad' });
    }
  });
}
