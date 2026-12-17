// Player policies for the deep harness: a random monkey (any command, garbage values included), the existing
// strong bot, and an exploit seeker that hammers the loops a cheater would try.
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as CT from '../../src/sim/index.ts';
import { MARKETING } from '../../src/data/marketing.ts';
import { TECH_CATS, TECH_LISTS } from '../../src/sim/research/actions.ts';
import type { Command } from '../../src/types/commands.ts';
import type { GameState } from '../../src/types/state.ts';
import { makeBot } from '../bot.ts';

const EXCLUDE = (globalThis.process?.env?.CT_EXCLUDE || '').split(',');

export type Policy = 'monkey' | 'chaos' | 'strong' | 'seeker' | 'dealer' | 'passive';

/** Small deterministic PRNG for the policy (separate from the game RNG). */
export function prng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return (a >>> 0) / 4294967296; };
}

const WEIRD = [0, -1, 1, 2, 3, 7, 0.5, 1e9, -1e9, Number.NaN, 1e-9, 100, 10000];

/** Random but type-correct player command built from the current state (what fast-check's arbitraries also draw). */
export function randomCommand(S: GameState, r: () => number): Command {
  const pick = <T,>(a: T[]): T | undefined => (a.length ? a[Math.floor(r() * a.length)] : undefined);
  const num = (scale = 10) => (r() < 0.2 ? (pick(WEIRD) as number) : Math.round(r() * scale));
  const prod = pick(S.products);
  const pid = prod ? prod.id : Math.floor(r() * 50);
  const proj = pick(S.projects);
  const ctr = pick(S.contracts?.active || []);
  const tender = pick((S.contracts?.tenders || []).filter((t) => t.status === 'open'));
  const cat = pick([...TECH_CATS]) as any;
  const tech = pick(TECH_LISTS[cat as keyof typeof TECH_LISTS] as any[]) as any;
  const kinds: (() => Command)[] = [
    () => ({ t: 'research', cat, id: tech?.id || 'x' }),
    () => ({ t: 'rdBudget', v: num(5e6) }),
    () => ({ t: 'rqueue', cat, id: tech?.id || 'x' }),
    () => ({ t: 'rcancel', cat, id: tech?.id || 'x' }),
    () => ({ t: 'staff', v: num(500), auto: r() < 0.5 }),
    () => ({ t: 'license', cat, id: tech?.id || 'x' }),
    () => {
      const sp: any = CT.defaultSpec(S);
      sp.name = 'M' + S.day;
      sp.area = num(200) || 10;
      sp.freq = r() * 5;
      sp.cores = pick([1, 2, 4, 0, -1]) as number;
      if (prod && r() < 0.6) sp.base = prod.id; // derivatives / revisions of anything, contract SKUs included
      return { t: 'design', spec: sp };
    },
    () => ({ t: 'invest', pid: proj?.id ?? pid, v: r() * 4 - 0.5 }),
    () => ({ t: 'cancel', pid: proj?.id ?? pid }),
    () => ({ t: 'price', pid, v: r() < 0.3 ? (pick(WEIRD) as number) : (prod?.price || 50) * (0.3 + r() * 2) }),
    () => ({ t: 'lines', pid, v: num(20) }),
    () => ({ t: 'disc', pid }),
    () => ({ t: 'resume', pid }),
    () => ({ t: 'delete', pid }),
    () => ({ t: 'campaign', id: (pick(MARKETING) as any)?.id || 'x' }),
    () => ({ t: 'expand', n: num(4) }),
    () => ({ t: 'sell', n: num(4) }),
    () => ({ t: 'loan', v: num(5e7) }),
    () => ({ t: 'repay', v: num(5e7) }),
    () => ({ t: 'x86' }),
    () => ({
      t: 'bidContract',
      bid: {
        tenderId: tender?.id ?? 1,
        targetType: pick(['product', 'project', 'new']) as any,
        targetId: pick(['product', 'project']) === 'product' ? pid : proj?.id,
        spec: CT.defaultSpec(S),
        unitPrice: (tender?.req.maxPrice || 50) * (0.7 + r() * 0.6),
        nreShare: r(),
        strictSla: r() < 0.3,
      } as any,
    }),
    () => ({ t: 'abandonContract', cid: ctr?.id ?? 1 }),
    () => ({ t: 'contractLines', cid: ctr?.id ?? 1, v: num(20) }),
    () => ({ t: 'contractChip', cid: ctr?.id ?? 1, productId: pid }),
    () => ({ t: 'sdkBudget', v: num(1e6) }),
    () => ({ t: 'coopMdf', on: r() < 0.5 }),
    () => ({ t: 'newSocket', name: 'S' + S.day }),
    () => ({ t: 'buildChipset', sid: 1 + Math.floor(r() * 3) }),
    () => ({ t: 'patchMicrocode', pid }),
    () => ({ t: 'bizModel', mode: pick(['idm', 'fabless', 'foundry']) as any }),
    () => ({ t: 'sellAllFabs' }),
    () => ({ t: 'foundryPartner', partner: pick(['tsmc_like', 'umc_like', 'glo_like']) as any }),
    () => ({ t: 'orderFoundry', n: num(10) }),
    () => ({ t: 'leaseLines', n: num(10) }),
    () => ({ t: 'publishIp', on: r() < 0.5 }),
    () => ({ t: 'series.create', name: 'Ser' + (Math.floor(r() * 5) + 1), startN: 1, step: 1 }),
    () => ({ t: 'series.rename', id: pick(S.series || [])?.id ?? 1, name: 'S' + S.day, retitleModels: r() < 0.5 }),
    () => ({ t: 'series.archive', id: pick(S.series || [])?.id ?? 1, archived: r() < 0.5 }),
    () => ({ t: 'lineup.create', name: 'Line' + (Math.floor(r() * 3) + 1) }),
    () => ({ t: 'product.rename', id: pid, name: 'Model' + S.day }),
    () => ({ t: 'product.moveSeries', id: pid, seriesId: pick((S.series || []).filter((x) => !x.system))?.id ?? null }),
  ];
  return (pick(kinds) as () => Command)();
}

/** Exploit seeker: every 30 days tries the classic money loops; the harness compares its score with the strong bot. */
function seekerTurn(S: GameState, r: () => number, strong: () => void): void {
  strong(); // play competently, then try to cheat on top
  const D = (c: Command) => CT.dispatch(S, c);
  const p = S.products.find((x) => x.status === 'sale');
  if (p) {
    const keep = p.price;
    D({ t: 'price', pid: p.id, v: 1e9 }); D({ t: 'price', pid: p.id, v: keep }); // price spike
    D({ t: 'lines', pid: p.id, v: 999 }); D({ t: 'lines', pid: p.id, v: 0 }); // lines thrash
    D({ t: 'disc', pid: p.id }); D({ t: 'resume', pid: p.id }); // discontinue/resume loop
  }
  if (r() < 0.3) { D({ t: 'expand', n: 1 }); D({ t: 'sell', n: 1 }); } // buy/sell a line in one day
  if (r() < 0.3) { D({ t: 'loan', v: 1e7 }); D({ t: 'repay', v: 1e7 }); }
  for (const t of (S.contracts?.tenders || []).filter((x) => x.status === 'open').slice(0, 1)) {
    const res: any = D({ t: 'bidContract', bid: { tenderId: t.id, targetType: 'new', spec: CT.defaultSpec(S), unitPrice: t.req.maxPrice * 1.15, nreShare: 1, strictSla: false } as any });
    if (res.ok && res.won && r() < 0.5) D({ t: 'abandonContract', cid: res.contractId }); // grab NRE, walk away
  }
  if (p && r() < 0.2) {
    const sp: any = { ...p.spec, base: p.id, name: p.name + 'D' + S.day };
    D({ t: 'design', spec: sp }); // derivative spam
  }
  D({ t: 'campaign', id: MARKETING[0].id });
}

/** Contract exploit seeker (0.0.5b price model): plays strong, then on every open tender tries the deal-side loops —
 *  absurd prices, a retail price spike right before bidding, max NRE on an almost finished project, NRE grab and walk,
 *  cancelling the funded project, swapping the bound chip for the cheapest one. Must never beat the strong bot. */
function dealerTurn(S: GameState, r: () => number, strong: () => void): void {
  strong();
  const D = (c: Command) => CT.dispatch(S, c);
  for (const t of (S.contracts?.tenders || []).filter((x) => x.status === 'open').slice(0, 2)) {
    const fit = S.products.find((p) => p.status === 'sale' && CT.specFitsReq(p.spec, CT.evalDesign(p.spec, CT.gameYf(S), CT.waferSize(S)), t.req).ok);
    if (fit) {
      const keep = fit.price;
      D({ t: 'price', pid: fit.id, v: keep * 20 }); // list price spike to lift the OEM cap
      const res: any = D({ t: 'bidContract', bid: { tenderId: t.id, targetType: 'product', targetId: fit.id, unitPrice: 1e12, nreShare: 1, strictSla: false } as any });
      D({ t: 'price', pid: fit.id, v: keep });
      if (res.ok && res.won && r() < 0.3) D({ t: 'abandonContract', cid: res.contractId });
      continue;
    }
    const pr = S.projects.slice().sort((a, b) => b.progress / b.days - a.progress / a.days)[0];
    if (pr && r() < 0.5) {
      const res: any = D({ t: 'bidContract', bid: { tenderId: t.id, targetType: 'project', targetId: pr.id, unitPrice: Number.NaN, nreShare: 9, strictSla: false } as any });
      if (res.ok && res.won && r() < 0.5) D({ t: 'cancel', pid: pr.id }); // keep the NRE, drop the design
      continue;
    }
    const res: any = D({ t: 'bidContract', bid: { tenderId: t.id, targetType: 'new', spec: CT.defaultSpec(S), unitPrice: -5, nreShare: 1, strictSla: r() < 0.5 } as any });
    if (res.ok && res.won && r() < 0.4) D({ t: 'abandonContract', cid: res.contractId });
  }
  for (const c of S.contracts?.active || []) {
    const cheap = S.products.filter((p) => p.status === 'sale').sort((a, b) => a.unitCost - b.unitCost)[0];
    if (cheap && r() < 0.2) D({ t: 'contractChip', cid: c.id, productId: cheap.id });
  }
}

export function makePolicy(S: GameState, policy: Policy, seed: number): () => void {
  const r = prng(seed * 7919 + 13);
  if (policy === 'passive') return () => {};
  const strong = makeBot(S, 'bot');
  if (policy === 'strong') return () => { if (S.day % 30 === 1) strong(); };
  if (policy === 'seeker') return () => { if (S.day % 30 === 1) seekerTurn(S, r, strong); };
  if (policy === 'dealer') return () => { if (S.day % 30 === 1) dealerTurn(S, r, strong); };
  return () => {
    // monkey: a competent base every quarter so games last, plus 0–3 random commands most days
    if (S.day % 30 === 1) strong();
    // monkey: ~1 random command every 4 days; chaos: a careful player who misclicks ~once a month
    if (r() > (policy === 'chaos' ? 0.04 : 0.25)) return;
    const c = randomCommand(S, r);
    // keep games alive long enough to reach contracts, derivatives and fabless: no spending sprees when poor
    const costly = ['expand', 'rdBudget', 'staff', 'campaign', 'license', 'sdkBudget', 'newSocket', 'buildChipset', 'orderFoundry', 'design', 'research'];
    if (costly.includes(c.t) && S.company.cash < 3e7) return;
    if (policy === 'chaos' && ['sellAllFabs', 'loan', 'bizModel', 'sell'].includes(c.t)) return;
    if (policy === 'chaos' && c.t === 'price' && !(c.v > 0)) return;
    if (policy === 'chaos' && (c.t === 'research' || c.t === 'rqueue' || c.t === 'license')) {
      // a careful player does not start a technology decades ahead of history (that is a deliberate ×30 cost gamble)
      const it = (TECH_LISTS[c.cat] as any[]).find((x) => x.id === c.id);
      if (!it || it.year > CT.gameYf(S) + 1) return;
    }
    if (policy === 'chaos' && c.t === 'design') { c.spec = { ...CT.defaultSpec(S), name: c.spec.name, base: c.spec.base } as any; }
    if ((c.t === 'rdBudget' || c.t === 'sdkBudget') && !(c.v < 2e6)) return;
    if (c.t === 'staff' && !(c.v === undefined || c.v < 400)) return;
    if (c.t === 'expand' && !(c.n <= 2)) return;
    if (c.t === 'sellAllFabs' && r() < 0.8) return;
    if (EXCLUDE.includes(c.t)) return;
    CT.dispatch(S, c);
  };
}
