import { maturity, researchInfo } from '../../sim';
import type { TechCat } from '../../types/ids';
import type { GameState } from '../../types/state';

export type NodeState = 'done' | 'fresh' | 'active' | 'queued' | 'avail' | 'ahead' | 'locked';
export interface NodeView {
  state: NodeState;
  inf: ReturnType<typeof researchInfo>;
  stage: 'proto' | 'pilot' | 'volume';
  frac: number;
  queuePos: number;
}

export function nodeView(S: GameState, cat: TechCat, id: string): NodeView {
  const inf = researchInfo(S, cat, id);
  const stage = maturity(S, cat, id);
  const job = S.researching.find((j) => j.cat === cat && j.id === id);
  const queuePos = (S.rnd?.queue || []).findIndex((q) => q.cat === cat && q.id === id);
  let state: NodeState;
  if (inf.done) state = stage === 'volume' ? 'done' : 'fresh';
  else if (job) state = 'active';
  else if (queuePos >= 0) state = 'queued';
  else if (inf.reason === 'prereq' || inf.reason === 'node' || inf.reason === 'proc') state = 'locked';
  else state = inf.quote.ahead > 0.05 ? 'ahead' : 'avail';
  return { state, inf, stage, frac: job ? Math.min(1, job.progress / (job.days * (job.delayed ? job.risk || 1 : 1))) : 0, queuePos };
}

export const STATE_STYLE: Record<NodeState, { fill: string; stroke: string; text: string; dash?: string }> = {
  done: { fill: '#10251c', stroke: '#2f8a5e', text: '#bff5d6' },
  fresh: { fill: '#10251c', stroke: '#3ddc84', text: '#bff5d6', dash: '5 3' },
  active: { fill: '#1e1840', stroke: '#a78bfa', text: '#e6dcff' },
  queued: { fill: '#13213a', stroke: '#4ea1ff', text: '#d6e8ff', dash: '6 3' },
  avail: { fill: '#14283a', stroke: '#22c3a6', text: '#dff8f2' },
  ahead: { fill: '#2a1a16', stroke: '#f08a42', text: '#ffe2cc' },
  locked: { fill: '#121925', stroke: '#2a3650', text: '#7d8aa0' },
};
