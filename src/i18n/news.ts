import { FLAVOUR, worldEventOf } from '../data/world';
import type { NewsItem } from '../types/events';
import type { SimEvent } from '../types/events';
import type { GameState } from '../types/state';
import { getLang } from './lang';
import { mktName, techName } from './names';
import { t } from './t';

export function newsText(_S: GameState, n: NewsItem): string {
  const p: Record<string, string | number | undefined> = { ...n.p };
  if (n.k === 'world') {
    const e = worldEventOf({ id: p.id !== undefined ? String(p.id) : undefined, i: p.i !== undefined ? Number(p.i) : undefined });
    return e ? e[getLang() === 'en' ? 'en' : 'ru'] : '';
  }
  if (n.k === 'flavour') return FLAVOUR[getLang() === 'en' ? 'en' : 'ru'][Number(p.i)] || '';
  if (p.cat && p.id) p.name = techName(String(p.cat), String(p.id));
  if (n.k.indexOf('campaign') === 0 && p.id) p.name = mktName(String(p.id));
  return t('nw_' + n.k, p);
}

export function toastText(ev: Extract<SimEvent, { type: 'toast' }> | { k: string; p?: Record<string, string | number> }): string {
  const p: Record<string, string | number | undefined> = { ...(ev.p || {}) };
  if (p.cat && p.id) p.name = techName(String(p.cat), String(p.id));
  return t(ev.k, p);
}
