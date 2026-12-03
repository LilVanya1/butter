import { fxMul } from '../founder';
import { MARKETING } from '../../data/marketing';
import type { GameState } from '../../types/state';
import { gameYear } from '../calendar';
import { spend } from '../economy/spend';
import { fmtMoney } from '../format';
import { news } from '../tick/news';
import { brandGain } from './brand';

export function campaignCost(S: GameState, m: { cost: number }): number {
  return m.cost * fxMul(S, 'campaignCost');
}

export function startCampaign(S: GameState, id: string): { ok: boolean; reason?: string } {
  if (S.campaign) return { ok: false, reason: 'busy' };
  const m = MARKETING.filter((x) => x.id === id)[0];
  if (!m || gameYear(S) < m.year) return { ok: false, reason: 'year' };
  const c = campaignCost(S, m);
  if (S.company.cash < c) return { ok: false, reason: 'cash' };
  spend(S, 'marketing', c);
  S.campaign = { id, left: m.days, days: m.days, boost: m.boost };
  S.company.brand = brandGain(S.company.brand, (m.brand / 2) * fxMul(S, 'brandGain'));
  news(S, 'campaign_start', { id, cost: fmtMoney(c) });
  return { ok: true };
}
