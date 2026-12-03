import { FOUNDERS, type FounderFx, type FounderId } from '../data/founders';
import type { GameState } from '../types/state';

const BY_ID = Object.fromEntries(FOUNDERS.map((f) => [f.id, f.fx])) as Record<string, FounderFx>;

export function founderFx(id: string | undefined): FounderFx {
  return BY_ID[id || 'classic'] || {};
}

/** Multiplier (default 1) from the company's founder archetype. */
export function fxMul(S: GameState, k: keyof FounderFx): number {
  return founderFx(S.company.trait)[k] ?? 1;
}

/** Additive effect (default 0). */
export function fxAdd(S: GameState, k: keyof FounderFx): number {
  return founderFx(S.company.trait)[k] ?? 0;
}

export function isFounderId(v: unknown): v is FounderId {
  return typeof v === 'string' && v in BY_ID;
}
