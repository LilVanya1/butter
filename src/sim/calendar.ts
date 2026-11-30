const EPOCH = Date.UTC(1971, 0, 1);

export interface GameDate { y: number; m: number; d: number; doy: number }

export function dateOf(day: number): GameDate {
  const d = new Date(EPOCH + Math.floor(day) * 86400000);
  return {
    y: d.getUTCFullYear(),
    m: d.getUTCMonth() + 1,
    d: d.getUTCDate(),
    doy: Math.floor((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000),
  };
}

export function yearFrac(day: number): number {
  const dt = dateOf(day);
  return dt.y + dt.doy / 365;
}

export function fmtDate(day: number): string {
  const d = dateOf(day);
  return d.y + '/' + d.m + '/' + d.d;
}

export function gameYf(S: { day: number }): number {
  return yearFrac(S.day);
}

export function gameYear(S: { day: number }): number {
  return dateOf(S.day).y;
}
