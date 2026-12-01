import { MARKETING } from '../../data/marketing';
import type { GameState } from '../../types/state';
import { labMult, labRef } from '../economy/books';
import { spend } from '../economy/spend';
import { brandGain } from '../marketing/brand';
import { releaseProduct } from '../projects/actions';
import { news } from './news';
import { CRUNCH_MAX } from '../../data/economy';

/**
 * Progress per day of a design project.
 * 0.0.2b (Brooks's law): investing ×3 shortens the schedule by at most 30%, the lab budget adds ≤ 5%,
 * the total speed-up is capped at ×1/0.7. Below ×1 the project slows down proportionally (^0.75).
 * Projects started in a 0.0.1b save (before `realtimeFrom`) keep the old, faster rule.
 */
export function designSpeed(S: GameState, invest: number, started?: number): number {
  const lab = Math.min(1, S.company.rdBudget / labRef());
  if (S.realtimeFrom === undefined || (started !== undefined && started < S.realtimeFrom)) {
    return Math.pow(invest, 0.75) * (1 + 0.25 * lab);
  }
  const crunch = invest >= 1 ? 1 + (CRUNCH_MAX - 1) * Math.min(1, (invest - 1) / 2) : Math.pow(invest, 0.75);
  return Math.min(CRUNCH_MAX, crunch * (1 + 0.05 * lab));
}

export function progressDay(S: GameState): void {
  const c = S.company;
  const lm = labMult(S);
  spend(S, 'lab', c.rdBudget / 30);
  S.researching.slice().forEach((r) => {
    r.progress += lm;
    if (r.progress >= r.days) {
      S.researched[r.cat][r.id] = true;
      S.researching.splice(S.researching.indexOf(r), 1);
      news(S, 'research_done', { cat: r.cat, id: r.id }, 'good');
      S._events.push({ type: 'toast', k: 'toast_research', p: { cat: r.cat, id: r.id } });
    }
  });
  S.projects.slice().forEach((p) => {
    const cost = p.baseDaily * (p.waiting ? 0.2 : p.invest);
    spend(S, 'design', cost);
    p.spent += cost;
    p.progress += designSpeed(S, p.invest, p.started);
    // 0.0.2b: a design on a process still in research waits for it (a small team keeps the tape-out ready).
    if (p.progress >= p.days && !S.researched.node[p.spec.node]) {
      p.progress = p.days;
      if (!p.waiting) { p.waiting = true; news(S, 'design_wait', { name: p.name, node: p.spec.node }, 'warn'); }
      return;
    }
    if (p.progress >= p.days) {
      S.projects.splice(S.projects.indexOf(p), 1);
      releaseProduct(S, p);
    }
  });
  if (S.campaign) {
    S.campaign.left--;
    if (S.campaign.left <= 0) {
      const m = MARKETING.filter((x) => x.id === S.campaign!.id)[0];
      c.brand = brandGain(c.brand, m ? m.brand / 2 : 0);
      news(S, 'campaign_end', { id: S.campaign.id });
      S.campaign = null;
    }
  }
}
