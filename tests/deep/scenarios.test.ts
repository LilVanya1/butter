// User-like flows, each played day by day with every invariant + the cash ledger on. Bugs the deep harness found are
// pinned here so they never come back (see TESTING.md, "found bugs").
/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync } from 'node:fs';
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
