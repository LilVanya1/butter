import { describe, expect, it } from 'vitest';
import { dispatch } from '../../src/sim/commands';
import { canSwapContractChip, eligibleSwapProducts, isFormerCustomChip } from '../../src/sim/contracts/bind';
import { eligibleProductsForTender } from '../../src/sim/contracts/eval';
import { ensureClient, initContracts } from '../../src/sim/contracts/init';
import { defaultSpec } from '../../src/sim/design/defaults';
import { planDesign } from '../../src/sim/projects/actions';
import { contractLineInfo } from '../../src/sim/production/alloc';
import { newGame } from '../../src/sim/tick/new-game';
import { step } from '../../src/sim/tick/day';
import { checkState } from '../deep/invariants';
import type { GameState } from '../../src/types/state';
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

function primed(): GameState {
  const S = newGame({ difficulty: 'easy', seed: 117, histRivals: true, name: 'ReuseCo', founder: 'F' });
  S.company.cash = 500_000_000;
  S.fab.lines = 24;
  S.researched.node['6um'] = true;
  S.researched.node['3um'] = true;
  S.researched.trans.PMOS = true;
  S.researched.trans.NMOS = true;
  S.researched.trans.HMOS = true;
  S.researched.pkg.DIP = true;
  ffYear(S, 1976);
  return S;
}

function finishCustom(S: GameState, name = 'AUTO-1976') {
  const spec = { ...defaultSpec(S), name, node: '3um', trans: 'HMOS', pkg: 'DIP', freq: 5, area: 30 };
  const ev = planDesign(S, spec);
  const gm = inject(S, {
    id: 9001 + S.day, templateId: 'gm_delco_short', clientId: 'automotors', kind: 'semi_custom',
    titleRu: 'GM', titleEn: 'GM',
    req: { minPerf: 0.25, maxPower: 3.0, maxTemp: 76, maxPrice: 75, pkgClass: 'compact' },
    unitsTotal: 40_000, devDays: ev.rdDays + 80, durationDays: 200, maxNreShare: 0.35,
  });
  const bid = dispatch(S, { t: 'bidContract', bid: { tenderId: gm.id, targetType: 'new', spec, unitPrice: 70, nreShare: 0.2, strictSla: false } });
  expect(bid).toMatchObject({ ok: true, won: true });
  const c = S.contracts!.active.find((x) => x.id === (bid as { contractId: number }).contractId)!;
  if (c.projectId) dispatch(S, { t: 'invest', pid: c.projectId, v: 3 });
  dispatch(S, { t: 'contractLines', cid: c.id, v: 8 });
  while (c.productId === undefined && !S.gameOver) step(S, 5);
  const prod = S.products.find((p) => p.id === c.productId)!;
  expect(prod).toBeDefined();
  // not eligible for a serial tender while the exclusive/custom deal is live
  const probe = inject(S, {
    id: 9100 + S.day, clientId: 'atarri', kind: 'fixed', titleRu: 'A', titleEn: 'Atari 2600',
    req: { minPerf: 0.22, maxPower: 3.5, maxTemp: 76, maxPrice: 63, pkgClass: 'compact' },
    unitsTotal: 2_200_000, durationDays: 1825, maxNreShare: 0,
  });
  expect(eligibleProductsForTender(S, probe).some((p) => p.id === prod.id)).toBe(false);
  let n = 0;
  while (S.contracts!.active.some((x) => x.id === c.id) && n++ < 400) {
    prod.stock = Math.max(prod.stock, 25_000);
    S.company.cash = Math.max(S.company.cash, 100_000_000);
    step(S, 5);
  }
  expect(prod.status).toBe('disc');
  expect(prod.retailHold).toBe(true);
  expect(isFormerCustomChip(S, prod)).toBe(true);
  return { prod, probe };
}

describe('reuse of a finished custom chip on a serial OEM tender', () => {
  it('binds like a normal chip: lines edit, warehouse ships at once, deliveries flow', () => {
    const S = primed();
    const { prod, probe } = finishCustom(S);
    probe.status = 'open';
    probe.expiresDay = S.day + 400;
    ensureClient(S, 'atarri').rep = 80;
    expect(eligibleProductsForTender(S, probe).some((p) => p.id === prod.id)).toBe(true);

    const stockBefore = prod.stock;
    expect(stockBefore).toBeGreaterThan(1000);
    const bid = dispatch(S, { t: 'bidContract', bid: { tenderId: probe.id, targetType: 'product', targetId: prod.id, unitPrice: 50, nreShare: 0, strictSla: true } });
    expect(bid).toMatchObject({ ok: true, won: true });
    const c = S.contracts!.active.find((x) => x.id === (bid as { contractId: number }).contractId)!;
    // leftover custom SKU on a serial deal is a normal commercial chip, not locked 'contract'
    expect(prod.status).toBe('sale');
    expect(prod.retailHold).toBeFalsy();
    expect(c.productId).toBe(prod.id);
    // warehouse ships on bind, not only at the next dawn (paused players used to see 0 / 2.20M)
    expect(c.unitsDelivered).toBeGreaterThan(0);
    expect(prod.stock).toBeLessThan(stockBefore);

    expect(dispatch(S, { t: 'contractLines', cid: c.id, v: 3 }).ok).toBe(true);
    expect(c.lines).toBe(3);
    expect(dispatch(S, { t: 'contractLines', cid: c.id, v: 1 }).ok).toBe(true);
    expect(c.lines).toBe(1);
    expect(dispatch(S, { t: 'contractLines', cid: c.id, v: 5 }).ok).toBe(true);
    expect(c.lines).toBe(5);

    // pins without a tick must not claim the quota is covered
    prod.prodLines = 0;
    const info = contractLineInfo(S, c);
    expect(info.supply).toBe(0);
    // T-28 (audit 058 #18): on the signing day this is «lines start tomorrow», not a red «short of lines»
    expect(info.under).toBe(false);
    expect(info.pending).toBe(true);
    S.day += 1;
    expect(contractLineInfo(S, c).under).toBe(true);
    S.day -= 1;

    const d0 = c.unitsDelivered;
    step(S, 15);
    expect(c.lines).toBe(5);
    expect(c.unitsDelivered).toBeGreaterThan(d0);
    expect(contractLineInfo(S, c).supply).toBeGreaterThan(0);
    expect(checkState(S).filter((v) => v.rule === 'contract.pinsRun')).toEqual([]);
  });

  it('can swap the bound chip before deliveries (and after, if the new one is as good or better)', () => {
    const S = primed();
    const { prod, probe } = finishCustom(S, 'AUTO-1976');
    // a second commercial chip
    const spec2 = { ...defaultSpec(S), name: 'NOVA-1', node: '3um', trans: 'HMOS', pkg: 'DIP', freq: 6, area: 32 };
    expect(dispatch(S, { t: 'design', spec: spec2 }).ok).toBe(true);
    const pr = S.projects[S.projects.length - 1];
    dispatch(S, { t: 'invest', pid: pr.id, v: 3 });
    while (S.projects.some((x) => x.id === pr.id) && !S.gameOver) step(S, 5);
    const nova = S.products.find((p) => p.name === 'NOVA-1')!;
    expect(nova).toBeDefined();

    probe.status = 'open';
    probe.expiresDay = S.day + 400;
    ensureClient(S, 'atarri').rep = 80;
    // Bind the fresh commercial chip first (empty warehouse → 0 deliveries) so the first swap is free.
    nova.stock = 0; // empty warehouse so the bid itself does not start deliveries
    const bid = dispatch(S, { t: 'bidContract', bid: { tenderId: probe.id, targetType: 'product', targetId: nova.id, unitPrice: 50, nreShare: 0, strictSla: true } });
    expect(bid).toMatchObject({ ok: true, won: true });
    const c = S.contracts!.active.find((x) => x.id === (bid as { contractId: number }).contractId)!;
    expect(c.unitsDelivered).toBe(0);
    expect(eligibleSwapProducts(S, c).some((p) => p.id === prod.id)).toBe(true);
    expect(canSwapContractChip(S, c, prod.id).ok).toBe(true);
    expect(dispatch(S, { t: 'contractChip', cid: c.id, productId: prod.id }).ok).toBe(true);
    expect(c.productId).toBe(prod.id);
    expect(nova.contractId).toBeUndefined();
    expect(prod.contractId).toBe(c.id);
    // leftover warehouse on AUTO ships on swap; a later swap back to NOVA is allowed only if it is same-or-better
    dispatch(S, { t: 'contractLines', cid: c.id, v: 4 });
    expect(c.lines).toBe(4);
    dispatch(S, { t: 'contractLines', cid: c.id, v: 2 });
    expect(c.lines).toBe(2);
    if (canSwapContractChip(S, c, nova.id).ok) {
      expect(dispatch(S, { t: 'contractChip', cid: c.id, productId: nova.id }).ok).toBe(true);
      expect(c.productId).toBe(nova.id);
      expect(c.lines).toBe(2);
    }
  });
});
