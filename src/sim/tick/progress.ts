import { MARKETING } from '../../data/marketing';
import type { GameState } from '../../types/state';
import { labMult, labRef } from '../economy/books';
import { spend } from '../economy/spend';
import { brandGain } from '../marketing/brand';
import { releaseProduct } from '../projects/actions';
import { news } from './news';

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
  const designBonus = 1 + 0.25 * Math.min(1, c.rdBudget / labRef());
  S.projects.slice().forEach((p) => {
    const cost = p.baseDaily * p.invest;
    spend(S, 'design', cost);
    p.spent += cost;
    p.progress += Math.pow(p.invest, 0.75) * designBonus;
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
