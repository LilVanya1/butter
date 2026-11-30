export function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

export function logInterp(table: readonly (readonly [number, number])[], x: number): number {
  const t = table as readonly [number, number][];
  if (x <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) {
    if (x <= t[i][0]) {
      const a = t[i - 1];
      const b = t[i];
      const u = (x - a[0]) / (b[0] - a[0]);
      return Math.exp(Math.log(a[1]) + (Math.log(b[1]) - Math.log(a[1])) * u);
    }
  }
  const p = t[t.length - 2];
  const q = t[t.length - 1];
  const slope = (Math.log(q[1]) - Math.log(p[1])) / (q[0] - p[0]);
  return q[1] * Math.exp(slope * (x - q[0]));
}

export interface RngState { rng: number }

export function rand(S: RngState): number {
  let t = (S.rng = (S.rng + 0x6D2B79F5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randRange(S: RngState, a: number, b: number): number {
  return a + (b - a) * rand(S);
}

export function pick<T>(S: RngState, arr: readonly T[]): T {
  return arr[Math.floor(rand(S) * arr.length) % arr.length];
}
