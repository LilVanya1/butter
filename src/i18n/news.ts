import { FLAVOUR, worldEventOf } from '../data/world';
import { ACHIEVEMENTS, ENGINEERS, GAGS, OC_COOL, OC_TAIL, QUIRKS, SLOGANS } from '../data/fun';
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
  const fn = funText(n.k, p);
  if (fn !== null) return fn;
  if (n.k === 'flavour') return FLAVOUR[getLang() === 'en' ? 'en' : 'ru'][Number(p.i)] || '';
  if (p.cat && p.id) p.name = techName(String(p.cat), String(p.id));
  if (n.k.indexOf('campaign') === 0 && p.id) p.name = mktName(String(p.id));
  return t('nw_' + n.k, p);
}

export function toastText(ev: Extract<SimEvent, { type: 'toast' }> | { k: string; p?: Record<string, string | number> }): string {
  const p: Record<string, string | number | undefined> = { ...(ev.p || {}) };
  if (p.ach) { const a = ACHIEVEMENTS[String(p.ach)]; p.name = a ? a[en() ? 1 : 0] : ''; p.icon = a ? a[4] : ''; }
  if (ev.k === 'toast_slogan') p.s = slogan(p);
  if (p.cat && p.id) p.name = techName(String(p.cat), String(p.id));
  return t(ev.k, p);
}

const en = () => getLang() === 'en';

function slogan(p: Record<string, string | number | undefined>): string {
  const s = SLOGANS[Number(p.i)];
  return s ? s[en() ? 1 : 0].split('{c}').join(String(p.c || '')) : '';
}

/** 0.0.3b fun news are stored as indices into data/fun.ts and rendered in the current language. */
function funText(k: string, p: Record<string, string | number | undefined>): string | null {
  const L = en() ? 1 : 0;
  if (k === 'fun_gag') { const g = GAGS[Number(p.i)]; return g ? '🗞 ' + g[2 + L] : ''; }
  if (k === 'fun_quirk') {
    const q = QUIRKS[Number(p.q)];
    const n = ENGINEERS[Number(p.n)] || ENGINEERS[0];
    return q ? '🤓 ' + q[L].split('{n}').join(n[L]) : '';
  }
  if (k === 'fun_slogan') return '📣 ' + t('toast_slogan', { s: slogan(p) });
  if (k === 'fun_oc') {
    const c = OC_COOL[Number(p.cool)] || OC_COOL[0];
    const tl = OC_TAIL[Number(p.tail)] || OC_TAIL[0];
    return L
      ? `🧊 Overclockers on the “NoLimits.net” forum squeezed +${p.pct}% out of ${p.name} on ${c[1]}. ${tl[1]}`
      : `🧊 Оверклокеры с форума «Разгон.нет» выжали из ${p.name} +${p.pct} % на ${c[0]}. ${tl[0]}`;
  }
  if (k === 'fun_ach') { const a = ACHIEVEMENTS[String(p.id)]; return a ? t('nw_fun_ach', { name: a[4] + ' ' + a[L] }) : ''; }
  return null;
}
