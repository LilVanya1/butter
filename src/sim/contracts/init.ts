import { CONTRACT_CLIENTS } from '../../data/contracts';
import type { ClientState, ContractsState } from '../../types/contracts';
import type { GameState } from '../../types/state';

/** Deterministic [0, 1) hash isolated from S.rng so tender timing does not skew rival RNG. */
export function contractHash(S: GameState, salt: number): number {
  const seed = (S.setup?.seed ?? S.rng) ^ 0x9e3779b9;
  let x = (seed ^ Math.imul(salt | 0, 0x85ebca6b)) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35) >>> 0;
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

export function initContracts(S: GameState): ContractsState {
  if (!S.contracts) {
    S.contracts = {
      clients: {},
      tenders: [],
      active: [],
      history: [],
      nextGenDay: Math.max(120, S.day + 120),
      firedHist: [],
      nextId: 1,
    };
  } else if (S.contracts.nextId === undefined) {
    S.contracts.nextId = 1;
  }
  return S.contracts;
}

export function nextContractId(S: GameState): number {
  const cs = initContracts(S);
  const id = cs.nextId || 1;
  cs.nextId = id + 1;
  return id;
}

export function ensureClient(S: GameState, id: string, fallbackName?: string): ClientState {
  const cs = initContracts(S);
  if (!cs.clients[id]) {
    const def = CONTRACT_CLIENTS[id];
    const name = fallbackName || (def ? def.nameEn : id);
    cs.clients[id] = { id, name, rep: 50, won: 0, failed: 0 };
  }
  return cs.clients[id];
}
