// 0.0.3b: the founder's mood in the header — pure flavour.
import { monthlyNet } from '../../sim';
import type { GameState } from '../../types/state';

export function moodOf(S: GameState): { e: string; k: string } {
  const c = S.company;
  if (S.gameOver && S.gameOver.reason === 'bankrupt') return { e: '💀', k: 'mood_dead' };
  if (c.cash < 0) return { e: '😱', k: 'mood_panic' };
  if (S.fun?.inc) return { e: '🙈', k: 'mood_scandal' };
  if (S.products.some((p) => p.status === 'sale' && p.heatLevel >= 2)) return { e: '🥵', k: 'mood_hot' };
  const net = monthlyNet(S);
  if (net < 0 && c.cash < -net * 6) return { e: '😬', k: 'mood_tight' };
  if (c.cash > 5e8 && net > 0) return { e: '🤑', k: 'mood_rich' };
  if (net > 0) return { e: '😎', k: 'mood_good' };
  return { e: '🙂', k: 'mood_meh' };
}
