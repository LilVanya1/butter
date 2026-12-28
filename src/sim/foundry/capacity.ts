import { hasShortageCrisis } from '../../data/crises';
import type { GameState } from '../../types/state';
import { gameYf } from '../calendar';

export function isFoundryShortage(S: GameState, yf = gameYf(S)): boolean {
  return hasShortageCrisis(S) || (yf >= 2020.25 && yf < 2023.25) || (S.foundry?.shortageMult ?? 1) < 1;
}

export function hasWsa(S: GameState): boolean {
  return S.day < (S.foundry?.wsaUntilDay ?? 0);
}

/** Unreserved orders use the spot market. Shortages can also cut into the reservation. */
export function externalLines(quota: number, shortage: boolean, wsa: boolean) {
  const base = Math.max(2, quota);
  const available = shortage ? Math.max(2, base * (wsa ? 1.1 : 0.7)) : Math.max(6, base * 1.35);
  return { available, spot: Math.max(0, available - quota), shortfall: Math.max(0, quota - available) };
}

export function offlineLines(S: GameState) {
  const lot = S.fab.refit;
  return lot && S.day < lot.ready ? lot.n : 0;
}

export function effectiveFoundryLines(S: GameState, yf = gameYf(S)): number {
  const f = S.foundry;
  if (f?.bizModel !== 'fabless') return Math.max(0, S.fab.lines - (f?.leasedOutLines ?? 0) - offlineLines(S));
  return externalLines(f.quotaLines, isFoundryShortage(S, yf), hasWsa(S)).available;
}
