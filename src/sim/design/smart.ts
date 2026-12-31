// T-28 (audit 058 #6): the starting draft on the Design tab. The old default (12 mm², no cache, one core) gave 40 % of
// the frontier in the 1970s and ~0 % by 2016 at a cost of hundreds of millions. This searches the same grid the strong
// test bot uses, on the player's researched tech, for the cheapest design that reaches ≥ 90 % of the fastest shipping
// MPU at its release date within a budget the company can carry; failing that, the fastest affordable one.
import { L2_MIN_NODE, L3_MIN_NODE } from '../../data/economy';
import { NODES } from '../../data/nodes';
import { PACKAGES } from '../../data/packages';
import type { DesignEval, DesignSpec } from '../../types/design';
import type { GameState } from '../../types/state';
import type { TenderReq } from '../../types/contracts';
import { gameYf } from '../calendar';
import { loanLimit } from '../economy/books';
import { pkgMatchesClass, specFitsReq } from '../contracts/eval';
import { planDesign } from '../projects/actions';
import { bestTech, defaultSpec } from './defaults';
import { frontier } from './price';
import { maxFreq } from './yield';

export const SMART_TARGET = 0.9;

export interface SmartPick { spec: DesignSpec; eval: DesignEval; rel: number }

/** Share of the frontier a planned design reaches on the day it ships. */
export function relAtRelease(S: GameState, e: DesignEval): number {
  return e.perf / Math.max(1e-9, frontier(gameYf(S) + e.rdDays / 365));
}

/** Money the company can put into one project without going under: most of the cash plus part of the free credit. */
export function designBudget(S: GameState): number {
  return Math.max(0, S.company.cash) * 0.6 + Math.max(0, loanLimit(S) - S.company.debt) * 0.3;
}

export function smartDraft(S: GameState, req?: TenderReq): SmartPick {
  const yf = gameYf(S);
  const b = { ...bestTech(S) };
  // Co-development, as the strong bot and real fabs do: a node still in research can be the target (see planDesign).
  const rn = NODES.filter((n) => S.researching.some((r) => r.cat === 'node' && r.id === n.id)).slice(-1)[0];
  if (rn && rn.idx > b.node.idx) b.node = rn;
  const f = S.researched.feat || {};
  const mc = !!S.researched.arch.mc;
  const l1s = f.cache ? [0, 8, 32, 64] : [0];
  const l2s = f.cachectl && S.researched.node[NODES[L2_MIN_NODE].id] ? [0, 256, 1024] : [0];
  const l3s = S.researched.node[NODES[L3_MIN_NODE].id] ? [0, 8192, 32768] : [0];
  const available = PACKAGES.filter((p) => S.researched.pkg[p.id] && (!req || pkgMatchesClass(p.id, req.pkgClass)));
  const pkgs = available.slice(-2);
  // After MCM and 3D unlock, a small die can still be cheaper in a single-die package.
  if (S.setup?.marketRules === 2 && pkgs.every(p => p.chiplet)) {
    const single = available.filter(p => !p.chiplet).at(-1);
    if (single) pkgs.push(single);
  }
  const fmax = maxFreq(b.node, b.trans);
  const budget = designBudget(S);
  const cooling = yf < 1990 ? 'passive' : yf >= 1998 && !req ? 'tower' : 'box';
  const base = { ...defaultSpec(S), node: b.node.id };
  let best: SmartPick | null = null, bestSc = -1;
  let cheap: SmartPick | null = null;
  // T-30 (B6): besides a new core, try a derivative of the fastest chip on sale — the same core moved to the newest node with
  // a higher clock and more cache (386 -> 386SX, 486 -> 486DX2, P6 -> Pentium II, Core -> Penryn). Real flagships reached the
  // top of the market this way every 12-18 months while a new core took 3-5 years; a derivative takes 0.45x the days and half
  // the cost (DERIV_DAYS / DERIV_COST), so ~90 % of the frontier on the release day is reachable again after 1990.
  const parent = S.products
    .filter((p) => (p.status === 'sale' || p.status === 'contract') && p.spec?.feat && (!req || !req.isa || p.spec.isa === req.isa))
    .sort((a, b) => b.perf - a.perf)[0];
  const bases: (number | undefined)[] = parent ? [undefined, parent.id] : [undefined];
  for (const baseId of bases) for (const pk of pkgs.length ? pkgs : [PACKAGES.find((p) => p.id === base.pkg)!]) {
    const cores = [1, 2, 4, 8, 16, 32].filter((c) => c <= (mc ? pk.maxCores : 1) && (!req?.minCores || c >= req.minCores));
    for (const area of [6, 10, 15, 22, 30, 45, 60, 80, 110, 150, 200, 260, 350, 450, 600]) {
      if (area > pk.maxArea) continue;
      for (const fq of [0.6, 0.8, 0.95]) for (const c of cores) for (const l1 of l1s) for (const l2 of l2s) for (const l3 of l3s) {
        const spec: DesignSpec = {
          ...base, ...(baseId !== undefined ? { base: baseId } : {}), pkg: pk.id, area, cores: c, l1, l2, l3, freq: +(fmax * fq).toPrecision(3), cooling,
          smt: !!S.researched.arch.smt, fpu: !!f.fpu && (yf >= 1989 || !!req?.needFpu), igpu: !!f.igpu && (yf >= 2011 || !!req?.needIgpu),
        };
        const e = planDesign(S, spec);
        if (e.errors.length || e.temp > 85 || e.yield < 0.35) continue;
        if (req && !specFitsReq(spec, e, req).ok) continue;
        const pick = { spec, eval: e, rel: relAtRelease(S, e) };
        if (!cheap || e.rdCost < cheap.eval.rdCost) cheap = pick;
        if (e.rdCost > budget) continue;
        // The strong bot's flagship score (speed per unit cost^0.3), with speed measured against the frontier on the
        // release day and capped a little above the target, so a cheaper chip that still reaches it wins.
        // T-30 (B6): a design that reaches the target always beats one that does not; below the target speed counts
        // twice as much (rel^2), so the draft is the fastest affordable chip rather than the cheapest slow one.
        const cost = Math.pow(e.unitCost, 0.3) * Math.pow(Math.max(1, e.rdCost), 0.1);
        const reach = pick.rel >= SMART_TARGET;
        const sc = (reach ? 1e6 : 0) + (reach ? Math.min(pick.rel, SMART_TARGET + 0.1) : Math.pow(pick.rel, 2)) / cost;
        if (sc > bestSc) { bestSc = sc; best = pick; }
      }
    }
  }
  const out = best || cheap;
  if (!out) {
    const spec = base;
    const e = planDesign(S, spec);
    return { spec, eval: e, rel: relAtRelease(S, e) };
  }
  return out;
}

/** «GM-1976», «COMPAQ-1982»: the first word of the client's name (letters and digits only) and the tender year. */
export function draftName(client: string, year: number): string {
  const w = (client.split(/[\s/]+/).find((x) => /[\p{L}\p{N}]/u.test(x)) || 'OEM').replace(/[^\p{L}\p{N}]/gu, '').toUpperCase().slice(0, 8);
  return `${w || 'OEM'}-${Math.round(year)}`;
}
