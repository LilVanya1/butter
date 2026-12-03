import { DIRECT_OVERHEAD_EXEMPT } from '../production/auto';
import { fxAdd, fxMul } from '../founder';
import { DIFFICULTY } from '../../data/difficulty';
import { OVERHEAD_BASE, OVERHEAD_SHARE } from '../../data/economy';
import { NODES } from '../../data/nodes';
import type { GameState } from '../../types/state';
import { lineCost } from './fab';

export function diff(S: GameState) {
  return DIFFICULTY[S.difficulty] || DIFFICULTY.normal;
}

export function labRef(): number {
  return 500000;
}

export function labMult(S: GameState): number {
  return 1 + Math.min(2, Math.sqrt(S.company.rdBudget / labRef()));
}

export function interestRate(S: GameState): number {
  return diff(S).rate + fxAdd(S, 'rate');
}

export function revenue12(S: GameState): number {
  let r = 0;
  const n = S.months.length;
  for (let i = Math.max(0, n - 12); i < n; i++) r += S.months[i].income;
  return r;
}

export function overheadDay(S: GameState): number {
  let direct = 0;
  for (let i = Math.max(0, S.months.length - 12); i < S.months.length; i++) direct += S.months[i].direct || 0;
  return (OVERHEAD_BASE + OVERHEAD_SHARE * (revenue12(S) - DIRECT_OVERHEAD_EXEMPT * direct)) / 365;
}

export function valuation(S: GameState): number {
  const c = S.company;
  let ip = 0;
  NODES.forEach((n) => { if (S.researched.node[n.id]) ip += n.cost * 0.08; });
  const fabV = S.fab.lines * lineCost(S) * 0.4;
  let prof = 0;
  const n = S.months.length;
  for (let i = Math.max(0, n - 12); i < n; i++) prof += S.months[i].net;
  return Math.max(0, c.cash - c.debt + revenue12(S) * 1.6 + Math.max(0, prof) * 4 + fabV + ip + c.brand * 170000);
}

export function loanLimit(S: GameState): number {
  return (diff(S).loanBase + valuation(S) * 0.4) * fxMul(S, 'loanLimit');
}

export function score(S: GameState): number {
  const techs = Object.keys(S.researched.node).length + Object.keys(S.researched.trans).length + Object.keys(S.researched.pkg).length + Object.keys(S.researched.arch).length;
  return Math.round(valuation(S) / 1e5 + S.stats.cpusSold / 1000 + S.stats.cpusDeveloped * 50 + techs * 100 + S.company.brand * 20);
}

export function monthlyNet(S: GameState): number {
  const m = S.months[S.months.length - 1];
  return m ? m.net : 0;
}
