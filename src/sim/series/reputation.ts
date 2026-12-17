import type { GameState, Product } from '../../types/state';

export function recognition(rep: number, age: number) {
  return Math.min(0.05, Math.max(0, (rep - 50) / 1000)) * Math.max(0, 1 - Math.max(0, age) / 365);
}

export function launchInterest(p: Product, day: number) {
  return recognition(p.launchRep ?? 50, day - p.launch);
}

export function updateFamilies(S: GameState) {
  for (const series of S.series ?? []) {
    if (series.system) continue;
    const models = S.products.filter(p => p.seriesId === series.id);
    if (!models.length) continue;
    const sales = models.reduce((sum,p) => sum + p.monthSold, 0);
    const reach = Math.max(0, ...models.map(p => p.peakShare));
    const satisfaction = models.reduce((sum,p) => sum + (p.sat ?? 50)*p.monthSold, 0) / Math.max(1,sales);
    const incidents = models.reduce((sum,p) => sum + p.incidents + Number(p.status === 'recalled'), 0);
    const stale = models.every(p => S.day-p.launch > 365);
    const target = 50 + (sales ? (satisfaction + 100*reach)/4 : 0) - 10*incidents - (stale ? 10 : 0);
    series.rep = Math.min(100, Math.max(0, series.rep + (target-series.rep)/12));
  }
}
