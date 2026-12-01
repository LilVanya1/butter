// Scripted test player (TypeScript port of the legacy tests/bot.js; same decisions, same RNG use).
// Modes: 'bot' (strong), 'naive', 'default' (one launch), 'passive' (does nothing).
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as CT from '../src/sim/index.ts';
import { NODES } from '../src/data/nodes.ts';
import { ARCH } from '../src/data/arch.ts';
import { MARKETING } from '../src/data/marketing.ts';
import { PACKAGES } from '../src/data/packages.ts';
import { TRANSISTORS } from '../src/data/transistors.ts';
import { L2_MIN_NODE, L3_MIN_NODE } from '../src/data/economy.ts';
import type { GameState } from '../src/types/state.ts';

export type BotMode = 'bot' | 'naive' | 'default' | 'passive';
const LISTS: Record<string, { id: string }[]> = { node: NODES, trans: TRANSISTORS, pkg: PACKAGES, arch: ARCH };
const C = CT as any;

export function makeBot(S: GameState, mode: BotMode): () => void {
  const s = S as any;
  let lastDesign = -9999, flip = 0;

  function bestDesign(kind: 'flag' | 'budget') {
    const yf = CT.gameYf(S), b = C.bestTech(S), w = C.waferSize(S);
    let best: any = null, bestScore = -1;
    const areas = [6, 10, 15, 20, 30, 40, 60, 80, 100, 130, 160, 200, 260, 320, 420, 500, 650, 900, 1200];
    const l1s = [0, 1, 8, 32, 64];
    const l2s = s.researched.node[NODES[L2_MIN_NODE].id] ? [0, 256, 1024] : [0];
    const l3s = s.researched.node[NODES[L3_MIN_NODE].id] ? [0, 8192, 32768] : [0];
    const fr = C.frontier(yf);
    const pkgs = PACKAGES.filter((p) => s.researched.pkg[p.id]).slice(-2);
    for (const pk of pkgs) {
      const cs = [1, 2, 4, 8, 16, 32, 64].filter((c) => c <= (s.researched.arch.mc ? pk.maxCores : 1));
      for (const a of areas) {
        if (a > pk.maxArea) continue;
        if (kind === 'budget' && a > 60) continue;
        for (const fq of [0.6, 0.75, 0.9, 1.0]) for (const c of cs) for (const l1 of l1s) for (const l2 of l2s) for (const l3 of l3s) {
          const spec = { node: b.node.id, trans: b.trans.id, pkg: pk.id, freq: C.maxFreq(b.node, b.trans) * fq, area: a, cores: c, l1, l2, l3, smt: !!s.researched.arch.smt, arch: C.archList(S) };
          const e = C.evalDesign(spec, yf, w);
          if (e.errors.length || e.temp > 85 || e.yield < 0.35) continue;
          const sc = kind === 'budget' ? Math.min(e.perf / (fr * 0.25), 1.5) / e.unitCost : e.perf / Math.pow(e.unitCost, 0.3);
          if (sc > bestScore) { bestScore = sc; best = spec; }
        }
      }
    }
    return best;
  }

  function researchCands(minCash: (cost: number) => number) {
    const out: [string, string, number][] = [];
    for (const cat of ['node', 'trans', 'pkg', 'arch']) for (const it of LISTS[cat]) {
      const inf = C.researchInfo(S, cat, it.id);
      if (inf.can && s.company.cash > minCash(inf.cost)) out.push([cat, it.id, inf.cost]);
    }
    return out.sort((a, b) => a[2] - b[2]);
  }

  return function act() {
    const c = s.company;
    if (mode === 'passive') return;
    if (mode === 'naive') {
      const cn = researchCands((cost) => cost * 2);
      if (cn.length) C.startResearch(S, cn[0][0], cn[0][1]);
      if (s.day - lastDesign > 730) { const r0 = C.startDesign(S, { ...C.defaultSpec(S), name: 'N-' + s.day }); if (r0.ok) lastDesign = s.day; }
      return;
    }
    if (mode === 'default') { if (s.day === 1) C.startDesign(S, { ...C.defaultSpec(S), name: 'NOVA-1' }); return; }
    const cands = researchCands((cost) => cost * 1.2 + 2.5e6);
    if (cands.length) C.startResearch(S, cands[0][0], cands[0][1]);
    // 0.0.1b: process R&D costs billions, so a competent player saves up for the next node instead of over-expanding.
    const nextNode = NODES.find((n) => !s.researched.node[n.id] && C.researchInfo(S, 'node', n.id).reason !== 'year' && CT.gameYear(S) >= n.year);
    const saving = !!nextNode && !s.researching.length && c.cash < nextNode.cost * 1.2 + 2.5e6;
    if (saving && C.loanLimit(S) - c.debt > nextNode!.cost) { // borrow for the next node rather than fall a generation behind
      C.takeLoan(S, nextNode!.cost * 1.2 + 2.5e6 - c.cash);
      const r2 = researchCands((cost) => cost * 1.05);
      const nn = r2.find((x) => x[0] === 'node' && x[1] === nextNode!.id);
      if (nn) C.startResearch(S, 'node', nn[1]);
    }
    if (s.projects.length < 2 && s.day - lastDesign > 450) {
      const kind = flip++ % 2 ? 'budget' : 'flag';
      const sp = bestDesign(kind);
      const rd = sp ? C.evalDesign(sp, CT.gameYf(S), C.waferSize(S)).rdCost : 0;
      const committed = s.projects.reduce((a: number, p: any) => a + Math.max(0, p.est.rdCost - p.spent), 0);
      if (sp && c.cash < (rd + committed) * 0.3 + (saving ? nextNode!.cost * 0.5 : 0)) { /* 0.0.1b: can't fund a design yet */ }
      else if (sp) { sp.name = 'NOVA-' + (s.stats.cpusDeveloped + 1); const r = C.startDesign(S, sp); if (r.ok) lastDesign = s.day; }
    }
    const util = (s.fab.used || 0) / s.fab.lines;
    if (util > 0.9 && c.cash > C.lineCost(S) * 3 + 8e6 + (saving ? nextNode!.cost * 1.2 : 0)) C.expandFab(S, Math.max(1, Math.round(s.fab.lines * 0.25)));
    else if (util < 0.45 && s.fab.lines > 6 && s.day > 2000) C.sellFab(S, Math.floor(s.fab.lines * 0.15));
    if (s.day % 90 < 30) s.products.forEach((p: any) => { if (p.status === 'sale') C.setPrice(S, p.id, C.bestPrice(S, p, p.price)); });
    const sale = s.products.filter((p: any) => p.status === 'sale');
    if (sale.length > 4) C.discontinue(S, sale[0].id);
    if (!s.campaign && c.cash > 40e6) {
      const ms = MARKETING.filter((m: any) => CT.gameYear(S) >= m.year && C.campaignCost(S, m) < c.cash * 0.05);
      if (ms.length) C.startCampaign(S, ms[ms.length - 1].id);
    }
    // 0.0.1b: a design burns tens of millions a month; slow projects down (cheaper per day) and borrow enough when cash runs thin.
    const burn = s.projects.reduce((a: number, p: any) => a + p.baseDaily * p.invest * 30, 0);
    s.projects.forEach((p: any) => C.setInvest(S, p.id, c.cash < burn * 2 ? 0.5 : 1));
    if (c.cash < Math.max(1.6e6, burn)) C.takeLoan(S, Math.min(C.loanLimit(S) - c.debt, Math.max(8e6, burn * 2)));
    if (c.debt > 0 && c.cash > c.debt * 3) C.repayLoan(S, c.debt);
  };
}
