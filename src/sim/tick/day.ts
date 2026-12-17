import { executePlans } from '../products/lifecycle';
import { boundToContract } from '../products/actions';
import { FLAVOUR, FLAVOUR_YEARS } from '../../data/world';
import type { GameState } from '../../types/state';
import type { SimEvent } from '../../types/events';
import { dateOf, gameYf } from '../calendar';
import { interestRate } from '../economy/books';
import { score } from '../economy/books';
import { spend } from '../economy/spend';
import { rand } from '../math';
import { marketDay } from '../market/day';
import { productionDay } from '../production/day';
import { rivalsDay } from '../rivals/month';
import { contractsDay } from '../contracts/day';
import { news } from './news';
import { monthEnd, yearEnd } from './month';
import { progressDay } from './progress';
import { worldDay } from './world';

function tick(S: GameState): void {
  const before = dateOf(S.day);
  S.day++;
  executePlans(S);
  const dt = dateOf(S.day);
  const yf = gameYf(S);
  const c = S.company;
  worldDay(S, dt, yf);
  progressDay(S);
  productionDay(S);
  // Contracts take warehouse stock first (including leftover retail stock); leftover can then sell at retail.
  contractsDay(S, yf);
  marketDay(S, yf);
  rivalsDay(S, yf);
  if (c.debt > 0) spend(S, 'interest', c.debt * interestRate(S));
  S.products.forEach((p) => {
    if (p.status === 'sale' && p.noSaleDays > 120 && S.day - p.launch > 180) {
      // T-28 (audit 058 #3): an empty shelf because a contract takes the output is not "no demand": keep the chip
      // on sale and warn once instead of retiring it.
      if (boundToContract(S, p.id)) {
        if (p.noSaleDays === 121) news(S, 'retail_starved', { name: p.name }, 'warn');
      } else {
        p.status = 'disc';
        news(S, 'auto_retire', { name: p.name }, 'warn');
      }
    }
  });
  if (--S.nextFlavour <= 0) {
    S.nextFlavour = 60 + Math.floor(rand(S) * 120);
    const fy = gameYf(S);
    const pool = FLAVOUR.ru.map((_, i) => i).filter((i) => fy >= FLAVOUR_YEARS[i][0] && fy < FLAVOUR_YEARS[i][1]);
    news(S, 'flavour', { i: pool[Math.floor(rand(S) * pool.length)] }, 'flavour');
  }
  if (c.cash > S.stats.peakCash) S.stats.peakCash = c.cash;
  if (dt.m !== before.m) monthEnd(S, before);
  if (dt.y !== before.y) yearEnd(S, dt.y);
  // shown on the Factory tab: value after today's shipments, not before them
  S.inventoryValue = S.products.reduce((a, p) => a + p.stock * p.unitCost, 0);
  if (c.cash < 0) {
    S.negDays++;
    if (S.negDays === 1) {
      news(S, 'cash_negative', {}, 'bad');
      S._events.push({ type: 'toast', k: 'toast_negative', t: 'bad' });
      S._events.push({ type: 'cashAlert', level: 'negative', days: 60 });
    }
    if (S.negDays === 30) {
      S._events.push({ type: 'toast', k: 'toast_negative2', t: 'bad' });
      S._events.push({ type: 'cashAlert', level: 'final', days: 30 });
      if (S.fun) S.fun.red = true;
    }
    if (S.negDays >= 60 && !S.gameOver) {
      S.gameOver = { reason: 'bankrupt', day: S.day, score: score(S) };
      news(S, 'bankrupt', {}, 'bad');
      S._events.push({ type: 'gameOver' });
    }
  } else {
    S.negDays = 0;
    // Runway under one month of last month's burn: warn once per slide (again only after 90 days).
    const m = S.months[S.months.length - 1];
    const burn = m && m.net < 0 ? -m.net : 0;
    if (burn > 0 && c.cash < burn && (S.lowCashDay === undefined || S.day - S.lowCashDay > 90)) {
      S.lowCashDay = S.day;
      S._events.push({ type: 'cashAlert', level: 'low', days: Math.max(1, Math.round((c.cash / burn) * 30)) });
    }
  }
}

export function step(S: GameState, days?: number): SimEvent[] {
  S._events = S._events || [];
  for (let i = 0; i < (days || 1); i++) {
    if (S.gameOver && !S.endless) break;
    tick(S);
  }
  const ev = S._events;
  S._events = [];
  return ev;
}
