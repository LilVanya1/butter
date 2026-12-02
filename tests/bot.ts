// Scripted test player (TypeScript port of the legacy tests/bot.js; same decisions, same RNG use).
// Modes: 'bot' (strong: researches on the historical date), 'rusher' (a year ahead of history), 'follower'
// (two years late, licenses what it can), 'naive', 'default' (one launch), 'passive' (does nothing).
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as CT from '../src/sim/index.ts';
import { NODES } from '../src/data/nodes.ts';
import { MARKETING } from '../src/data/marketing.ts';
import { PACKAGES } from '../src/data/packages.ts';
import { L2_MIN_NODE, L3_MIN_NODE, PROJECT_SLOTS } from '../src/data/economy.ts';
import { TECH_CATS, TECH_LISTS } from '../src/sim/research/actions.ts';
import type { GameState } from '../src/types/state.ts';
import type { Command } from '../src/types/commands.ts';

export type BotMode = 'bot' | 'oracle' | 'rusher' | 'follower' | 'naive' | 'default' | 'passive';
const C = CT as any;

export function makeBot(S: GameState, mode: BotMode): () => void {
  const s = S as any;
  let lastDesign = -9999, lastCore = -9999, flip = 0;
  const D = (cmd: Command) => C.dispatch(S, cmd);

  function bestDesign(kind: 'flag' | 'budget', derivOnly = false) {
    const yf = CT.gameYf(S), b = { ...C.bestTech(S) }, w = C.waferSize(S);
    // 0.0.2b: co-develop on the process that is still in research (it is ready long before a 3-year design ships).
    const rn = NODES.filter((n) => s.researching.some((r: any) => r.cat === 'node' && r.id === n.id)).slice(-1)[0];
    if (rn && rn.idx > b.node.idx) b.node = rn;
    let best: any = null, bestScore = -1;
    const areas = [6, 10, 15, 20, 30, 40, 60, 80, 100, 130, 160, 200, 260, 320, 420, 500, 650, 900, 1200];
    const f = s.researched.feat || {};
    const l1s = f.cache ? [0, 1, 8, 32, 64] : [0];
    const l2s = f.cachectl && s.researched.node[NODES[L2_MIN_NODE].id] ? [0, 256, 1024] : [0];
    const l3s = s.researched.node[NODES[L3_MIN_NODE].id] ? [0, 8192, 32768] : [0];
    const fr = C.frontier(yf);
    const fmax0 = C.maxFreq(b.node, b.trans);
    const pkgs = PACKAGES.filter((p) => s.researched.pkg[p.id]).slice(-2);
    // 0.0.2b: FPU on flagships (and on everything after 1991), integrated graphics on budget chips.
    const fpu = !!f.fpu && (kind === 'flag' || yf >= 1991);
    const igpu = !!f.igpu && kind === 'budget';
    // derivative: reuse the fastest shipped core
    const parent = derivOnly ? s.products.filter((p: any) => p.status !== 'recalled').sort((x: any, y: any) => y.perf - x.perf)[0] : null;
    if (derivOnly && !parent) return null;
    const base = C.stampSpec(S, { node: b.node.id, trans: b.trans.id, pkg: pkgs[0].id, freq: 1, area: 10, cores: 1, l1: 0, l2: 0, l3: 0, smt: !!s.researched.arch.smt, fpu, igpu, base: parent ? parent.id : undefined });
    for (const pk of pkgs) {
      const cs = [1, 2, 4, 8, 16, 32, 64].filter((c) => c <= (s.researched.arch.mc ? pk.maxCores : 1));
      for (const a of areas) {
        if (a > pk.maxArea) continue;
        if (kind === 'budget' && a > 60) continue;
        for (const fq of [0.6, 0.75, 0.9, 1.0]) for (const c of cs) for (const l1 of l1s) for (const l2 of l2s) for (const l3 of l3s) {
          const spec = { ...base, pkg: pk.id, freq: fmax0 * fq, area: a, cores: c, l1, l2, l3 };
          const e = C.evalDesign(spec, yf, w);
          if (e.errors.length || e.temp > 85 || e.yield < 0.35) continue;
          const sc = kind === 'budget' ? Math.min(e.perf / (fr * 0.25), 1.5) / e.unitCost : e.perf / Math.pow(e.unitCost, 0.3);
          if (sc <= bestScore) continue;
          if (derivOnly && !C.isDerivative(S, spec, e.transistors)) continue;
          bestScore = sc; best = spec;
        }
      }
    }
    return best;
  }

  // 0.0.3b: no year lock any more — each strategy decides how far from the historical date it starts.
  // 0.0.3b oracle: the strong bot that knows history — starts every topic 0.3 years before its date.
  // 0.0.4b follower: fast-follower (-0.25y) that selectively licenses key upgrades without drowning in royalties.
  const lead = mode === 'rusher' ? 1 : mode === 'oracle' ? 0.3 : mode === 'follower' ? -0.25 : mode === 'naive' ? 99 : 0;
  function researchCands(minCash: (cost: number) => number) {
    const out: [string, string, number][] = [];
    const yf = CT.yearFrac(S.day);
    for (const cat of TECH_CATS) for (const it of TECH_LISTS[cat]) {
      if (it.id === 'SOI' || it.id === 'risc' || it.id === 'deeppipe') continue; // the bot stays on the Intel-style path
      const l = mode === 'rusher' && cat !== 'node' && cat !== 'arch' ? 0 : lead;
      if (yf < it.year - l) continue;
      const inf = C.researchInfo(S, cat, it.id);
      if (inf.can && s.company.cash > minCash(inf.cost)) out.push([cat, it.id, inf.cost]);
    }
    return out.sort((a, b) => a[2] - b[2]);
  }

  return function act() {
    const c = s.company;
    if (mode === 'passive') return;
    if (mode === 'naive') {
      if (s.rnd?.auto !== false) D({ t: 'staff', v: s.rnd.staff, auto: false }); // never hires
      const cn = researchCands((cost) => cost * 2);
      if (cn.length) D({ t: 'research', cat: cn[0][0], id: cn[0][1] });
      if (s.day - lastDesign > 730) { const r0 = D({ t: 'design', spec: { ...C.defaultSpec(S), name: 'N-' + s.day } }); if (r0.ok) lastDesign = s.day; }
      return;
    }
    // 0.0.3b: scandals — recall when affordable, otherwise keychains; play a leak as viral marketing.
    const inc = s.fun?.inc;
    if (inc) D({ t: 'incident', c: inc.id === 'fdiv' ? (inc.cost < c.cash * 0.25 ? 'recall' : 'keychain') : (inc.cost < c.cash * 0.05 ? 'viral' : 'ignore') });
    if (mode === 'default') { if (s.day === 1) D({ t: 'design', spec: { ...C.defaultSpec(S), name: 'NOVA-1' } }); return; }
    // 0.0.3b: equip the engineers (≈ $3k per engineer-month) — +29% productivity for +16% cost.
    const eq = Math.round((s.rnd?.staff || 0) * 3000 / 1e5) * 1e5;
    if (Math.abs(c.rdBudget - eq) > Math.max(1e5, eq * 0.15)) D({ t: 'rdBudget', v: eq });
    if (mode === 'follower') { // selectively license newer tech/nodes while keeping royalties under 3%
      const bestNodeIdx = C.bestTech(S).node.idx;
      for (const cat of TECH_CATS) for (const it of TECH_LISTS[cat]) {
        const inf = C.researchInfo(S, cat, it.id);
        if (cat === 'node' && (it as any).idx <= bestNodeIdx) continue;
        if (inf.licensable && C.royaltyRate(S) < 0.03 && s.company.cash > inf.licFee * 3 + 8e6 && it.id !== 'SOI' && it.id !== 'risc' && it.id !== 'deeppipe') D({ t: 'license', cat, id: it.id });
      }
    }
    const cands = researchCands((cost) => cost * 1.2 + 2.5e6);
    if (cands.length) D({ t: 'research', cat: cands[0][0], id: cands[0][1] });
    // 0.0.1b: process R&D costs billions, so a competent player saves up for the next node instead of over-expanding.
    const nextNode = NODES.find((n) => !s.researched.node[n.id] && !s.researching.some((r: any) => r.id === n.id) && CT.yearFrac(S.day) >= n.year - lead);
    const saving = !!nextNode && !s.researching.length && c.cash < nextNode.cost * 1.2 + 2.5e6;
    if (saving && C.loanLimit(S) - c.debt > nextNode!.cost) { // borrow for the next node rather than fall a generation behind
      D({ t: 'loan', v: nextNode!.cost * 1.2 + 2.5e6 - c.cash });
      const r2 = researchCands((cost) => cost * 1.05);
      const nn = r2.find((x) => x[0] === 'node' && x[1] === nextNode!.id);
      if (nn) D({ t: 'research', cat: 'node', id: nn[1] });
    }
    // 0.0.2b: a new core takes 3–4 years, so a competent player keeps one core project in flight and fills the
    // gaps with derivatives (shrinks / clock bumps / budget cuts of a shipped core, ~1–1.5 years).
    const cores = s.projects.filter((p: any) => !p.est.derivative).length;
    const yfNow = CT.yearFrac(S.day);
    // 0.0.3b/0.0.4b: flagship cadence by era (start to start): ~3.3 years in the 80s, 2.5 in the 90s,
    // 2.2 from 2000 (tick-tock). Only rusher pushes every 1.5 years; follower matches historical cadence.
    const G = (process.env.BOT_GAP || (mode === 'rusher' ? '540,540,540' : '1200,900,800')).split(',').map(Number);
    const coreGap = yfNow < 1990 ? G[0] : yfNow < 2000 ? G[1] : G[2];
    let plan: [string, boolean] | null = null;
    if (cores < 2 && s.projects.length < PROJECT_SLOTS && s.day - lastCore > coreGap) plan = ['flag', false];
    else if (s.projects.length < Math.min(3, PROJECT_SLOTS) && s.day - lastDesign > 365 && s.products.length) plan = [flip++ % 2 ? 'budget' : 'flag', true];
    const committed0 = s.projects.reduce((a: number, p: any) => a + Math.max(0, p.est.rdCost - p.spent), 0);
    if (plan && c.cash > committed0 * 0.3 && s.day % 90 < 30) {
      const sp = bestDesign(plan[0] as any, plan[1]);
      const rd = sp ? C.planDesign(S, { ...sp }).rdCost : 0;
      const committed = s.projects.reduce((a: number, p: any) => a + Math.max(0, p.est.rdCost - p.spent), 0);
      if (sp && c.cash < (rd + committed) * 0.3 + (saving ? nextNode!.cost * 0.5 : 0)) { /* 0.0.1b: can't fund a design yet */ }
      else if (sp) { sp.name = 'NOVA-' + (s.stats.cpusDeveloped + s.projects.length + 1); const r = D({ t: 'design', spec: sp }); if (r.ok) { lastDesign = s.day; if (!plan[1]) lastCore = s.day; } }
    }
    const util = (s.fab.used || 0) / s.fab.lines;
    const minSellUtil = mode === 'follower' ? 0.2 : 0.45;
    if (util > 0.9 && c.cash > C.lineCost(S) * 3 + 8e6 + (saving ? nextNode!.cost * 1.2 : 0)) D({ t: 'expand', n: Math.max(1, Math.min(Math.round(s.fab.lines * 0.25), Math.floor((c.cash * 0.4) / C.lineCost(S)))) }); // 0.0.3b: never sink more than 40% of cash into one expansion
    else if (util < minSellUtil && s.fab.lines > 6 && s.day > 2000) D({ t: 'sell', n: Math.floor(s.fab.lines * 0.15) });
    if (s.day % 90 < 30) s.products.forEach((p: any) => { if (p.status === 'sale') D({ t: 'price', pid: p.id, v: C.bestPrice(S, p, p.price) }); });
    const sale = s.products.filter((p: any) => p.status === 'sale');
    if (sale.length > 4) D({ t: 'disc', pid: sale[0].id });
    if (!s.campaign && c.cash > 40e6) {
      const ms = MARKETING.filter((m: any) => CT.gameYear(S) >= m.year && C.campaignCost(S, m) < c.cash * 0.05);
      if (ms.length) D({ t: 'campaign', id: ms[ms.length - 1].id });
    }
    // 0.0.1b: a design burns tens of millions a month; slow projects down (cheaper per day) and borrow enough when cash runs thin.
    const burn = s.projects.reduce((a: number, p: any) => a + p.baseDaily * p.invest * 30, 0);
    // 0.0.3b: crunch (×2 money for ≤ +15 % speed, Brooks's law) only pays for the rusher; the others keep the normal pace.
    const hi = mode === 'rusher' ? 2 : +(process.env.BOT_INV || 1);
    s.projects.forEach((p: any) => { const v = c.cash < burn * 2 ? 0.5 : c.cash > burn * 36 ? hi : 1; if (p.invest !== v) D({ t: 'invest', pid: p.id, v }); });
    if (c.cash < Math.max(1.6e6, burn)) D({ t: 'loan', v: Math.min(C.loanLimit(S) - c.debt, Math.max(8e6, burn * 2)) });
    if (c.debt > 0 && c.cash > c.debt * 3) D({ t: 'repay', v: c.debt });
  };
}
