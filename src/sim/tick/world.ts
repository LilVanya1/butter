import { FRONTIER_CHIPS } from '../../data/frontier';
import { WORLD_EVENTS } from '../../data/world';
import { X86_EVENTS } from '../../data/x86/events';
import type { GameState } from '../../types/state';
import type { GameDate } from '../calendar';
import { news } from './news';
import { x86Monthly } from '../x86/player';

export function worldDay(S: GameState, dt: GameDate, yf: number): void {
  if (S.x86) X86_EVENTS.forEach((e) => {
    if (dt.y === e.y && dt.m === e.m && dt.d === (e.d || 1) && S.x86!.fired.indexOf(e.id) < 0) {
      S.x86!.fired.push(e.id);
      if (e.dem && e.days) S.events.push({ x: e.id, mult: e.dem, until: S.day + e.days });
      news(S, 'x86_' + e.id, { lvl: e.lvl }, 'chronicle'); // {m} is formatted per language in newsText
    }
  });
  if (S.x86 && dt.d === 1) x86Monthly(S, yf);
  if (dt.d === 1 && S.setup?.dynamicMarket) {
    for (const chip of FRONTIER_CHIPS) {
      if (chip.y !== dt.y || chip.m !== dt.m || chip.y > 2025) continue;
      const best = S.products.reduce((n,p) => p.status === 'sale' ? Math.max(n,p.perf) : n, 0);
      news(S, 'frontierRecord', {model:chip.name, perf:chip.mips, share:Math.round(best / chip.mips * 100)}, 'chronicle');
    }
  }
  if (dt.d === 1) WORLD_EVENTS.forEach((e, i) => {
    if (S.x86 && e.x86Replaces) return;
    if (dt.y === e.y && dt.m === e.m && dt.d === 1) {
      S.events.push({ i, id: e.id, mult: e.mult, until: S.day + e.days });
      news(S, 'world', { i, id: e.id }, 'world');
    }
  });
  S.events = S.events.filter((e) => e.until > S.day);
}
