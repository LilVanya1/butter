import type { GameState } from '../../types/state';
import { lineCost } from '../economy/fab';
import { spend, credit } from '../economy/spend';
import { fmtMoney } from '../format';
import { news } from '../tick/news';

import { BIZ_MODEL_FROM, initFoundry, partnerForSale, quoteFoundry } from '../foundry/actions';
import { gameYf } from '../calendar';
import { quoteExpansion } from './estimate';
import { offlineLines } from '../foundry/capacity';

export function expandFab(S: GameState, n: number, revision?: string): { ok: boolean; reason?: string } {
  if (S.setup?.economy !== 2) n = n | 0;
  if (!Number.isSafeInteger(n)) return { ok: false, reason: 'limit' };
  if (n <= 0) return { ok: false };
  const { total: c, revision: latest } = quoteExpansion(S, n);
  if (revision !== undefined && latest !== revision) return { ok: false, reason: 'fabQuote' };
  if (S.company.cash < c) return { ok: false, reason: 'cash' };
  spend(S, 'expansion', c);
  S.fab.lines += n;
  const f = initFoundry(S);
  if (f.bizModel === 'fabless') {
    f.bizModel = 'idm';
    if (S.setup?.economy === 2) {
      f.quotaLines = 0;
      delete f.wsaUntilDay;
    }
  }
  news(S, 'fab_expand', { n, cost: fmtMoney(c) });
  return { ok: true };
}

export function quoteSale(S: GameState, count: number) {
  const n = Number.isSafeInteger(count) ? Math.min(Math.max(0, count), S.fab.lines) : 0;
  const last = n > 0 && n === S.fab.lines;
  const quota = last ? Math.max(S.foundry?.quotaLines ?? 0, 6) : 0;
  return { n, last, proceeds: lineCost(S) * n * 0.35, quota, monthly: last ? quoteFoundry(S, quota).monthly : 0 };
}

export function sellFab(S: GameState, n: number): { ok: boolean; reason?: string } {
  if (S.fab.lines <= 0) return { ok: false, reason: 'noFabs' };
  const sale = quoteSale(S, S.setup?.economy === 2 ? n : n | 0);
  n = sale.n;
  if (n <= 0) return { ok: false };
  if (offlineLines(S) && S.fab.lines - n < offlineLines(S) + (S.foundry?.leasedOutLines ?? 0)) return {ok:false,reason:'toolBusy'};
  // T-28 (audit 058 #13): before the first fabless companies (1984) there is nobody to buy wafers from
  if (n >= S.fab.lines && gameYf(S) < BIZ_MODEL_FROM.fabless) return { ok: false, reason: 'eraFabless' };
  const r = sale.proceeds;
  S.fab.lines -= n;
  if (S.fab.refit && S.fab.refit.n > S.fab.lines) {
    if (S.fab.lines) S.fab.refit.n = S.fab.lines;
    else delete S.fab.refit;
  }
  credit(S, 'fabSale', r);
  S.products.forEach((p) => { if (p.lines > S.fab.lines) p.lines = S.fab.lines; });
  const f = initFoundry(S);
  if (f.leasedOutLines >= S.fab.lines) f.leasedOutLines = Math.max(0, S.fab.lines - 1);
  if (S.fab.lines === 0) {
    S.fab.used = 0;
    f.bizModel = 'fabless';
    if (S.setup?.economy === 2) f.foundryPartner = partnerForSale(S).id;
    f.quotaLines = sale.quota;
    news(S, 'fab_sold_all', { n, cash: fmtMoney(r) }, 'info');
  } else {
    if (f.bizModel === 'foundry' && S.fab.lines < 2) f.bizModel = 'idm';
    news(S, 'fab_sell', { n, cash: fmtMoney(r) });
  }
  return { ok: true };
}
