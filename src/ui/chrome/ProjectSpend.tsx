import { t } from '../../i18n/t';
import { designSpeed, fmtMoney } from '../../sim';
import type { GameState, Project } from '../../types/state';
import type { DesignEval } from '../../types/design';

// Constant lab staffing and investment. Standby duration depends on research,
// so show its daily charge separately instead of guessing the release date.
export function remainingDesign(S: GameState, p: Project) {
  const speed = designSpeed(S, p.invest, p.started);
  const daily = p.baseDaily * (p.waiting ? .2 : p.invest);
  const days = p.waiting ? 0 : Math.max(1, Math.ceil((p.days - p.progress) / speed));
  return { speed, daily, days, remaining: days * daily };
}

export function FundingGap({ S, draft }: { S: GameState; draft?: DesignEval }) {
  const existing = S.projects.reduce((sum, p) => sum + remainingDesign(S, p).remaining, 0);
  const extra = draft ? Math.ceil(draft.rdDays / designSpeed(S, 1, S.day)) * draft.rdCost / draft.rdDays : 0;
  const total = existing + extra;
  if (total <= 0 || total <= S.company.cash) return null;
  return <p className="text-warn text-xs my-1 num" data-testid="project-gap">
    {t('projectGap', { total: fmtMoney(total), gap: fmtMoney(total - Math.max(0, S.company.cash)) })}
  </p>;
}
