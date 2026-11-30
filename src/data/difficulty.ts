import type { DifficultyId } from '../types/ids';
import type { DifficultyDef } from './types';

export const DIFFICULTY: Record<DifficultyId, DifficultyDef> = {
  "easy": {
    "cash": 32000000,
    "lines": 4,
    "demand": 1.25,
    "rival": 0.8,
    "rate": 0.00008,
    "brand": 30,
    "loanBase": 25000000
  },
  "normal": {
    "cash": 22000000,
    "lines": 4,
    "demand": 1,
    "rival": 1,
    "rate": 0.00012,
    "brand": 20,
    "loanBase": 16000000
  },
  "hard": {
    "cash": 15000000,
    "lines": 3,
    "demand": 0.85,
    "rival": 1.25,
    "rate": 0.00018,
    "brand": 12,
    "loanBase": 8000000
  }
};
