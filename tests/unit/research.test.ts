import { describe, expect, it } from 'vitest';
import { EQUIP_MAX, EQUIP_MIN, EQUIP_PER_ENG_MONTH, SEVERANCE_YEARS } from '../../src/data/research';
import { ENGINEER_SALARY } from '../../src/data/research';
import { dispatch } from '../../src/sim/commands';
import { defaultSpec } from '../../src/sim/design/defaults';
import { derivLimit, planDesign, startDesign } from '../../src/sim/projects/actions';
import { allocate, equipMult, etaRange, jobEta, jobFrac, jobSpeed, jobTarget, maturity, staffDay, techQuote } from '../../src/sim/research/model';
import { researchInfo } from '../../src/sim/research/actions';
import { step } from '../../src/sim/tick/day';
import { newGame } from '../../src/sim/tick/new-game';

describe('0.0.3b research model, staffing, licensing, and co-dev design', () => {
  it('techQuote and etaRange scale properly for early, on-time, and late starts', () => {
    const onTime = techQuote('node', '1um', 1984);
    const early = techQuote('node', '1um', 1982);
    const late = techQuote('node', '1um', 1995);
    expect(early.ahead).toBe(2);
    expect(early.costMult).toBeGreaterThan(10);
    expect(early.timeMult).toBeGreaterThan(2.5);
    expect(early.sigma).toBeGreaterThan(onTime.sigma);
    expect(late.late).toBe(11);
    expect(late.costMult).toBeCloseTo(0.4, 6);
    expect(late.timeMult).toBeCloseTo(0.6, 6);
    const [lo, hi] = etaRange(early.days, early.sigma);
    expect(lo).toBeLessThan(early.days);
    expect(hi).toBeGreaterThan(early.days);
  });

  it('equipMult bounds and queue-priority staff allocation work as specified', () => {
    const S = newGame({ difficulty: 'easy', seed: 20, histRivals: false, name: 'Lab', founder: 'F' });
    dispatch(S, { t: 'staff', v: 20 });
    S.rnd!.staff = 20;
    dispatch(S, { t: 'rdBudget', v: 0 });
    expect(equipMult(S)).toBeCloseTo(EQUIP_MIN, 6);
    dispatch(S, { t: 'rdBudget', v: 20 * EQUIP_PER_ENG_MONTH * 2 });
    expect(equipMult(S)).toBeCloseTo(EQUIP_MAX, 6);

    dispatch(S, { t: 'research', cat: 'node', id: '6um' });
    dispatch(S, { t: 'research', cat: 'trans', id: 'NMOS' });
    const alloc = allocate(S);
    expect(alloc.length).toBe(2);
    expect(alloc[0]).toBeGreaterThanOrEqual(alloc[1]);
    expect(jobSpeed(S, S.researching[0], alloc[0])).toBeGreaterThan(0);
    expect(jobEta(S, S.researching[0], 0)).toBe(Infinity);
  });

  it('manual layoffs pay severance immediately while auto attrition shrinks gradually', () => {
    const S = newGame({ difficulty: 'easy', seed: 21, histRivals: false, name: 'HR', founder: 'F' });
    S.rnd!.staff = 100;
    S.rnd!.target = 100;
    S.rnd!.auto = false;
    dispatch(S, { t: 'staff', v: 60, auto: false });
    const cash0 = S.company.cash;
    staffDay(S);
    const expectedSev = 40 * ENGINEER_SALARY * SEVERANCE_YEARS;
    expect(S.rnd!.staff).toBe(60);
    expect(cash0 - S.company.cash).toBeGreaterThan(expectedSev);

    const A = newGame({ difficulty: 'easy', seed: 21, histRivals: false, name: 'HR2', founder: 'F' });
    A.rnd!.staff = 100;
    A.rnd!.target = 60;
    A.rnd!.auto = true;
    staffDay(A);
    expect(A.rnd!.staff).toBeGreaterThan(60);
    expect(A.rnd!.staff).toBeLessThan(100);
  });

  it('tech maturity moves proto -> pilot -> volume and blocks oversized derivatives', () => {
    const S = newGame({ difficulty: 'easy', seed: 22, histRivals: true, name: 'Mat', founder: 'F' });
    S.company.cash = 1e9;
    dispatch(S, { t: 'staff', v: 50 });
    S.rnd!.staff = 50;
    // Co-dev: design on 6um while 6um is actively researching
    expect(dispatch(S, { t: 'research', cat: 'node', id: '6um' }).ok).toBe(true);
    const spec = defaultSpec(S);
    spec.node = '6um';
    const dRes = startDesign(S, spec);
    expect(dRes.ok).toBe(true);
    step(S, 30);
    expect(S.projects.length).toBe(1);

    // Finish research and verify maturity progression
    S.researched.node['6um'] = true;
    S.rnd!.done['node:6um'] = S.day;
    expect(maturity(S, 'node', '6um')).toBe('proto');
    S.day += Math.ceil(0.6 * 365);
    expect(maturity(S, 'node', '6um')).toBe('pilot');
    S.day += Math.ceil(1.2 * 365);
    expect(maturity(S, 'node', '6um')).toBe('volume');

    // Derivative limit error check
    const parentSpec = defaultSpec(S);
    const parent = {
      id: 99, name: 'Base', brand: '', spec: parentSpec, perf: 0.2, power: 1, temp: 40, ipc: 0.1,
      transistors: 2300, yield: 0.9, unitCost: 40, dpw: 200, waferCost: 1400, atp: 10,
      price: 300, lines: 0, status: 'sale' as const, stock: 0, launch: 0, sold: 0, revenue: 0, profit: 0,
      pop: 1, rep: 1, avgSales: 1, noSaleDays: 0, seg: {}, peakShare: 0, heatLevel: 0, incidents: 0,
      rdCost: 1e5, monthSold: 0, invWarn: false,
    };
    S.products.push(parent);
    const bigDeriv = { ...parentSpec, base: 99, area: 80 };
    const est = planDesign(S, bigDeriv);
    expect(est.transistors).toBeGreaterThan(derivLimit(parent));
    expect(est.errors).toContain('derivTooBig');
    expect(researchInfo(S, 'node', '6um').done).toBe(true);
  });

  it('never returns 0 days ETA on delayed or risk-adjusted jobs past planned days, and completes cleanly', () => {
    const S = newGame({ difficulty: 'normal', seed: 25, histRivals: false, name: 'EtaLab', founder: 'F' });
    S.company.cash = 100e6;
    dispatch(S, { t: 'staff', v: 30, auto: false });
    S.rnd!.staff = 30;
    expect(dispatch(S, { t: 'research', cat: 'node', id: '6um' }).ok).toBe(true);

    const job = S.researching[0];
    job.days = 100;
    job.risk = 1.2; // true target = 120 days

    // Before reaching planned days (progress 50 < 100): hidden delay stays concealed
    job.progress = 50;
    expect(jobTarget(job)).toBe(100);
    expect(jobEta(S, job, 30)).toBeGreaterThanOrEqual(40);

    // Step across planned 100d mark -> delayed flips true and ETA reflects true remaining risk work (~97% case!)
    job.progress = 120 * 0.97; // 116.4 -> 97% done
    job.delayed = true;
    expect(jobTarget(job)).toBeCloseTo(120, 6);
    expect(jobFrac(job)).toBeCloseTo(0.97, 3);
    const eta97 = jobEta(S, job, 30);
    expect(eta97).toBeGreaterThanOrEqual(1);

    // Even when overrun is tiny (risk = 1.005 -> need <= days + 1 without `delayed` news), ETA stays >= 1 (never 0!)
    job.delayed = false;
    job.risk = 1.005;
    job.progress = 100.1;
    expect(jobFrac(job)).toBeLessThan(1);
    expect(jobEta(S, job, 30)).toBeGreaterThanOrEqual(1);

    // Stepping forward finishes the delayed research and removes it from active list
    let safety = 0;
    while (S.researching.length > 0 && safety < 20) {
      step(S, 1);
      if (S.researching.length > 0) {
        expect(jobEta(S, S.researching[0], S.rnd!.staff)).toBeGreaterThanOrEqual(1);
      }
      safety++;
    }
    expect(S.researched.node['6um']).toBe(true);
    expect(S.researching.length).toBe(0);
  });
});
