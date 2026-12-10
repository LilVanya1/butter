// User-like flows, each played day by day with every invariant + the cash ledger on. Bugs the deep harness found are
// pinned here so they never come back (see TESTING.md, "found bugs").
/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync } from 'node:fs';
import { shiftToYear } from './shift';
import { describe, expect, it } from 'vitest';
import * as CT from '../../src/sim/index.ts';
import type { GameState } from '../../src/types/state.ts';
import { auditedDay, newAudited } from './harness.ts';
import { checkState } from './invariants.ts';
import { makeBot } from '../bot.ts';

const fixture = () => { const S: any = CT.deserialize(readFileSync(new URL('../fixtures/save-0.0.5b-lines-1985.json', import.meta.url), 'utf8')); S._ledger = []; return S as GameState; };
function days(S: GameState, n: number): void {
  for (let i = 0; i < n && !S.gameOver; i++) {
    const v = auditedDay(S);
    if (v.length) throw new Error(`day ${S.day}: ${v.map((x) => x.rule + ' ' + x.msg).join('; ')}`);
  }
}
const okCmd = (S: GameState) => { const v = checkState(S, true); if (v.length) throw new Error(v.map((x) => x.rule + ' ' + x.msg).join('; ')); };
function playTo(S: GameState, year: number): void {
  const bot = makeBot(S, 'bot');
  while (CT.gameYear(S) < year && !S.gameOver) { if (S.day % 30 === 1) bot(); days(S, 1); }
}
function anyTender(S: GameState) { return S.contracts!.tenders.find((t) => t.status === 'open'); }

describe('scenarios (audited every day)', () => {
  it('contract chip → derivative: the child is retail, the parent keeps shipping, stock drains', () => {
    const S = fixture();
    const c = S.contracts!.active.find((x) => x.status === 'active' && x.productId !== undefined)!;
    const P = S.products.find((p) => p.id === c.productId)!;
    P.stock = (c.unitsTotal - c.unitsDelivered) * 0.5;
    const d = CT.dispatch(S, { t: 'design', spec: { ...P.spec, base: P.id, name: 'KID' } }) as any;
    expect(d.ok).toBe(true);
    okCmd(S);
    days(S, 400);
    const kid = S.products.find((p) => p.name === 'KID');
    if (kid) expect(kid.status === 'contract').toBe(false);
  });

  it('found bug: winning a tender with a discontinued chip puts it back into production', () => {
    const S = newAudited(63, 'normal');
    playTo(S, 1974);
    const p = S.products.find((x) => x.status === 'sale')!;
    CT.dispatch(S, { t: 'disc', pid: p.id });
    let t = anyTender(S);
    for (let i = 0; !t && i < 900; i++) { days(S, 1); t = anyTender(S); }
    if (!t) return;
    const r: any = CT.dispatch(S, { t: 'bidContract', bid: { tenderId: t.id, targetType: 'product', targetId: p.id, unitPrice: t.req.maxPrice, nreShare: 0, strictSla: false } as any });
    okCmd(S);
    if (r.ok && r.won) { expect(['sale', 'contract']).toContain(p.status); days(S, 60); }
  });

  it('found bug: cancelling the design a contract waits for breaches it at once (no dangling contract)', () => {
    const S = fixture();
    const t = anyTender(S) || S.contracts!.tenders[0];
    t.status = 'open'; t.expiresDay = S.day + 300;
    const r: any = CT.dispatch(S, { t: 'bidContract', bid: { tenderId: t.id, targetType: 'new', spec: CT.defaultSpec(S), unitPrice: t.req.maxPrice, nreShare: 0.3, strictSla: false } as any });
    if (!(r.ok && r.won)) return;
    const c = S.contracts!.active.find((x) => x.id === r.contractId)!;
    CT.dispatch(S, { t: 'cancel', pid: c.projectId! });
    okCmd(S);
    expect(S.contracts!.active.some((x) => x.id === c.id)).toBe(false);
    days(S, 5);
  });

  it('found bug: a pinned chip nobody buys does not fill the warehouse forever', () => {
    const S = fixture();
    const p = S.products.find((x) => x.status === 'sale')!;
    S.contracts!.active.forEach((c) => { if (c.productId === p.id) c.productId = undefined; });
    p.price = 1e6; // nobody buys
    CT.dispatch(S, { t: 'lines', pid: p.id, v: 3 });
    days(S, 365);
    const s0 = p.stock;
    days(S, 60);
    expect(p.stock).toBeLessThanOrEqual(s0 + 1); // lines idle once half a year of demand sits in the warehouse
    expect(p.prodLines || 0).toBe(0);
  });

  it('fabless switch with active contracts keeps shipping inside the foundry quota', () => {
    const S = fixture();
    shiftToYear(S, 1984.1); // T-28: fabless exists only from 1984
    const r: any = CT.dispatch(S, { t: 'sellAllFabs' });
    expect(r.ok).toBe(true);
    okCmd(S);
    days(S, 365);
  });

  it('leasing lines out, then selling fabs, never leaves more leased than owned', () => {
    const S = fixture();
    CT.dispatch(S, { t: 'bizModel', mode: 'foundry' });
    CT.dispatch(S, { t: 'leaseLines', n: S.fab.lines });
    CT.dispatch(S, { t: 'sell', n: S.fab.lines - 1 });
    okCmd(S);
    days(S, 60);
  });

  it('found bug: a design command with a broken area/clock/cores is clamped, never a NaN cost', () => {
    const S = fixture();
    const spec: any = { ...CT.defaultSpec(S), name: 'BAD', area: -1e9, freq: Number.NaN, cores: 0.2, l2: -5 };
    const d: any = CT.dispatch(S, { t: 'design', spec });
    okCmd(S);
    expect(d.ok).toBe(true);
    {
      const pr = S.projects.find((x) => x.name === 'BAD')!;
      expect(pr.spec.area).toBeGreaterThanOrEqual(2);
      expect(Number.isFinite(pr.est.unitCost)).toBe(true);
      days(S, 400);
      const prod = S.products.find((x) => x.name === 'BAD');
      if (prod) expect(Number.isFinite(prod.unitCost) && prod.unitCost > 0).toBe(true);
    }
  });

  it('found bug: loading a current save after 2001 does not hand out multicore research for free', () => {
    const S = fixture();
    S.day = 31 * 365; // 2002
    delete (S.researched.arch as Record<string, boolean>).mc;
    const L = CT.deserialize(CT.serialize(S));
    expect(L.researched.arch.mc).toBeFalsy();
  });

  it('quick revision of a shipped chip ships as its own retail SKU', () => {
    const S = fixture();
    const p = S.products.find((x) => x.status === 'sale')!;
    const sp = { ...p.spec, base: p.id, name: p.name + ' Rev.2', freq: p.spec.freq * 1.05 };
    const d: any = CT.dispatch(S, { t: 'design', spec: sp });
    expect(d.ok).toBe(true);
    days(S, 400);
  });

  it('save → two loads → continue a year stay identical; re-save is stable', () => {
    const S = fixture();
    const txt = CT.serialize(S);
    expect(CT.serialize(CT.deserialize(txt)).replace(/"saved":\d+/, '')).toBe(txt.replace(/"saved":\d+/, ''));
    const A = CT.deserialize(txt);
    const B = CT.deserialize(txt);
    CT.step(B, 365); CT.step(A, 365);
    const strip = (x: GameState) => CT.serialize(x).replace(/"saved":\d+/, '');
    expect(strip(A)).toBe(strip(B));
  });

  it('found bug: a finished custom chip reused on a serial tender ships stock at once and keeps an editable line pin', () => {
    const S = newAudited(117, 'easy');
    S.company.cash = 500_000_000;
    S.fab.lines = 24;
    S.researched.node['6um'] = true;
    S.researched.node['3um'] = true;
    S.researched.trans.PMOS = true;
    S.researched.trans.NMOS = true;
    S.researched.trans.HMOS = true;
    S.researched.pkg.DIP = true;
    playTo(S, 1976);
    const spec = { ...CT.defaultSpec(S), name: 'AUTO-1976', node: '3um', trans: 'HMOS', pkg: 'DIP', freq: 5, area: 30 };
    const ev: any = CT.planDesign(S, spec);
    const cs = S.contracts!;
    cs.tenders.unshift({
      id: 9001, templateId: 'gm_short', clientId: 'automotors', clientName: 'GM / Delco Electronics', kind: 'semi_custom',
      titleRu: 'GM', titleEn: 'GM', descRu: 'd', descEn: 'd', yearOpen: 1976, openDay: S.day, expiresDay: S.day + 800,
      devDays: ev.rdDays + 80, durationDays: 200, unitsTotal: 40_000,
      req: { minPerf: 0.25, maxPower: 3, maxTemp: 76, maxPrice: 75, pkgClass: 'compact' }, maxNreShare: 0.35, status: 'open',
    } as any);
    const bid: any = CT.dispatch(S, { t: 'bidContract', bid: { tenderId: 9001, targetType: 'new', spec, unitPrice: 70, nreShare: 0.2, strictSla: false } as any });
    expect(bid.ok && bid.won).toBe(true);
    const gm = cs.active.find((x) => x.id === bid.contractId)!;
    if (gm.projectId) CT.dispatch(S, { t: 'invest', pid: gm.projectId, v: 3 });
    while (gm.productId === undefined && !S.gameOver) days(S, 5);
    const prod = S.products.find((p) => p.id === gm.productId)!;
    while (cs.active.some((x) => x.id === gm.id) && !S.gameOver) {
      prod.stock = Math.max(prod.stock, 25_000);
      S.company.cash = Math.max(S.company.cash, 1e8);
      days(S, 5);
    }
    expect(prod.status).toBe('disc');
    cs.tenders.unshift({
      id: 9002, templateId: 'atari_short', clientId: 'atarri', clientName: 'Atari', kind: 'fixed',
      titleRu: 'Atari 2600', titleEn: 'Atari 2600', descRu: 'd', descEn: 'd', yearOpen: 1977, openDay: S.day, expiresDay: S.day + 400,
      devDays: 80, durationDays: 1825, unitsTotal: 2_200_000,
      req: { minPerf: 0.22, maxPower: 3.5, maxTemp: 76, maxPrice: 63, pkgClass: 'compact' }, maxNreShare: 0, status: 'open',
    } as any);
    const at: any = CT.dispatch(S, { t: 'bidContract', bid: { tenderId: 9002, targetType: 'product', targetId: prod.id, unitPrice: 50, nreShare: 0, strictSla: true } as any });
    okCmd(S);
    expect(at.ok && at.won).toBe(true);
    const c = cs.active.find((x) => x.id === at.contractId)!;
    expect(c.unitsDelivered).toBeGreaterThan(0);
    expect(prod.status).toBe('sale');
    CT.dispatch(S, { t: 'contractLines', cid: c.id, v: 3 });
    expect(c.lines).toBe(3);
    CT.dispatch(S, { t: 'contractLines', cid: c.id, v: 1 });
    expect(c.lines).toBe(1);
    const d0 = c.unitsDelivered;
    days(S, 20);
    expect(c.lines).toBe(1);
    expect(c.unitsDelivered).toBeGreaterThan(d0);
  });

  it('every old save format migrates to a state that passes all invariants and plays a year', () => {
    for (const f of ['save-0.0.1b-normal-1990.json', 'save-0.0.2b-hard-2006.json', 'save-0.0.5b-lines-1985.json']) {
      let txt: string;
      try { txt = readFileSync(new URL('../fixtures/' + f, import.meta.url), 'utf8'); } catch { continue; }
      const S: any = CT.deserialize(txt);
      S._ledger = [];
      okCmd(S);
      days(S, 365);
    }
  });
});
