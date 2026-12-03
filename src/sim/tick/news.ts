import type { GameState } from '../../types/state';
import type { NewsItem } from '../../types/events';

const MAX_NEWS = 400;

export function news(S: GameState, k: string, p?: Record<string, string | number>, kind?: string): void {
  const item: NewsItem = { day: S.day, k, p: p || {}, t: kind || 'info' };
  S.news.unshift(item);
  if (S.news.length > MAX_NEWS) S.news.length = MAX_NEWS;
  S._events.push({ type: 'news', k, p: p || {}, t: kind || 'info', day: S.day });
}
