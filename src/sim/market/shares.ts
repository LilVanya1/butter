import { segShare, SEGMENTS } from '../../data/segments';
import type { GameState } from '../../types/state';
import { gameYf } from '../calendar';

/** Company share of the whole CPU market, segments weighted by their size. */
export function weightedShare(S: GameState, shares: Record<string, Record<string, number>>, who: string, yf = gameYf(S)): number {
  let ysh = 0;
  SEGMENTS.forEach((sg) => { ysh += ((shares[sg.id] || {})[who] || 0) * segShare(sg.id, yf); });
  return ysh;
}
