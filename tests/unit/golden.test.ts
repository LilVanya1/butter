// Golden traces of the contract / production / allocation core (kills mutants Stryker found surviving).
// Each scenario plays from a fixture save and records a compact monthly digest; the snapshot is the expected game.
// If a deliberate gameplay change moves it: run `npx vitest run tests/unit/golden.test.ts -u` AND explain why in the commit.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as CT from '../../src/sim/index.ts';
import type { GameState } from '../../src/types/state.ts';
import { makeBot } from '../bot.ts';
import { shiftToYear } from '../deep/shift.ts';

// 5 significant digits: enough to catch a gameplay shift, coarse enough that a 1-ULP
// difference between Node/OS runtimes (CI vs local) cannot flip the snapshot.
const r5 = (v: number) => (Number.isFinite(v) ? +v.toPrecision(5) : String(v));
const load = (f: string) => CT.deserialize(readFileSync(new URL('../fixtures/' + f, import.meta.url), 'utf8')) as GameState;
const round = (x: unknown) => JSON.parse(JSON.stringify(x, (_k, v) => (typeof v === 'number' ? r5(v) : v)));

function digest(S: GameState): unknown {
  const econ = CT.lineEconomics(S);
  // Every number in the digest goes through `round`, including helpers that used to leak raw floats
  // (contractRemaining was 220785.1153292955 locally vs 220785.11532929548 on GitHub Actions).
  return round({
    d: S.day, cash: S.company.cash, used: S.fab.used, budget: CT.lineBudget(S),
    p: S.products.filter((p) => p.status !== 'disc' || p.stock > 0).map((p) => [p.id, p.status, p.lines, p.prodLines || 0, p.stock, p.sold, p.price, CT.badges(S, p).join(','), CT.canSellRetail(S, p), CT.contractRemaining(S, p.id), CT.exclusiveBound(S, p.id), CT.boundToContract(S, p.id), CT.maxLinesFor(S, { kind: 'product', id: p.id } as any)]),
    c: (S.contracts?.active || []).map((c) => { const i = CT.contractLineInfo(S, c) as any; return [c.id, c.status, c.kind, c.productId ?? null, c.unitsDelivered, c.lines ?? 0, CT.contractQuota(c), i.need ?? 0, i.perLine ?? 0]; }),
    e: [Object.values(econ.retail).map((x) => [x.id, x.perMonth, x.why, x.lines]), Object.values(econ.contract).map((x) => [x.id, x.perMonth, x.why, x.lines])],
    h: (S.contracts?.history || []).length,
  });
}
function play(S: GameState, months: number, everyMonth?: (S: GameState, m: number) => void): unknown[] {
  const out: unknown[] = [];
  for (let m = 0; m < months && !S.gameOver; m++) { everyMonth?.(S, m); CT.step(S, 30); out.push(digest(S)); }
  return out;
}
function bids(S: GameState): unknown[] {
  const out: unknown[] = [];
  for (const t of S.contracts!.tenders.filter((x) => x.status === 'open')) {
    out.push(['bench', t.id, round(CT.rivalBenchmark(S, t))]);
    for (const p of CT.eligibleProductsForTender(S, t)) {
      const e = CT.evalDesign(p.spec, CT.gameYear(S), CT.waferSize(S));
      for (const k of [0.6, 0.9, 1.0]) for (const nre of [0, 0.3]) {
        const bid: any = { tenderId: t.id, targetType: 'product', targetId: p.id, unitPrice: t.req.maxPrice * k, nreShare: nre, strictSla: k < 0.8 };
        out.push([t.id, p.id, k, nre, round(CT.evaluateBid(S, t, p.spec, e, bid))]);
      }
      out.push(['fit', t.id, p.id, CT.specFitsReq(p.spec, e, t.req)]);
    }
  }
  return round(out) as unknown[];
}

describe('golden traces: contracts, production, allocation', () => {
  it('1-ULP twins (CI vs local) serialize to the same number', () => {
    expect(round(220785.1153292955)).toBe(round(220785.11532929548));
    expect(round(143595.61025408472)).toBe(round(143595.6102540847));
    expect(round(70900.8442918935)).toBe(round(70900.84429189347));
  });
  it('1979 IDM with contracts: 18 months with the strong bot', () => {
    const S = load('save-0.0.5b-lines-1985.json');
    const bot = makeBot(S, 'bot', 'historical');
    expect(play(S, 18, () => bot())).toMatchSnapshot();
  });
  it('1979: pinned contract lines, a price war and a discontinued chip', () => {
    const S = load('save-0.0.5b-lines-1985.json');
    const pinned = S.contracts!.active.filter((c) => c.status === 'active');
    expect(play(S, 12, (s, m) => {
      if (m === 0) pinned.forEach((c, i) => CT.dispatch(s, { t: 'contractLines', cid: c.id, v: i + 1 } as any));
      if (m === 3) { const p = s.products.find((x) => x.status === 'sale'); if (p) CT.dispatch(s, { t: 'price', pid: p.id, v: p.unitCost * 1.05 }); }
      if (m === 6) { const p = s.products.filter((x) => x.status === 'sale').at(-1); if (p) CT.dispatch(s, { t: 'disc', pid: p.id }); }
      if (m === 8) { const p = s.products.find((x) => x.status === 'disc'); if (p) CT.dispatch(s, { t: 'resume', pid: p.id }); }
    })).toMatchSnapshot();
  });
  it('1979 → fabless spin-off: production inside the foundry quota', () => {
    const S = load('save-0.0.5b-lines-1985.json');
    shiftToYear(S, 1984.1); // T-28 (audit 058 #13): fabless exists only from 1984
    CT.dispatch(S, { t: 'sellAllFabs' } as any);
    expect(play(S, 12)).toMatchSnapshot();
  });
  it('2006 hard: late-era tenders, bids and allocation', () => {
    const S = load('save-0.0.2b-hard-2006.json');
    const bot = makeBot(S, 'bot', 'historical');
    expect(bids(S)).toMatchSnapshot();
    expect(play(S, 12, () => bot())).toMatchSnapshot();
    expect(bids(S)).toMatchSnapshot();
  });
  it('1979 tender scoring grid', () => {
    const S = load('save-0.0.5b-lines-1985.json');
    let out = bids(S);
    for (let i = 0; i < 6 && out.length < 4; i++) { CT.step(S, 60); out = bids(S); }
    expect(out).toMatchSnapshot();
  });
});
