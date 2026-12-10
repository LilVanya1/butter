// T-28 (audit 058 #10): early-era goals. State: S.goals[id] = day met, or -1 if the deadline passed.
import { ERA_GOALS, type EraGoal } from '../data/goals';
import type { GameState } from '../types/state';
import { yearFrac } from './calendar';
import { credit } from './economy/spend';
import { brandGain } from './marketing/brand';
import { news } from './tick/news';

export function goalMet(S: GameState, g: EraGoal): boolean {
  switch (g.id) {
    case 'chip': return S.products.length > 0;
    case 'proc': return !!(S.researched.proc?.ion || S.researched.proc?.proj);
    case 'tender': return (S.contracts?.active.length || 0) + (S.contracts?.history.length || 0) > 0;
    case 'nmos': return !!S.researched.trans?.NMOS;
    case 'profit': {
      const by: Record<number, { n: number; net: number }> = {};
      for (const m of S.months || []) { const r = (by[m.y] ||= { n: 0, net: 0 }); r.n++; r.net += m.net; }
      return Object.values(by).some((r) => r.n >= 12 && r.net > 0);
    }
  }
}

/** 'done' | 'missed' | 'open' for the panel. */
export function goalState(S: GameState, g: EraGoal): 'done' | 'missed' | 'open' {
  const v = S.goals?.[g.id];
  return v === undefined ? 'open' : v < 0 ? 'missed' : 'done';
}

/** Month end: settle goals that were met (pay the reward) or whose deadline passed. */
export function goalsMonthly(S: GameState): void {
  const y = yearFrac(S.day);
  // a save from a later era has nothing to settle (and must not get a burst of «missed» news)
  if (y >= ERA_GOALS[ERA_GOALS.length - 1].by + 1) return;
  const G = (S.goals ||= {});
  for (const g of ERA_GOALS) {
    if (G[g.id] !== undefined) continue;
    if (goalMet(S, g)) {
      G[g.id] = S.day;
      if (g.reward.cash) credit(S, 'goal', g.reward.cash);
      if (g.reward.brand) S.company.brand = brandGain(S.company.brand, g.reward.brand);
      news(S, 'goal_done', { id: g.id, cash: g.reward.cash || 0, brand: g.reward.brand || 0 }, 'good');
    } else if (y >= g.by) {
      G[g.id] = -1;
      news(S, 'goal_missed', { id: g.id });
    }
  }
}
