import { WORLD_EVENTS } from '../../data/world';
import { X86_EVENTS } from '../../data/x86/events';
import type { GameState } from '../../types/state';
import type { GameDate } from '../calendar';
import { getLang } from '../../i18n/lang';
import { news } from './news';
import { x86Monthly } from '../x86/player';

export function worldDay(S: GameState, dt: GameDate, yf: number): void {
  if (S.x86) X86_EVENTS.forEach((e) => {
    if (dt.y === e.y && dt.m === e.m && dt.d === (e.d || 1) && S.x86!.fired.indexOf(e.id) < 0) {
      S.x86!.fired.push(e.id);
      if (e.dem && e.days) S.events.push({ x: e.id, mult: e.dem, until: S.day + e.days });
      news(S, 'x86_' + e.id, { m: '×' + String(e.lvl).replace('.', getLang() === 'en' ? '.' : ',') }, 'chronicle');
    }
  });
  if (S.x86 && dt.d === 1) x86Monthly(S, yf);
  WORLD_EVENTS.forEach((e, i) => {
    if (S.x86 && X86_EVENTS.some((x) => x.replaces === e.y)) return;
    if (dt.y === e.y && dt.m === e.m && dt.d === 1) {
      S.events.push({ i, mult: e.mult, until: S.day + e.days });
      news(S, 'world', { i }, 'world');
    }
  });
  S.events = S.events.filter((e) => e.until > S.day);
}
