import { describe, expect, it } from 'vitest';
import { dispatch, replay } from '../../src/sim/commands';
import { serialize } from '../../src/sim/save/codec';
import { offers } from '../../src/sim/market/offers';
import { evaluateBid, pkgMatchesClass, specFitsReq } from '../../src/sim/contracts/eval';
import { defaultSpec } from '../../src/sim/design/defaults';
import { evalDesign } from '../../src/sim/design/eval';
import { newGame } from '../../src/sim/tick/new-game';
import { step } from '../../src/sim/tick/day';
import { ensureClient, initContracts } from '../../src/sim/contracts/init';

function fastForwardToYear(S: ReturnType<typeof newGame>, targetYear: number) {
  while (1971 + Math.floor(S.day / 365) < targetYear && !S.gameOver) {
    if (S.company.cash < 50_000_000) S.company.cash = 100_000_000;
    step(S, 30);
  }
}

describe('Phase 1 contracts, tenders, semi-custom, second-source, and anti-exploit penalties', () => {
  it('spawns historical tenders including IBN PC 1980 and procedural tenders when histRivals=false', () => {
    const S = newGame({ difficulty: 'easy', seed: 101, histRivals: true, name: 'ConCo', founder: 'F' });
    fastForwardToYear(S, 1981);
    const open = S.contracts!.tenders.filter((t) => t.status === 'open');
    expect(open.some((t) => t.templateId === 'ibn_pc_1980')).toBe(true);

    const P = newGame({ difficulty: 'easy', seed: 101, histRivals: false, name: 'ProcCo', founder: 'F' });
    step(P, 200);
    expect(P.contracts!.tenders.length).toBeGreaterThanOrEqual(1);
    expect(P.contracts!.tenders[0].templateId).toBeUndefined();
  });

  it('validates spec requirements and scores negotiation sliders properly', () => {
    const S = newGame({ difficulty: 'easy', seed: 102, histRivals: true, name: 'ScoreCo', founder: 'F' });
    S.company.cash = 100_000_000;
    S.researched.node['3um'] = true;
    S.researched.trans.HMOS = true;
    S.researched.pkg.PGA = true;
    expect(pkgMatchesClass('DIP', 'compact')).toBe(true);
    expect(pkgMatchesClass('DIP', 'desktop')).toBe(false);
    expect(pkgMatchesClass('BGA', 'compact')).toBe(true);

    fastForwardToYear(S, 1981); // ~1981 -> Atarri 1977 & IBN 1980 open
    const ibn = S.contracts!.tenders.find((t) => t.templateId === 'ibn_pc_1980')!;
    expect(ibn).toBeDefined();

    // Spec with PGA violates compact reqPkg; tiny 4004 violates reqPerf
    const badPkgSpec = { ...defaultSpec(S), node: '3um', trans: 'HMOS', pkg: 'PGA', freq: 5, area: 33 };
    const eBadPkg = evalDesign(badPkgSpec, 1980.3, 100);
    expect(specFitsReq(badPkgSpec, eBadPkg, ibn.req).reasons).toContain('reqPkg');

    // Valid DIP 3um 5 MHz spec passes and wins at competitive price, loses if greedy price + max NRE
    const goodSpec = { ...defaultSpec(S), node: '3um', trans: 'HMOS', pkg: 'DIP', freq: 5, area: 33 };
    const eGood = evalDesign(goodSpec, 1980.3, 100);
    const winRes = evaluateBid(S, ibn, goodSpec, eGood, {
      tenderId: ibn.id, targetType: 'new', spec: goodSpec, unitPrice: ibn.req.maxPrice * 0.9, nreShare: 0, strictSla: true,
    });
    const greedyRes = evaluateBid(S, ibn, goodSpec, eGood, {
      tenderId: ibn.id, targetType: 'new', spec: goodSpec, unitPrice: ibn.req.maxPrice * 1.15, nreShare: ibn.maxNreShare, strictSla: false,
    });
    expect(winRes.fits.ok).toBe(true);
    expect(winRes.score).toBeGreaterThan(greedyRes.score);
    expect(winRes.wins).toBe(true);

    // Client reputation < 25 blocks major tenders
    ensureClient(S, 'ibn').rep = 20;
    const blocked = evaluateBid(S, ibn, goodSpec, eGood, {
      tenderId: ibn.id, targetType: 'new', spec: goodSpec, unitPrice: ibn.req.maxPrice * 0.9, nreShare: 0, strictSla: true,
    });
    expect(blocked.repBlocked).toBe(true);
    expect(blocked.wins).toBe(false);
  });

  it('enforces exclusive/semi-custom shelf isolation, daily shipments, second-source licensing, and replay determinism', () => {
    const S = newGame({ difficulty: 'easy', seed: 103, histRivals: true, name: 'ShipCo', founder: 'F' });
    S.company.cash = 500_000_000;
    S.fab.lines = 40;
    S.researched.node['3um'] = true;
    S.researched.trans.HMOS = true;
    S.researched.pkg.DIP = true;

    // Open tenders through 1981 without unlocking future expensive fabs prematurely
    fastForwardToYear(S, 1981);
    const ibn = S.contracts!.tenders.find((t) => t.templateId === 'ibn_pc_1980' && t.status === 'open')!;
    const spec80 = { ...defaultSpec(S), node: '3um', trans: 'HMOS', pkg: 'DIP', freq: 5, area: 33 };
    const rIbn = dispatch(S, {
      t: 'bidContract',
      bid: { tenderId: ibn.id, targetType: 'new', spec: spec80, unitPrice: ibn.req.maxPrice * 0.88, nreShare: 0.1, strictSla: true },
    });
    expect(rIbn.ok && rIbn.won).toBe(true);
    const ac0 = S.contracts!.active.find((c) => c.id === (rIbn as { contractId: number }).contractId)!;
    if (ac0.projectId !== undefined) dispatch(S, { t: 'invest', pid: ac0.projectId, v: 2 });

    // Step until the new chip ships and verify second-source grants AMB a chip
    step(S, 1050);
    const acIbn = S.contracts!.active.concat(S.contracts!.history).find((c) => c.templateId === 'ibn_pc_1980')!;
    expect(acIbn.productId).toBeDefined();
    expect(acIbn.secondSourceGranted).toBe(true);
    const amb = S.rivals.find((r) => r.id === 'amb')!;
    expect(amb.products.some((p) => p.name.includes('-2S'))).toBe(true);
    expect(acIbn.unitsDelivered).toBeGreaterThan(0);

    // Move to 1993 for Appel exclusive contract and verify SKU uses status 'contract' and is excluded from retail offers()
    S.researched.node['600nm'] = true;
    S.researched.trans.CMOS = true;
    S.researched.pkg.PGA = true;
    S.researched.feat.fpu = true;
    S.researched.feat.cache = true;
    S.researched.mem.fpm = true;
    S.researched.arch.bp = true;
    S.researched.arch.ss = true;
    S.company.cash = 3_000_000_000;
    fastForwardToYear(S, 1994);
    const appel = S.contracts!.tenders.find((t) => t.templateId === 'appel_1993' && t.status === 'open')!;
    expect(appel).toBeDefined();
    const spec93 = {
      ...defaultSpec(S),
      node: '600nm', trans: 'CMOS', pkg: 'PGA', freq: 66, area: 140, l1: 16, arch: ['bp', 'ss'], mem: 'fpm', fpu: true, feat: ['cache', 'fpu'],
    };
    const cashBeforeAdvance = S.company.cash;
    const rApp = dispatch(S, {
      t: 'bidContract',
      bid: { tenderId: appel.id, targetType: 'new', spec: spec93, unitPrice: 220, nreShare: 0.35, strictSla: false },
    });
    expect(rApp).toMatchObject({ ok: true, won: true });
    expect(S.company.cash).toBeGreaterThan(cashBeforeAdvance); // received NRE upfront
    const acApp = S.contracts!.active.find((c) => c.id === (rApp as { contractId: number }).contractId)!;
    if (acApp.projectId !== undefined) dispatch(S, { t: 'invest', pid: acApp.projectId, v: 2 });

    step(S, 1450);
    const exclProd = S.products.find((p) => p.contractId === (rApp as { contractId?: number }).contractId)!;
    expect(exclProd).toBeDefined();
    expect(exclProd.status).toBe('contract');
    expect(offers(S).some((o) => o.p?.id === exclProd.id)).toBe(false);
  });

  it('replays bidContract and abandonContract bit-for-bit without mutating S.rng', () => {
    const P = newGame({ difficulty: 'easy', seed: 106, histRivals: false, name: 'RepCo', founder: 'F' });
    step(P, 200);
    const td = P.contracts!.tenders.find((t) => t.status === 'open')!;
    expect(td).toBeDefined();
    const spec = defaultSpec(P);
    const res = dispatch(P, {
      t: 'bidContract',
      bid: { tenderId: td.id, targetType: 'new', spec, unitPrice: td.req.maxPrice * 0.9, nreShare: 0.2, strictSla: false },
    });
    expect(res).toMatchObject({ ok: true, won: true });
    step(P, 120);
    dispatch(P, { t: 'abandonContract', cid: (res as { contractId: number }).contractId });
    step(P, 30);

    const R = replay(P.setup!, P.log!, P.day);
    expect(JSON.parse(serialize(R)).state).toEqual(JSON.parse(serialize(P)).state);
  });

  it('pays cost-plus contracts at unitCost*(1+margin) and auto-breaches projects over 180 days overdue', () => {
    const S = newGame({ difficulty: 'easy', seed: 105, histRivals: false, name: 'CostCo', founder: 'F' });
    S.company.cash = 100_000_000;
    const cs = initContracts(S);
    const td = {
      id: 950, clientId: 'aerospace', clientName: 'AeroSpace Gov', kind: 'cost_plus' as const,
      titleRu: 'Космос', titleEn: 'Space CostPlus', descRu: 'd', descEn: 'd',
      yearOpen: 1971, openDay: 0, expiresDay: 500, devDays: 10, durationDays: 500, unitsTotal: 100_000,
      req: { minPerf: 0.05, maxPower: 10, maxTemp: 85, maxPrice: 500 }, costPlusMargin: 0.35, maxNreShare: 0.4, status: 'open' as const,
    };
    cs.tenders.push(td);
    const r = dispatch(S, {
      t: 'bidContract',
      bid: { tenderId: 950, targetType: 'new', spec: defaultSpec(S), unitPrice: 500, nreShare: 0.3, strictSla: false },
    });
    expect(r.ok && r.won).toBe(true);
    const ac = cs.active[0];
    // Cost-plus locks unitPrice near evalDesign unitCost * 1.35
    expect(ac.unitPrice).toBeLessThan(100);
    // devDays was only 10 while project needs ~250d -> exceeding devDeadlineDay + 180 auto-breaches!
    step(S, 210);
    expect(cs.active.length).toBe(0);
    expect(cs.history[0].status).toBe('breached');
    expect(cs.clients.aerospace.rep).toBeLessThan(50);
  });

  it('prevents NRE advance farming via abandonment, project cancellation, and missed deadlines', () => {
    const S = newGame({ difficulty: 'easy', seed: 104, histRivals: false, name: 'BreachCo', founder: 'F' });
    S.company.cash = 100_000_000;
    const cs = initContracts(S);
    const td = {
      id: 901, clientId: 'oem_pc', clientName: 'Global OEM', kind: 'semi_custom' as const,
      titleRu: 'Тест', titleEn: 'Test Custom', descRu: 'd', descEn: 'd',
      yearOpen: 1971, openDay: 0, expiresDay: 500, devDays: 120, durationDays: 730, unitsTotal: 1_000_000,
      req: { minPerf: 0.05, maxPower: 10, maxTemp: 85, maxPrice: 100 }, maxNreShare: 0.6, status: 'open' as const,
    };
    cs.tenders.push(td);
    const spec = defaultSpec(S);
    const cash0 = S.company.cash;
    const r = dispatch(S, {
      t: 'bidContract',
      bid: { tenderId: td.id, targetType: 'new', spec, unitPrice: 85, nreShare: 0.6, strictSla: true },
    });
    expect(r.ok && r.won).toBe(true);
    expect(S.company.cash).toBeGreaterThan(cash0);

    // Abandoning must claw back full NRE advance + breach fee and cut client reputation
    const cid = (r as { contractId: number }).contractId;
    const ab = dispatch(S, { t: 'abandonContract', cid });
    expect(ab.ok).toBe(true);
    expect(S.company.cash).toBeLessThan(cash0); // net loss: cannot farm NRE!
    expect(S.contracts!.clients.oem_pc.rep).toBeLessThan(25);
    expect(S.contracts!.history[0].status).toBe('abandoned');

    // Second test: cancelling bound project also triggers immediate auto-breach
    cs.tenders.push({ ...td, id: 902, status: 'open' });
    S.contracts!.clients.oem_pc.rep = 60;
    const r2 = dispatch(S, {
      t: 'bidContract',
      bid: { tenderId: 902, targetType: 'new', spec: { ...spec, name: 'C2' }, unitPrice: 85, nreShare: 0.5, strictSla: false },
    });
    expect(r2.ok && r2.won).toBe(true);
    const c2 = S.contracts!.active.find((x) => x.id === (r2 as { contractId: number }).contractId)!;
    const cashWithAdv = S.company.cash;
    dispatch(S, { t: 'cancel', pid: c2.projectId! });
    step(S, 1);
    expect(S.contracts!.active.length).toBe(0);
    expect(S.contracts!.history[0].status).toBe('breached');
    expect(S.company.cash).toBeLessThan(cashWithAdv);
  });
});
