import { FLAVOUR, worldEventOf } from '../data/world';
import { ACHIEVEMENTS } from '../data/achievements';
import type { NewsItem } from '../types/events';
import type { SimEvent } from '../types/events';
import type { GameState } from '../types/state';
import { getLang } from './lang';
import { mktName, techName } from './names';
import { t } from './t';
import { fmtMoney } from '../sim/format';

export function newsText(_S: GameState, n: NewsItem): string {
  const p: Record<string, string | number | undefined> = { ...n.p };
  if (n.k === 'world') {
    const e = worldEventOf({ id: p.id !== undefined ? String(p.id) : undefined, i: p.i !== undefined ? Number(p.i) : undefined });
    return e ? e[getLang() === 'en' ? 'en' : 'ru'] : '';
  }
  if (n.k === 'fun_ach') {
    const a = ACHIEVEMENTS[String(p.id)];
    return a ? t('nw_fun_ach', { name: a[4] + ' ' + a[en() ? 1 : 0] }) : '';
  }
  if (n.k === 'goal_done' || n.k === 'goal_missed') {
    p.name = t('goal_' + String(p.id));
    p.reward = goalReward(Number(p.cash) || 0, Number(p.brand) || 0);
  }
  if (n.k === 'flavour') return FLAVOUR[getLang() === 'en' ? 'en' : 'ru'][Number(p.i)] || '';
  if (p.titleRu !== undefined && !en()) p.title = p.titleRu;
  if (p.cat && p.id) p.name = techName(String(p.cat), String(p.id));
  if (n.k.indexOf('campaign') === 0 && p.id) p.name = mktName(String(p.id));
  if (n.k.indexOf('x86_') === 0 && p.lvl !== undefined) p.m = '×' + String(p.lvl).replace('.', en() ? '.' : ',');
  if (n.k === 'hist_launch' && p.nm === undefined && typeof p.node === 'string') {
    // saves before 0.0.6b baked node/clock in the language of the moment: parse them back
    const m = /^([\d.]+) (мкм|µm|нм|nm)$/.exec(p.node), c = /^([\d.]+) (МГц|MHz|ГГц|GHz)$/.exec(String(p.clock));
    if (m && c) { p.nm = +m[1] * (/мкм|µm/.test(m[2]) ? 1000 : 1); p.mhz = +c[1] * (/ГГц|GHz/.test(c[2]) ? 1000 : 1); }
  }
  if (n.k === 'hist_launch' && p.nm !== undefined && p.mhz !== undefined) {
    const nm = Number(p.nm), mhz = Number(p.mhz);
    p.node = nm >= 1000 ? (nm / 1000) + (en() ? ' µm' : ' мкм') : nm + (en() ? ' nm' : ' нм');
    p.clock = mhz >= 1000 ? (mhz / 1000).toFixed(2).replace(/\.?0+$/, '') + (en() ? ' GHz' : ' ГГц') : mhz + (en() ? ' MHz' : ' МГц');
  }
  return t('nw_' + n.k, p);
}

export function toastText(ev: Extract<SimEvent, { type: 'toast' }> | { k: string; p?: Record<string, string | number> }): string {
  const p: Record<string, string | number | undefined> = { ...(ev.p || {}) };
  if (p.ach) { const a = ACHIEVEMENTS[String(p.ach)]; p.name = a ? a[en() ? 1 : 0] : ''; p.icon = a ? a[4] : ''; }
  if (p.cat && p.id) p.name = techName(String(p.cat), String(p.id));
  return t(ev.k, p);
}

const en = () => getLang() === 'en';

/** «venture round $3M» / «+3 brand» for an era goal. */
export function goalReward(cash: number, brand: number): string {
  return cash > 0 ? t('goal_rewardCash', { m: fmtMoney(cash) }) : t('goal_rewardBrand', { n: brand });
}
