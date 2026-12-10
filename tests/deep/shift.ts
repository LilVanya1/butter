// T-28 (audit 058 #13): fabless exists only from 1984, but the line/contract fixtures are from 1979. Move a save forward
// in time as a whole (calendar, contract and tender dates, launches) so schedules stay where they were.
import type { GameState } from '../../src/types/state';

const shiftDays = (o: Record<string, unknown>, d: number) => {
  for (const k of Object.keys(o)) if (/Day$/.test(k) && typeof o[k] === 'number') o[k] = (o[k] as number) + d;
};

export function shiftToYear(S: GameState, year: number): GameState {
  const d = Math.max(0, Math.round((year - 1971) * 365) - S.day);
  if (!d) return S;
  S.day += d;
  for (const c of S.contracts?.active || []) shiftDays(c as unknown as Record<string, unknown>, d);
  for (const t of S.contracts?.tenders || []) { shiftDays(t as unknown as Record<string, unknown>, d); }
  for (const p of S.products) p.launch += d;
  for (const p of S.projects) if (typeof p.started === 'number') p.started += d;
  return S;
}
