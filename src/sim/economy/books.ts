import { DIRECT_OVERHEAD_EXEMPT } from '../production/auto';
import { fxAdd, fxMul } from '../founder';
import { DIFFICULTY } from '../../data/difficulty';
import { OVERHEAD_BASE, OVERHEAD_SHARE } from '../../data/economy';
import { NODES } from '../../data/nodes';
import type { GameState } from '../../types/state';
import { lineCost } from './fab';
import { yearFrac } from '../calendar';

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
  const base = diff(S).rate + fxAdd(S, 'rate');
  if (!S.setup?.dynamicMarket) return base;
  const exposed = Math.max(0, S.company.debt - Math.max(0, S.company.cash));
  const risk = Math.min(1, exposed / Math.max(1e6, revenue12(S)));
  return base + risk * ({easy:0.01, normal:0.035, hard:0.06}[S.difficulty] / 365);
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

// The launch budget and one year of turnover count at face value. A large
// idle treasury has diminishing weight against an active, profitable business.
export function marketValue(netAssets: number, sales: number, profit: number, brand: number) {
  const reserve = Math.max(50e6, sales);
  const assets = netAssets - .75 * Math.max(0, netAssets - reserve);
  const business = Math.max(0, sales * 1.6 + profit * 10);
  return Math.max(0, assets + business + brand * 170000);
}

function companyValue(S: GameState, market: boolean): number {
  const c = S.company;
  // T-28 (audit 058 #19): research and chip design turn cash into know-how, not into nothing. A fresh process node is
  // worth up to half of what it cost and fades over ~6 years; a chip in development counts at 60 % of what was spent
  // on it. Before, spending $100M on a node or a design wiped ~$100M off the valuation (and 40 % of it off the loan
  // limit) the same month: $115M → $26M → $0.3M in a year and a half.
  const yf = yearFrac(S.day);
  let ip = 0;
  NODES.forEach((n) => { if (S.researched.node[n.id]) ip += n.cost * (0.08 + 0.42 * Math.exp(-Math.max(0, yf - n.year) / 6)); });
  for (const p of S.projects) ip += Math.max(0, p.spent || 0) * 0.6;
  const fabV = S.fab.lines * lineCost(S) * 0.4;
  let prof = 0;
  const n = S.months.length;
  for (let i = Math.max(0, n - 12); i < n; i++) prof += S.months[i].net;
  if (market) return marketValue(c.cash - c.debt + fabV + ip, revenue12(S), prof, c.brand);
  return Math.max(0, c.cash - c.debt + revenue12(S) * 1.6 + Math.max(0, prof) * 4 + fabV + ip + c.brand * 170000);
}

export function valuation(S: GameState): number {
  return companyValue(S, !!S.setup?.rivalCosts);
}

// Keep lending and fines on their original basis, independent of market rankings.
export function creditValue(S: GameState): number {
  return companyValue(S, false);
}

export function loanLimit(S: GameState): number {
  return (diff(S).loanBase + creditValue(S) * 0.4) * fxMul(S, 'loanLimit');
}

export function score(S: GameState): number {
  const techs = Object.keys(S.researched.node).length + Object.keys(S.researched.trans).length + Object.keys(S.researched.pkg).length + Object.keys(S.researched.arch).length;
  return Math.round(valuation(S) / 1e5 + S.stats.cpusSold / 1000 + S.stats.cpusDeveloped * 50 + techs * 100 + S.company.brand * 20);
}

export function monthlyNet(S: GameState): number {
  const m = S.months[S.months.length - 1];
  return m ? m.net : 0;
}
