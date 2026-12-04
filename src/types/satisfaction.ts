// 0.0.5b user satisfaction (see src/sim/market/satisfaction.ts).
export interface SatParts { value: number; era: number; fair: number; heat: number; rel: number }

/** Company-wide satisfaction: unit-weighted over consumer chips, monthly history for the chart. */
export interface SatState { v?: number; hist: { day: number; v: number }[] }
