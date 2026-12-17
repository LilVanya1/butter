import type { GameState, Rival } from '../../types/state';
import { news } from '../tick/news';

// Decisions consume no RNG. A six-month commitment prevents repeated price cuts every month.
export function respond(S: GameState, r: Rival, ours: number, theirs: number, opex: number) {
  if (!S.setup?.dynamicMarket || S.day < (r.responseUntil ?? 0)) return;
  delete r.response;
  delete r.responseUntil;
  const pressure = { easy: 0.32, normal: 0.23, hard: 0.15 }[S.difficulty];
  const models = r.products.filter(q => q.mainSeg === r.focus);
  if (!models.length || ours < pressure || ours <= theirs) return;
  const spendable = Math.max(0, r.cash - Math.max(1, opex * 3));
  if (!spendable) {
    r.response = 'reserve';
    for (const q of models) q.price = Math.max(q.price, (q.fullCost || q.unitCost) * 1.18);
  } else if (r.style === 'perf' || r.util >= 0.85) {
    const budget = Math.min(spendable, opex * 0.6);
    if (budget < opex * 0.25) return;
    if (r.hist && r.delay) r.delay = Math.max(0, r.delay - 2);
    else if (!r.hist && r.nextLaunch > S.day + 60) r.nextLaunch = Math.max(S.day + 60, r.nextLaunch - 90);
    else return;
    r.cash -= budget;
    r.response = 'research';
  } else {
    const discount = { easy: 0.04, normal: 0.08, hard: 0.12 }[S.difficulty];
    let changed = false;
    for (const q of models) {
      const offer = Math.max((q.fullCost || q.unitCost) * 1.1, q.price * (1 - discount));
      if (offer < q.price) { q.price = offer; changed = true; }
    }
    if (!changed) return;
    r.response = 'price';
  }
  r.responseUntil = S.day + 180;
  news(S, 'response_' + r.response, {r:r.name, share:Math.round(ours * 100)}, 'rival');
}
