import type { GameState } from '../types/state';

export const GLUT_CRISIS_IDS = ['dram85', 'bust00', 'rec01', 'gfc08', 'memory18'] as const;
export const SHORTAGE_CRISIS_IDS = ['covid20', 'export22'] as const;

export function hasGlutCrisis(S: GameState): boolean {
  return S.events.some((e) => !!e.id && (GLUT_CRISIS_IDS as readonly string[]).includes(e.id));
}

export function hasShortageCrisis(S: GameState): boolean {
  return S.events.some((e) => !!e.id && (SHORTAGE_CRISIS_IDS as readonly string[]).includes(e.id));
}

export function hasSanctionsCrisis(S: GameState): boolean {
  return S.events.some((e) => e.id === 'export22');
}

/** Systemic overproduction glut doubles excess inventory carrying cost per day. */
export function crisisHoldingMult(S: GameState): number {
  return hasGlutCrisis(S) ? 2.0 : 1.0;
}
