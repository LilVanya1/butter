import { describe, expect, it } from 'vitest';
import { HEAT } from '../../src/data/economy';
import { defaultSpec } from '../../src/sim/design/defaults';
import { heatMonthly } from '../../src/sim/heat/month';
import { newGame } from '../../src/sim/tick/new-game';
import type { Product } from '../../src/types/state';

function hotProd(S: ReturnType<typeof newGame>, temp: number): Product {
  return {
    id: 1, name: 'PrescottX', brand: '', spec: defaultSpec(S), perf: 10, power: 150, temp, ipc: 1,
    transistors: 1e6, yield: 0.8, unitCost: 40, dpw: 100, waferCost: 2000, atp: 15,
    price: 300, lines: 1, status: 'sale', stock: 1000, launch: 0, sold: 500, revenue: 150000, profit: 100000,
    pop: 1, rep: 1, avgSales: 50, noSaleDays: 0, seg: {}, peakShare: 0.2, heatLevel: 0, incidents: 0,
    rdCost: 1e6, monthSold: 100, monthRev: 30000, invWarn: false,
  };
}

describe('thermal incidents and product recalls', () => {
  it('skips heat checks for idle or non-sale products', () => {
    const S = newGame({ difficulty: 'normal', seed: 1, histRivals: false, name: 'Cool', founder: 'F' });
    const p = hotProd(S, HEAT.l3 + 20);
    p.monthSold = 0;
    S.products.push(p);
    heatMonthly(S);
    expect(p.heatLevel).toBe(0);
    expect(p.incidents).toBe(0);
  });

  it('triggers heat level 2 refunds and eventual level 3 recall', () => {
    const S = newGame({ difficulty: 'normal', seed: 7, histRivals: false, name: 'Lava', founder: 'F' });
    const p = hotProd(S, HEAT.l3 + 15);
    S.products.push(p);
    const cash0 = S.company.cash;
    for (let i = 0; i < 40 && p.status === 'sale'; i++) {
      p.monthSold = 100;
      p.monthRev = 50000;
      p.stock = 500;
      heatMonthly(S);
    }
    expect(p.heatLevel).toBe(3);
    expect(p.status).toBe('recalled');
    expect(p.stock).toBe(0);
    expect(p.lines).toBe(0);
    expect(S.company.cash).toBeLessThan(cash0);
    expect(S._events.some((e) => e.type === 'toast' && e.k === 'toast_recall')).toBe(true);
  });
});
