import { describe, expect, it } from 'vitest';
import { dispatch, replay } from '../../src/sim/commands';
import { serialize } from '../../src/sim/save/codec';
import { offers } from '../../src/sim/market/offers';
import { eligibleProductsForTender, evaluateBid, pkgMatchesClass, rivalBenchmark, specFitsReq } from '../../src/sim/contracts/eval';
import { defaultSpec } from '../../src/sim/design/defaults';
import { evalDesign } from '../../src/sim/design/eval';
import { newGame } from '../../src/sim/tick/new-game';
import { step } from '../../src/sim/tick/day';
import { ensureClient, initContracts } from '../../src/sim/contracts/init';
import { setContractLines } from '../../src/sim/contracts/actions';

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

  it('allows one catalog CPU to supply multiple non-exclusive OEM contracts and enforces COTS 0% NRE + rival bidding', () => {
    const S = newGame({ difficulty: 'easy', seed: 108, histRivals: true, name: 'OemCo', founder: 'F' });
    S.company.cash = 500_000_000;
    S.fab.lines = 20;
    S.researched.node['3um'] = true;
    S.researched.trans.HMOS = true;
    S.researched.pkg.DIP = true;

    // Design & release a qualifying commercial CPU while IBN PC tender is still open (start in 1979 so it ships in 1981!)
    const preSpec = { ...defaultSpec(S), name: 'OEM-CPU', node: '3um', trans: 'HMOS', pkg: 'DIP', freq: 5, area: 33 };
    fastForwardToYear(S, 1979);
    expect(dispatch(S, { t: 'design', spec: preSpec }).ok).toBe(true);
    dispatch(S, { t: 'invest', pid: S.projects[0].id, v: 2.5 });
    fastForwardToYear(S, 1981);
    while (S.projects.length > 0) step(S, 5);

    const ibn = S.contracts!.tenders.find((t) => t.templateId === 'ibn_pc_1980' && t.status === 'open')!;
    expect(ibn).toBeDefined();
    expect(ibn.maxNreShare).toBe(0);

    // Rival catalog chips compete directly in IBN PC 1980 benchmark!
    const rb = rivalBenchmark(S, ibn);
    expect(rb.rivalBids.length).toBeGreaterThan(0);
    expect(rb.bestChipName).toBeTruthy();

    const prod = S.products.find((p) => p.name === 'OEM-CPU')!;
    expect(prod).toBeDefined();

    const cs = initContracts(S);
    const oem2 = {
      id: 981, clientId: 'industrial', clientName: 'OmniControl', kind: 'fixed' as const,
      titleRu: 'OEM 2', titleEn: 'OEM 2', descRu: 'd', descEn: 'd',
      yearOpen: 1981, openDay: S.day, expiresDay: S.day + 400, devDays: 300, durationDays: 730, unitsTotal: 2_000_000,
      req: { minPerf: 0.25, maxPower: 5, maxTemp: 82, maxPrice: 80, pkgClass: 'compact' as const },
      maxNreShare: 0, status: 'open' as const,
    };
    const excl = { ...oem2, id: 982, kind: 'exclusive' as const, maxNreShare: 0.3 };
    cs.tenders.push(oem2, excl);

    // Bind OEM-CPU to IBN PC -> still eligible for second non-exclusive OEM contract (`oem2`), blocked for `excl`
    const b1 = dispatch(S, { t: 'bidContract', bid: { tenderId: ibn.id, targetType: 'product', targetId: prod.id, unitPrice: 75, nreShare: 0, strictSla: true } });
    expect(b1).toMatchObject({ ok: true, won: true });
    expect(eligibleProductsForTender(S, oem2).some((x) => x.id === prod.id)).toBe(true);
    expect(eligibleProductsForTender(S, excl).some((x) => x.id === prod.id)).toBe(false);

    const b2 = dispatch(S, { t: 'bidContract', bid: { tenderId: oem2.id, targetType: 'product', targetId: prod.id, unitPrice: 72, nreShare: 0, strictSla: false } });
    expect(b2).toMatchObject({ ok: true, won: true });

    // Both active OEM contracts deliver units concurrently from the same catalog CPU
    step(S, 30);
    const a1 = cs.active.find((x) => x.tenderId === ibn.id)!;
    const a2 = cs.active.find((x) => x.tenderId === oem2.id)!;
    expect(a1.unitsDelivered).toBeGreaterThan(0);
    expect(a2.unitsDelivered).toBeGreaterThan(0);

    // Unattended tender past expiration is awarded to best competing rival chip and earns cash/units sold
    const unbid = { ...oem2, id: 983, status: 'open' as const, winnerName: undefined, expiresDay: S.day + 10, openDay: S.day - 100 };
    cs.tenders.push(unbid);
    step(S, 25);
    const settled = cs.tenders.find((t) => t.id === 983)!;
    expect(settled.status).toBe('awarded_rival');
    expect(settled.winnerChip).toBeTruthy();
    const rc = cs.rivalActive!.find((x) => x.chipName === settled.winnerChip)!;
    expect(rc).toBeDefined();
    expect(rc.cashDay).toBeGreaterThan(0);
  });

  it('spawns calibrated Busicom/Sega/PlayStation tenders, realistic 1972 procedural volume, and reserves lines for IDM & Fabless', () => {
    const H = newGame({ difficulty: 'easy', seed: 109, histRivals: true, name: 'HistCon', founder: 'F' });
    step(H, 90); // ~March 1971 -> Busicom 1971 opens
    const busi = H.contracts!.tenders.find((t) => t.templateId === 'busicom_1971')!;
    expect(busi).toBeDefined();
    expect(busi.clientName).toBe('Busicom (Nippon Calc)');
    expect(busi.unitsTotal).toBe(60_000);

    // Reserve fab lines pre-launch and verify launch applies them. T-28 (audit 058 #13): fabless exists only from
    // 1984, so in 1971 this runs on own lines; the fabless quota path is covered by tests/ui/contracts.test.tsx and
    // the «fabless switch with active contracts» scenario.
    H.company.cash = 100_000_000;
    if (H.fab.lines < 6) expect(dispatch(H, { t: 'expand', n: 6 - H.fab.lines }).ok).toBe(true);
    const sp = defaultSpec(H);
    const won = dispatch(H, {
      t: 'bidContract',
      bid: { tenderId: busi.id, targetType: 'new', spec: sp, unitPrice: 180, nreShare: 0.4, strictSla: false },
    });
    expect(won).toMatchObject({ ok: true, won: true });
    const cid = (won as { contractId: number }).contractId;
    expect(dispatch(H, { t: 'contractLines', cid, v: 3 }).ok).toBe(true);
    const ac = H.contracts!.active.find((x) => x.id === cid)!;
    expect(ac.lines).toBe(3);

    // Fast-forward past launch -> the 3 reserved lines produce for the contract chip even with S.fab.lines === 0
    while (ac.productId === undefined) step(H, 5);
    const prod = H.products.find((p) => p.id === ac.productId)!;
    expect(prod).toBeDefined();
    step(H, 1);
    expect(prod.prodLines).toBeGreaterThanOrEqual(3);

    // Post-launch adjustment: reservation is per contract and adds on top of the product's own lines
    setContractLines(H, cid, 4);
    expect(ac.lines).toBe(4);
    step(H, 1);
    expect(prod.prodLines).toBeGreaterThanOrEqual(4);

    // Fast-forward to 1989 for Sega Genesis (1988), then 1995 for Sony PlayStation (1994)
    fastForwardToYear(H, 1989);
    expect(H.contracts!.tenders.some((t) => t.templateId === 'sega_genesis_1988')).toBe(true);
    fastForwardToYear(H, 1995);
    expect(H.contracts!.tenders.some((t) => t.templateId === 'sony_ps1_1994')).toBe(true);

    // 1972 procedural tenders reflect realistic early-1970s scale (< 500k units)
    const P = newGame({ difficulty: 'easy', seed: 109, histRivals: false, name: 'Proc1972', founder: 'F' });
    step(P, 420);
    const procTenders = P.contracts!.tenders;
    expect(procTenders.length).toBeGreaterThanOrEqual(1);
    for (const td of procTenders) expect(td.unitsTotal).toBeLessThan(500_000);
  });
});
