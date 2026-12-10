// T-28: regressions for the live playthrough audit 058 (/workspace/ct-shots/058-audit.md). One block per audit item.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dispatch } from '../../src/sim/commands';
import { canSwapContractChip } from '../../src/sim/contracts/bind';
import { ensureClient, initContracts } from '../../src/sim/contracts/init';
import { defaultSpec } from '../../src/sim/design/defaults';
import { contractLineInfo, perLineGood, tenderCapacity } from '../../src/sim/production/alloc';
import { alertList } from '../../src/ui/tabs/OverviewTab';
import { LEGEND_MONTHS, badges } from '../../src/sim/products/actions';
import { SAT_FROM, eraFrontier } from '../../src/sim/market/satisfaction';
import { valuation } from '../../src/sim/economy/books';
import { newGame } from '../../src/sim/tick/new-game';
import { step } from '../../src/sim/tick/day';
import { TECH_CATS, TECH_LISTS, isDone } from '../../src/sim/research/catalog';
import { techQuote } from '../../src/sim/research/model';
import { researchInfo } from '../../src/sim/research/actions';
import { techMods } from '../../src/sim/design/features';
import { goalsMonthly } from '../../src/sim/goals';
import { yearFrac } from '../../src/sim/calendar';
import { checkState } from '../deep/invariants';
import { evalDesign } from '../../src/sim/design/eval';
import { frontier, segAnchor } from '../../src/sim/design/price';
import { attract } from '../../src/sim/market/demand';
import { SEGMENTS } from '../../src/data/segments';
import { busLabel } from '../../src/data/sockets';
import { HIST_TENDERS } from '../../src/data/contracts';
import { specFitsReq } from '../../src/sim/contracts/eval';
import { gameYf } from '../../src/sim/calendar';
import { rivalCreditLimit, rivalCreditMonthly, rivalDraw, rivalValuation } from '../../src/sim/rivals/cost';
import { PHONE_SOC_VENDORS, offers, phoneSocLaptopFx } from '../../src/sim/market/offers';
import { makeBot } from '../bot';
import type { GameState, Product, Rival } from '../../src/types/state';
import type { Tender } from '../../src/types/contracts';

function ffYear(S: GameState, y: number) {
  while (1971 + Math.floor(S.day / 365) < y && !S.gameOver) {
    if (S.company.cash < 80_000_000) S.company.cash = 200_000_000;
    step(S, 30);
  }
}

function inject(S: GameState, patch: Partial<Tender> & Pick<Tender, 'id' | 'clientId' | 'kind' | 'titleRu' | 'titleEn' | 'req' | 'unitsTotal'>): Tender {
  const cs = initContracts(S);
  const cl = ensureClient(S, patch.clientId);
  const t: Tender = {
    descRu: 'd', descEn: 'd', yearOpen: 1976, openDay: S.day, expiresDay: S.day + 800,
    devDays: 80, durationDays: 1825, maxNreShare: patch.kind === 'fixed' ? 0 : 0.35,
    status: 'open', clientName: cl.name, ...patch,
  };
  cs.tenders.unshift(t);
  return t;
}

function primed(seed = 117): GameState {
  const S = newGame({ difficulty: 'easy', seed, histRivals: true, name: 'AuditCo', founder: 'F' });
  S.company.cash = 500_000_000;
  S.fab.lines = 24;
  for (const n of ['6um', '3um']) S.researched.node[n] = true;
  for (const n of ['PMOS', 'NMOS', 'HMOS']) S.researched.trans[n] = true;
  S.researched.pkg.DIP = true;
  ffYear(S, 1976);
  return S;
}

function release(S: GameState, name: string, freq: number, area = 30, node = '3um', trans = 'HMOS'): Product {
  const spec = { ...defaultSpec(S), name, node, trans, pkg: 'DIP', freq, area };
  expect(dispatch(S, { t: 'design', spec }).ok).toBe(true);
  const pr = S.projects[S.projects.length - 1];
  dispatch(S, { t: 'invest', pid: pr.id, v: 3 });
  while (S.projects.some((x) => x.id === pr.id) && !S.gameOver) step(S, 5);
  const p = S.products.find((x) => x.name === name);
  expect(p).toBeDefined();
  return p!;
}

describe('audit 058 #2: exclusive deal on a retail chip', () => {
  it('a slower chip that meets the spec can replace the flagship; the client re-prices and the flagship returns to retail', () => {
    const S = primed();
    const old = release(S, 'OLD-1', 3);
    const flag = release(S, 'FLAG-1', 7);
    expect(flag.perf).toBeGreaterThan(old.perf * 1.2);
    expect(flag.status).toBe('sale');
    const tn = inject(S, {
      id: 77001, clientId: 'automotors', kind: 'exclusive', titleRu: 'X', titleEn: 'X',
      req: { minPerf: old.perf * 0.9, maxPower: 50, maxTemp: 120, maxPrice: 60, pkgClass: 'any' },
      unitsTotal: 200_000, durationDays: 900,
    });
    ensureClient(S, 'automotors').rep = 90;
    flag.stock = 20_000;
    const bid = dispatch(S, { t: 'bidContract', bid: { tenderId: tn.id, targetType: 'product', targetId: flag.id, unitPrice: 40, nreShare: 0, strictSla: true } });
    expect(bid).toMatchObject({ ok: true, won: true });
    const c = S.contracts!.active.find((x) => x.id === (bid as { contractId: number }).contractId)!;
    step(S, 3);
    expect(c.unitsDelivered).toBeGreaterThan(0);
    expect(flag.status).toBe('contract');
    const sw = canSwapContractChip(S, c, old.id);
    expect(sw.ok).toBe(true);
    expect(sw.factor!).toBeLessThan(1);
    expect(sw.factor!).toBeGreaterThanOrEqual(0.25);
    const p0 = c.unitPrice;
    expect(dispatch(S, { t: 'contractChip', cid: c.id, productId: old.id }).ok).toBe(true);
    expect(c.productId).toBe(old.id);
    expect(c.unitPrice).toBeCloseTo(p0 * sw.factor!, 1);
    expect(flag.status).toBe('sale');
    expect(flag.retailHold).toBeFalsy();
    step(S, 2);
    expect(checkState(S)).toEqual([]);
  });
});

describe('audit 058 #3: a serial OEM deal must not starve retail into auto-retirement', () => {
  it('keeps the 25 % retail floor on the shelf and never retires a chip bound to a contract', () => {
    const S = primed(118);
    const chip = release(S, 'OEM-80', 5);
    step(S, 40);
    const tn = inject(S, {
      id: 77002, clientId: 'compaq', kind: 'fixed', titleRu: 'OEM', titleEn: 'OEM',
      req: { minPerf: chip.perf * 0.5, maxPower: 50, maxTemp: 120, maxPrice: chip.unitCost * 3, pkgClass: 'any' },
      // over the whole fab (a 'warn' bid, B9) so the contract alone would eat every die without the retail floor
      unitsTotal: Math.round(perLineGood(chip) * S.fab.lines * 1.5 * 1500), durationDays: 1500, maxNreShare: 0,
    });
    ensureClient(S, 'compaq').rep = 90;
    const bid = dispatch(S, { t: 'bidContract', bid: { tenderId: tn.id, targetType: 'product', targetId: chip.id, unitPrice: chip.unitCost * 2.5, nreShare: 0, strictSla: false } });
    expect(bid).toMatchObject({ ok: true, won: true });
    const c = S.contracts!.active.find((x) => x.id === (bid as { contractId: number }).contractId)!;
    const retailSold = () => chip.sold - c.unitsDelivered;
    step(S, 200);
    const r0 = retailSold();
    step(S, 60);
    expect(chip.status).toBe('sale');
    expect(retailSold() - r0).toBeGreaterThan(0);
    expect(c.unitsDelivered).toBeGreaterThan(0);
    expect(checkState(S)).toEqual([]);
  });
});

describe('audit 058 #4: bankruptcy must not arrive unannounced at 150x', () => {
  it('emits low-runway, negative and 30-days-left cash alerts exactly once each', () => {
    const S = newGame({ difficulty: 'normal', seed: 5, histRivals: true, name: 'Burn', founder: 'F' });
    step(S, 40); // one month closed → S.months has a record
    S.months[S.months.length - 1].net = -3_000_000;
    S.company.cash = 2_000_000;
    const ev = step(S, 1);
    expect(ev.filter((e) => e.type === 'cashAlert')).toEqual([{ type: 'cashAlert', level: 'low', days: 20 }]);
    expect(step(S, 5).some((e) => e.type === 'cashAlert')).toBe(false);
    S.company.cash = -1;
    const all: string[] = [];
    for (let i = 0; i < 35; i++) {
      S.company.cash = Math.min(S.company.cash, -1);
      for (const e of step(S, 1)) if (e.type === 'cashAlert') all.push(e.level + ':' + e.days);
    }
    expect(all).toEqual(['negative:60', 'final:30']);
  });
});

describe('audit 058 #5: the auto allocator must not starve a contract in the late game', () => {
  const load2016 = async () => {
    const { readFileSync } = await import('node:fs');
    const { deserialize } = await import('../../src/sim/save/codec');
    return deserialize(readFileSync(new URL('../fixtures/save-0.0.5b-audit058-2016.json', import.meta.url), 'utf8'));
  };

  it('a contract even slightly behind schedule gets lines ahead of high-margin retail', async () => {
    const S = await load2016();
    const c = S.contracts!.active[0];
    const { contractAheadDays } = await import('../../src/sim/production/alloc');
    const quota = c.unitsTotal / c.durationDays;
    c.unitsDelivered -= (contractAheadDays(S, c) + 10) * quota; // 10 days behind a straight line
    const d0 = c.unitsDelivered;
    step(S, 3);
    const p = S.products.find((x) => x.id === c.productId)!;
    expect(p.prodLines!).toBeGreaterThan(0);
    expect(c.unitsDelivered - d0).toBeGreaterThan(quota * 2.5);
    expect(checkState(S).filter((v) => v.rule === 'contract.starved')).toEqual([]);
  });

  it('a contract far ahead of schedule may coast, and the card says so instead of "not enough lines"', async () => {
    const S = await load2016();
    const c = S.contracts!.active[0];
    const { contractAheadDays, contractLineInfo } = await import('../../src/sim/production/alloc');
    expect(contractAheadDays(S, c)).toBeGreaterThan(30);
    step(S, 2);
    expect(contractLineInfo(S, c).under).toBe(false);
  });
});

describe('audit 058 #6: the starting design draft is tuned to the era', () => {
  it('beats the old fixed default by a wide margin in the late game and stays affordable', async () => {
    const { readFileSync } = await import('node:fs');
    const { deserialize } = await import('../../src/sim/save/codec');
    const { smartDraft, relAtRelease, designBudget } = await import('../../src/sim/design/smart');
    const { planDesign } = await import('../../src/sim/projects/actions');
    const S = deserialize(readFileSync(new URL('../fixtures/save-0.0.5b-audit058-2016.json', import.meta.url), 'utf8'));
    const old = relAtRelease(S, planDesign(S, defaultSpec(S)));
    const sm = smartDraft(S);
    expect(old).toBeLessThan(0.05);
    expect(sm.rel).toBeGreaterThan(0.3);
    expect(sm.eval.errors).toEqual([]);
    expect(sm.eval.rdCost).toBeLessThanOrEqual(designBudget(S));
    expect(sm.spec.area).toBeGreaterThan(12);
  });

  it('in 1971 the draft is at least as good as the old default and costs no more than the cash', () => {
    const S = newGame({ difficulty: 'normal', seed: 3, histRivals: true, name: 'X', founder: 'F' });
    return import('../../src/sim/design/smart').then(async ({ smartDraft, relAtRelease }) => {
      const { planDesign } = await import('../../src/sim/projects/actions');
      const sm = smartDraft(S);
      expect(sm.rel).toBeGreaterThanOrEqual(relAtRelease(S, planDesign(S, defaultSpec(S))) - 1e-9);
      expect(sm.eval.rdCost).toBeLessThan(S.company.cash);
    });
  });

  it('designing for a tender meets its spec and gets a readable name', async () => {
    const { smartDraft, draftName } = await import('../../src/sim/design/smart');
    const { specFitsReq } = await import('../../src/sim/contracts/eval');
    const S = primed();
    const req = { minPerf: 0.2, maxPower: 3, maxTemp: 76, maxPrice: 75, pkgClass: 'compact' as const };
    const sm = smartDraft(S, req);
    expect(specFitsReq(sm.spec, sm.eval, req).ok).toBe(true);
    expect(draftName('Compaq / Dell OEM', 1982)).toBe('COMPAQ-1982');
    expect(draftName('GM / Delco Electronics', 1976.4)).toBe('GM-1976');
    expect(draftName('  ', 1973)).toBe('OEM-1973');
  });
});

describe('audit 058 #7: a tender is won only by beating the best rival', () => {
  it('a rival scoring above 0.99 is not ignored, and bidding at the ceiling loses to it', async () => {
    const { rivalBenchmark, evaluateBid } = await import('../../src/sim/contracts/eval');
    const { evalDesign } = await import('../../src/sim/design/eval');
    const { bidBand } = await import('../../src/sim/contracts/pricing');
    const { gameYf } = await import('../../src/sim/calendar');
    const { waferSize } = await import('../../src/sim/economy/fab');
    const S = primed();
    const chip = release(S, 'BID-1', 5);
    const tn = inject(S, {
      id: 77007, clientId: 'compaq', kind: 'fixed', titleRu: 'T', titleEn: 'T',
      req: { minPerf: chip.perf * 0.3, maxPower: 50, maxTemp: 120, maxPrice: 60, pkgClass: 'any' },
      unitsTotal: 100_000, durationDays: 700, maxNreShare: 0, refPrice: 50,
    });
    tn.req.maxPrice = 53;
    const rb = rivalBenchmark(S, tn);
    expect(rb.rivalBids.length).toBeGreaterThan(0);
    const top = rb.rivalBids[0].score;
    expect(top).toBeGreaterThan(0.99);
    expect(rb.threshold).toBeCloseTo(top + 0.005, 6);
    ensureClient(S, 'compaq').rep = 40;
    const e = evalDesign(chip.spec, gameYf(S), waferSize(S));
    const band = bidBand(S, tn);
    const atCeil = evaluateBid(S, tn, chip.spec, e, { tenderId: tn.id, targetType: 'product', targetId: chip.id, unitPrice: band.ceil, nreShare: 0, strictSla: false });
    // The exact audit case: above the old 0.99 cap but below the rival — it used to win, now it loses.
    expect(atCeil.score).toBeGreaterThan(0.99);
    expect(atCeil.score).toBeLessThan(top);
    expect(atCeil.wins).toBe(false);
    const atFloor = evaluateBid(S, tn, chip.spec, e, { tenderId: tn.id, targetType: 'product', targetId: chip.id, unitPrice: band.floor, nreShare: 0, strictSla: true });
    expect(atFloor.wins).toBe(atFloor.score >= top + 0.005);
  });
});

describe('audit 058 #8: a «draft» bid never clones a running project', () => {
  it('binds the running project with the same design instead of starting a second one', () => {
    const S = primed();
    const spec = { ...defaultSpec(S), name: 'KZ-8', node: '3um', trans: 'HMOS', pkg: 'DIP', freq: 4, area: 28 };
    expect(dispatch(S, { t: 'design', spec: { ...spec } }).ok).toBe(true);
    const proj = S.projects[S.projects.length - 1];
    const n0 = S.projects.length;
    const tn = inject(S, {
      id: 77008, clientId: 'automotors', kind: 'semi_custom', titleRu: 'T', titleEn: 'T',
      req: { minPerf: 0.05, maxPower: 50, maxTemp: 120, maxPrice: 200, pkgClass: 'any' },
      unitsTotal: 50_000, devDays: 2000, durationDays: 700,
    });
    ensureClient(S, 'automotors').rep = 90;
    // the Design tab keeps the launched spec as the next draft, with the name cleared
    const r = dispatch(S, { t: 'bidContract', bid: { tenderId: tn.id, targetType: 'new', spec: { ...spec, name: '' }, unitPrice: 150, nreShare: 0.2, strictSla: true } });
    expect(r).toMatchObject({ ok: true, won: true });
    expect(S.projects.length).toBe(n0);
    const c = S.contracts!.active.find((x) => x.id === (r as { contractId: number }).contractId)!;
    expect(c.projectId).toBe(proj.id);
  });
});

describe('audit 058 #9: no contract far beyond fab capacity', () => {
  const mk = (S: GameState, id: number, units: number) =>
    inject(S, {
      id, clientId: 'automotors', kind: 'semi_custom', titleRu: 'T', titleEn: 'T',
      req: { minPerf: 0.05, maxPower: 50, maxTemp: 120, maxPrice: 200, pkgClass: 'any' },
      unitsTotal: units, devDays: 2000, durationDays: 300,
    });
  it('measures need against the line pool and refuses a contract the company could not staff even with all its cash', () => {
    const S = primed();
    const chip = release(S, 'KZ-9', 4);
    S.company.cash = 0; // reach = the fab itself
    ensureClient(S, 'automotors').rep = 90;
    const perLine = perLineGood(chip);
    const big = mk(S, 77009, Math.round(perLine * S.fab.lines * 2.5 * 300));
    const cap = tenderCapacity(S, big.unitsTotal, big.durationDays, chip);
    expect(cap.level).toBe('block');
    expect(cap.linesNeeded).toBeCloseTo(S.fab.lines * 2.5, 0);
    const r = dispatch(S, { t: 'bidContract', bid: { tenderId: big.id, targetType: 'product', targetId: chip.id, unitPrice: 150, nreShare: 0, strictSla: false } });
    expect(r).toMatchObject({ ok: false, reason: 'capacity' });
    expect(big.status).toBe('open');
    // a fifth over the fab: allowed, flagged as a warning
    const mid = mk(S, 77010, Math.round(perLine * S.fab.lines * 1.2 * 300));
    expect(tenderCapacity(S, mid.unitsTotal, mid.durationDays, chip).level).toBe('warn');
    const small = mk(S, 77011, Math.round(perLine * 2 * 300));
    expect(tenderCapacity(S, small.unitsTotal, small.durationDays, chip).level).toBe('ok');
  });
});

describe('audit 058 #10: the early years have something to do', () => {
  it('offers on-time process research in 1971 that a start-up can afford', () => {
    const S = newGame({ difficulty: 'normal', seed: 1, histRivals: true, name: 'A', founder: 'F' });
    const open = TECH_CATS.flatMap((cat) => TECH_LISTS[cat].filter((it) => !isDone(S, cat, it.id) && researchInfo(S, cat, it.id).can).map((it) => ({ cat, id: it.id, q: techQuote(cat, it.id, 1971) })));
    const cheap = open.filter((x) => x.q.total <= S.company.cash * 0.1 && x.q.ahead === 0);
    expect(cheap.map((x) => x.id)).toContain('ion');
    expect(dispatch(S, { t: 'research', cat: 'proc', id: 'ion' }).ok).toBe(true);
    // the bonus applies on 10 µm and stops at 3 µm, where the node data already include it
    const base = { ...defaultSpec(S), name: 'X', proc: [] as string[] };
    expect(techMods({ ...base, proc: ['ion', 'proj'] }, { nm: 10000 } as never)).toMatchObject({ fmult: 1.15, d0mult: 0.75 });
    expect(techMods({ ...base, proc: ['ion', 'proj'] }, { nm: 3000 } as never)).toMatchObject({ fmult: 1, d0mult: 1 });
  });

  it('pays era goals once at the month end and marks missed ones at the deadline', () => {
    const S = newGame({ difficulty: 'normal', seed: 3, histRivals: true, name: 'A', founder: 'F' });
    S.company.cash = 500_000_000;
    const chip = release(S, 'G-1', 0.5, 12, '10um', 'PMOS');
    expect(chip.status).toBe('sale');
    const brand0 = S.company.brand;
    while (S.goals?.chip === undefined) step(S, 1);
    expect(S.goals!.chip).toBeGreaterThan(0);
    expect(S.news.some((n) => n.k === 'goal_done' && n.p.id === 'chip')).toBe(true);
    expect(S.company.brand).toBeGreaterThan(brand0 - 1);
    // the tender goal lapses at the start of 1974 without a contract
    S.contracts!.tenders = [];
    while (yearFrac(S.day) < 1974.1) { S.company.cash = Math.max(S.company.cash, 100e6); S.contracts!.tenders = []; step(S, 30); }
    expect(S.goals!.tender).toBe(-1);
    const n = S.news.filter((x) => x.k === 'goal_done' && x.p.id === 'chip').length;
    step(S, 60);
    expect(S.news.filter((x) => x.k === 'goal_done' && x.p.id === 'chip').length).toBe(n);
  });

  it('pays the venture round through the ledger', () => {
    const S = newGame({ difficulty: 'normal', seed: 4, histRivals: true, name: 'A', founder: 'F' });
    S._ledger = [];
    S.researched.trans.NMOS = true;
    goalsMonthly(S);
    expect(S._ledger).toContainEqual(['goal', 5e6]);
  });
});

describe('audit 058 #11: auto-hiring and the research queue respect the budget', () => {
  const burning = (cash: number, net: number, expense: number) => {
    const S = newGame({ difficulty: 'normal', seed: 11, histRivals: true, name: 'A', founder: 'F' });
    S.company.cash = 50e6;
    expect(dispatch(S, { t: 'research', cat: 'node', id: '6um' }).ok).toBe(true); // needs ~150 engineers
    S.company.cash = cash;
    const per = 220e3 / 12;
    S.months.push({ direct: 0, y: 1971, m: 0, income: expense + net, expense, net, detail: { income: { sales: expense + net }, expense: { staff: 10 * per } } } as never);
    return S;
  };
  it('freezes hiring when the runway is short instead of hiring the whole team', () => {
    const S = burning(8e6, -1.5e6, 3e6);
    step(S, 1);
    expect(S.rnd!.target).toBeLessThanOrEqual(10);
    expect(S.rnd!.staff).toBeLessThanOrEqual(10);
    // 6–12 months of runway: frozen at the paid team, no new hires
    const F = burning(13.5e6, -1.5e6, 3e6);
    step(F, 1);
    expect(F.rnd!.target).toBeLessThanOrEqual(10);
    // with a healthy runway the team is hired as before
    const H = burning(400e6, -1e6, 3e6);
    step(H, 1);
    expect(H.rnd!.target).toBeGreaterThan(100);
  });
  it('holds a queued topic the company cannot pay for with three months of expenses to spare', () => {
    const S = burning(8e6, -1.5e6, 3e6);
    expect(dispatch(S, { t: 'rqueue', cat: 'proc', id: 'ion' }).ok).toBe(true);
    step(S, 1);
    expect(S.researching.some((j) => j.id === 'ion')).toBe(false);
    expect(S.news.some((n) => n.k === 'research_held')).toBe(true);
    S.company.cash = 30e6;
    step(S, 1);
    expect(S.researching.some((j) => j.id === 'ion')).toBe(true);
  });
});

describe('audit 058 #12: speed follows the transistor budget, flagships buy speed', () => {
  const spec = (area: number) => ({ ...defaultSpec(newGame({ difficulty: 'normal', seed: 1, histRivals: true, name: 'A', founder: 'F' })), node: '6um', trans: 'NMOS', pkg: 'DIP', freq: 2.5, area, l1: 0, l2: 0, l3: 0, cores: 1 });
  it('a 1,500-transistor 5 mm² die is no longer an 8080: about a 4004 at 3× the clock, half an 8080-class die', () => {
    const tiny = evalDesign(spec(5), 1974.5, 100);
    const full = evalDesign(spec(20), 1974.5, 100);
    expect(tiny.transistors).toBeLessThan(1600);
    expect(tiny.perf / 0.092).toBeLessThan(1.5); // was 2.3× the 4004 (0.214 vs 0.092 MIPS) in the audit
    expect(tiny.perf / full.perf).toBeLessThan(0.5);
    expect(tiny.warns).toContain('coreNarrow');
    expect(full.warns).not.toContain('coreNarrow');
    expect(tiny.suggestedPrice).toBeLessThan(full.suggestedPrice);
  });
  it('in 1971–73 a 4004-class core is complete (no penalty)', () => {
    const e = evalDesign({ ...spec(12), node: '10um', trans: 'PMOS', freq: 0.74 }, 1971.5, 100);
    expect(e.warns).not.toContain('coreNarrow');
  });
  it('a chip at a third of the leader’s speed cannot buy the flagship segment with a low price', () => {
    const high = SEGMENTS.find((s) => s.id === 'high')!;
    const yf = 1975.2;
    const top = frontier(yf);
    const base = { power: 1, temp: 30, brand: 50, age: 100 };
    const leader = attract(high, { ...base, perf: top, price: segAnchor(high, yf) }, yf);
    const cheap = attract(high, { ...base, perf: top / 3, price: segAnchor(high, yf) / 7 }, yf);
    expect(cheap).toBeLessThan(leader * 0.2);
    // in the mid segment the same cheap chip is a fine buy
    const mid = SEGMENTS.find((s) => s.id === 'mid')!;
    expect(attract(mid, { ...base, perf: top / 3, price: segAnchor(high, yf) / 7 }, yf)).toBeGreaterThan(attract(mid, { ...base, perf: top, price: segAnchor(high, yf) }, yf));
  });
});

describe('audit 058 #13: no anachronisms', () => {
  it('no Compaq/Dell tender before 1984: terminal makers buy CPUs instead', () => {
    const S = newGame({ difficulty: 'normal', seed: 13, histRivals: true, name: 'A', founder: 'F' });
    const seen = new Set<string>();
    while (gameYf(S) < 1983.9 && !S.gameOver) {
      S.company.cash = Math.max(S.company.cash, 50e6);
      step(S, 30);
      for (const t of S.contracts?.tenders || []) if (!t.templateId) seen.add(t.clientId);
    }
    expect(seen.has('oem_pc')).toBe(false);
    expect(seen.has('oem_term')).toBe(true);
    S.company.cash = 1e9;
    while (gameYf(S) < 1992 && !seen.has('oem_pc') && !S.gameOver) {
      S.company.cash = Math.max(S.company.cash, 50e6);
      step(S, 30);
      for (const t of S.contracts?.tenders || []) if (!t.templateId) seen.add(t.clientId);
    }
    expect(seen.has('oem_pc')).toBe(true);
  });
  it('fabless from 1984, foundry from 1987 (TSMC), the spin-off partner from 2009', () => {
    const S = newGame({ difficulty: 'normal', seed: 13, histRivals: true, name: 'A', founder: 'F' });
    S.fab.lines = 4;
    expect(dispatch(S, { t: 'bizModel', mode: 'foundry' })).toMatchObject({ ok: false, reason: 'eraFoundry' });
    expect(dispatch(S, { t: 'sellAllFabs' })).toMatchObject({ ok: false, reason: 'eraFabless' });
    expect(dispatch(S, { t: 'sell', n: 4 })).toMatchObject({ ok: false, reason: 'eraFabless' });
    expect(dispatch(S, { t: 'foundryPartner', partner: 'tsmc_like' })).toMatchObject({ ok: false, reason: 'eraPartner' });
    S.day = 365 * 17; // 1988
    expect(dispatch(S, { t: 'bizModel', mode: 'foundry' }).ok).toBe(true);
    expect(dispatch(S, { t: 'sellAllFabs' }).ok).toBe(true);
    expect(S.foundry!.foundryPartner).toBe('tsmc_like');
  });
  it('flavour news stays in its era; the first socket is not ISA in 1971', () => {
    const S = newGame({ difficulty: 'easy', seed: 13, histRivals: true, name: 'A', founder: 'F' });
    while (gameYf(S) < 1990 && !S.gameOver) { S.company.cash = Math.max(S.company.cash, 50e6); step(S, 30); }
    const idx = S.news.filter((n) => n.k === 'flavour').map((n) => Number(n.p?.i));
    expect(idx.length).toBeGreaterThan(5);
    for (const i of idx) expect([8, 9, 10]).not.toContain(i);
    expect(busLabel('isa', 1971.2)).toBe('DIP');
    expect(busLabel('isa', 1976)).toBe('S-100 / Multibus');
    expect(busLabel('isa', 1982)).toBe('ISA');
  });
  it('the IBM PC tender takes only an 8086-family CISC', () => {
    const h = HIST_TENDERS.find((x) => x.id === 'ibn_pc_1980')!;
    const S = newGame({ difficulty: 'normal', seed: 13, histRivals: true, name: 'A', founder: 'F' });
    const spec = { ...defaultSpec(S), node: '3um', trans: 'HMOS', pkg: 'DIP', freq: 5, area: 33 };
    const req = { ...h.req, maxPrice: 1e6 };
    const e = evalDesign(spec, 1980.5, 100);
    expect(specFitsReq(spec, e, req).reasons).not.toContain('reqIsa');
    expect(specFitsReq({ ...spec, isa: 'risc' }, e, req).reasons).toContain('reqIsa');
    expect(specFitsReq({ ...spec, isa: 'cisc32' }, e, req).reasons).toContain('reqIsa');
  });
});

describe('audit 058 #14: rivals ride out losses on credit; phone SoCs stay in phones', () => {
  const mk = (over: Partial<Rival>): Rival => ({
    id: 'x', name: 'X', color: '#fff', focus: 'mid', style: 'value', lag: 0, prefix: 'X', cash: 0, brand: 20, products: [],
    capacity: 100, util: 0.5, monthRev: 0, monthUnits: 0, rev12: Array(12).fill(10e6), model: 0, nextLaunch: 0, lastLaunch: 0,
    adBoost: 0, adLeft: 0, dead: false, nodeIdx: 0, ...over,
  });
  it('a loss is drawn on the credit line (revenue-sized, ×2 for a backed company), repaid from surplus, counted in valuation', () => {
    const r = mk({ cash: -20e6 });
    expect(rivalCreditLimit(r)).toBeCloseTo(0.5 * 120e6 + 15e6);
    rivalDraw(r);
    expect(r.cash).toBe(0);
    expect(r.debt).toBe(20e6);
    const v0 = rivalValuation(null, mk({}));
    expect(rivalValuation(null, r)).toBeCloseTo(v0 - 20e6);
    // over the line: an independent goes negative (and can still go bankrupt), a backed one is covered by the parent
    const lone = mk({ cash: -200e6 });
    rivalDraw(lone);
    expect(lone.debt).toBeCloseTo(75e6);
    expect(lone.cash).toBeLessThan(0);
    const backed = mk({ cash: -400e6, backed: true });
    rivalDraw(backed);
    expect(backed.debt).toBeCloseTo(150e6);
    expect(backed.cash).toBe(0);
    // surplus repays half of what is above six months of costs, plus 10 %/yr interest
    const rich = mk({ cash: 100e6, debt: 30e6 });
    rivalCreditMonthly(rich, 1e6);
    expect(rich.debt).toBeLessThan(30e6);
    expect(rich.cash).toBeGreaterThan(6e6);
    // more than half the line used: capacity is cut
    const deep = mk({ cash: 0, debt: 60e6, capacity: 100 });
    rivalCreditMonthly(deep, 1e6);
    expect(deep.capacity).toBeLessThan(100);
  });
  it('1971–1990 with the strong bot: no backed rival ever shows a negative bank balance', () => {
    const S = newGame({ difficulty: 'normal', seed: 11, histRivals: true, name: 'A', founder: 'F' });
    const act = makeBot(S as never, 'bot' as never);
    let neg = 0;
    let debtors = 0;
    while (gameYf(S) < 1990 && !S.gameOver) {
      if (S.day % 30 === 1) act();
      step(S, 1);
      for (const r of S.rivals) if (!r.dead && r.backed && r.cash < 0) neg++;
      if (S.day % 365 === 0) debtors += S.rivals.filter((r) => (r.debt || 0) > 0).length;
    }
    expect(neg).toBe(0);
    expect(debtors).toBeGreaterThan(0);
  });
  it('phone SoCs barely sell in PCs before ARM laptops (2016: < 5 % of notebooks), full ecosystem in phones', () => {
    expect(phoneSocLaptopFx(2016)).toBeLessThan(0.05);
    expect(phoneSocLaptopFx(2021)).toBeGreaterThan(phoneSocLaptopFx(2016));
    const S = newGame({ difficulty: 'normal', seed: 11, histRivals: true, name: 'A', founder: 'F' });
    S.day = 45 * 365;
    step(S, 70);
    const lap = (S.lastShares || {}).laptop || {};
    const phone = PHONE_SOC_VENDORS.reduce((a, id) => a + (lap[id] || 0), 0);
    expect(Object.keys(lap).length).toBeGreaterThan(0);
    expect(phone).toBeLessThan(0.05);
    const o = offers(S).find((x) => x.owner === 'qualcon');
    expect(o?.ecoFx?.mobile).toBe(1.25);
    expect(o?.ecoFx?.laptop).toBeLessThan(0.01);
  });
});

describe('audit 058 #15: console contracts carry real volumes', () => {
  // lifetime units shipped (Sony/Nintendo/Microsoft/Sega IR and Wikipedia «List of best-selling game consoles»);
  // a supply contract covers the first 4–7 years, so it is a share of the lifetime figure (REALISM §15.5)
  const LIFETIME: Record<string, number> = {
    atarri_1977: 30e6, nintendu_1983: 61.9e6, gameboy_1987: 118.7e6, sega_genesis_1988: 30.75e6, n64_1994: 32.9e6,
    sony_ps1_1994: 102.5e6, dreamcast_1997: 9.13e6, sany_ps2_1999: 155e6, gamecube_1999: 21.7e6, xbox_2000: 24e6,
    ps3_cell_2001: 87.4e6, ds_2004: 154e6, xboks_2004: 84e6, wii_2004: 101.6e6, ps4_2011: 117e6, xbox_one_2012: 58e6,
    switch_2015: 150e6, sany_ps5_2019: 80e6,
  };
  it.each(Object.keys(LIFETIME))('%s: between 35 % and 100 % of lifetime sales', (id) => {
    const h = HIST_TENDERS.find((x) => x.id === id)!;
    expect(h).toBeDefined();
    expect(h.unitsTotal).toBeLessThanOrEqual(LIFETIME[id]);
    expect(h.unitsTotal).toBeGreaterThanOrEqual(LIFETIME[id] * 0.35);
  });
});

describe('audit 058 #18: hints do not contradict the state', () => {
  it('«reduce lines» only on a pinned chip, a fresh contract is not «short of lines», a gone chip sells 0/day', () => {
    const S = primed(118);
    const chip = release(S, 'HINT-1', 5);
    step(S, 20);
    // pinned + overflowing stock → warning; back on auto → the warning goes away the next day
    dispatch(S, { t: 'lines', pid: chip.id, v: 2 });
    chip.stock = Math.max(chip.avgSales, 1) * 150; // above 120 days, below the idle cap
    step(S, 1);
    expect(chip.invWarn).toBe(true);
    dispatch(S, { t: 'lines', pid: chip.id, v: 0 });
    step(S, 1);
    expect(chip.invWarn).toBe(false);
    // a contract signed today waits for tomorrow's allocation instead of showing «short of lines»
    chip.stock = 0;
    const tn = inject(S, {
      id: 77018, clientId: 'compaq', kind: 'fixed', titleRu: 'OEM', titleEn: 'OEM',
      req: { minPerf: chip.perf * 0.5, maxPower: 50, maxTemp: 120, maxPrice: chip.unitCost * 3, pkgClass: 'any' },
      unitsTotal: Math.round(perLineGood(chip) * 3 * 900), durationDays: 900, maxNreShare: 0,
    });
    ensureClient(S, 'compaq').rep = 90;
    const bid = dispatch(S, { t: 'bidContract', bid: { tenderId: tn.id, targetType: 'product', targetId: chip.id, unitPrice: chip.unitCost * 2, nreShare: 0, strictSla: false } });
    expect(bid).toMatchObject({ ok: true, won: true });
    const c = S.contracts!.active.find((x) => x.id === (bid as { contractId: number }).contractId)!;
    expect(contractLineInfo(S, c).under).toBe(false);
    expect(contractLineInfo(S, c).pending).toBe(true);
    step(S, 2);
    expect(contractLineInfo(S, c).supply).toBeGreaterThan(0);
    // a discontinued chip with an empty shelf: sales/day decays toward 0
    const other = release(S, 'HINT-2', 4);
    step(S, 30);
    const a0 = Math.max(other.avgSales, 10);
    other.avgSales = a0;
    dispatch(S, { t: 'disc', pid: other.id });
    other.stock = 0;
    step(S, 60);
    expect(other.avgSales).toBeLessThan(a0 * 0.25);
    expect(checkState(S)).toEqual([]);
  });
  it('no «no products on sale» while a chip ships to a contract customer', () => {
    const S = primed(118);
    const chip = release(S, 'ONLY-C', 5);
    const tn = inject(S, {
      id: 77019, clientId: 'automotors', kind: 'exclusive', titleRu: 'X', titleEn: 'X',
      req: { minPerf: chip.perf * 0.5, maxPower: 50, maxTemp: 120, maxPrice: chip.unitCost * 4, pkgClass: 'any' },
      unitsTotal: 100_000, durationDays: 900,
    });
    ensureClient(S, 'automotors').rep = 90;
    expect(dispatch(S, { t: 'bidContract', bid: { tenderId: tn.id, targetType: 'product', targetId: chip.id, unitPrice: chip.unitCost * 3, nreShare: 0, strictSla: false } })).toMatchObject({ won: true });
    step(S, 2);
    expect(S.products.filter((p) => p.status === 'sale')).toHaveLength(0);
    expect(S.projects).toHaveLength(0);
    expect(alertList(S).map((x) => x[1]).join(' ')).not.toMatch(/Нет продуктов в продаже|No products on sale/);
  });
});

describe('audit 058 #19: badges and metrics', () => {
  it('«Legendary» needs two years at ≥ 40 % of a segment with a million sold, not one good month or raw volume', () => {
    const S = primed(119);
    const p = release(S, 'LEG-1', 5);
    p.peakShare = 0.9;
    p.sold = 50_000;
    expect(badges(S, p)).not.toContain('legendary');
    p.domMonths = LEGEND_MONTHS;
    expect(badges(S, p)).not.toContain('legendary');
    p.sold = 1.2e6;
    expect(badges(S, p)).toContain('legendary');
    p.domMonths = 3;
    p.sold = 50e6;
    expect(badges(S, p)).not.toContain('legendary');
    expect(badges(S, p)).toContain('classic');
  });
  it('no satisfaction before the consumer PC (1977); expectations grow smoothly, without a step at the 8080', () => {
    const S = newGame({ difficulty: 'easy', seed: 119, histRivals: true, name: 'A', founder: 'F' });
    S.company.cash = 300e6;
    const p = release(S, 'SAT-1', 0.7, 12, '10um', 'PMOS');
    while (p.monthSold <= 0 && gameYf(S) < 1976) step(S, 10);
    step(S, 60);
    expect(gameYf(S)).toBeLessThan(SAT_FROM);
    expect(p.sat).toBeUndefined();
    for (let y = 1972; y < 2020; y += 1 / 12) expect(eraFrontier(y + 1 / 12) / eraFrontier(y)).toBeLessThan(1.35); // the step frontier jumped up to ×6
    expect(eraFrontier(1974.3)).toBeGreaterThan(eraFrontier(1974.2));
  });
  it('money spent on a chip in development or a fresh node stays in the valuation (no −$100M cliff)', () => {
    const S = primed(119);
    const spec = { ...defaultSpec(S), name: 'VAL-1', node: '3um', trans: 'HMOS', pkg: 'DIP', freq: 5, area: 30 };
    expect(dispatch(S, { t: 'design', spec }).ok).toBe(true);
    const pr = S.projects[S.projects.length - 1];
    const v0 = valuation(S);
    S.company.cash -= 50e6;
    pr.spent += 50e6;
    const drop = v0 - valuation(S);
    expect(drop).toBeGreaterThan(0);
    expect(drop).toBeLessThan(50e6 * 0.5);
  });
});

describe('#20 one money format; no glued badge text; numbers wrap instead of truncating', () => {
  const src = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
  it('ru texts write dollars as $22M / $1B / $3K, never "$2 млн"', () => {
    for (const f of ['src/data/contracts-extra.ts', 'src/data/achievements.ts', 'src/i18n/strings/v003.ts', 'src/i18n/strings/founders.ts']) {
      expect(src(f), f).not.toMatch(/\$[0-9.,]+\s?(млн|млрд|тыс)/);
    }
  });
  it('the former-custom badge is separated from the chip name', () => {
    expect(src('src/ui/tabs/ContractCard.tsx')).toMatch(/\{' '\}\s*<Badge/);
  });
  it('Kpi values wrap (no truncate) so 1280×800 does not cut numbers', () => {
    const kit = src('src/ui/chrome/Kit.tsx');
    expect(kit).toContain('anywhere');
  });
});
