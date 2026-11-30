import { logoColor } from './chrome/Logo';
import type { GameState } from '../types/state';

export function colorOf(S: GameState, id: string): string {
  if (id === 'you') return logoColor(S.company.logo);
  return S.rivals.find((r) => r.id === id)?.color || '#888';
}
