import type { TenderReq } from '../../types/contracts';
import type { DesignSpec } from '../../types/design';
import type { GameState } from '../../types/state';
import { specFitsReq } from '../contracts/eval';
import { planDesign } from '../projects/actions';

/** Compare the same silicon and volume. Does not change the draft or run a market forecast. */
export function compareWidths(S: GameState, draft: DesignSpec, tender?: { req: TenderReq; units: number } | null) {
  const evaluate = (compact32: boolean) => {
    const spec = { ...draft, compact32 };
    const estimate = planDesign(S, spec);
    const reason = tender ? specFitsReq(spec, estimate, tender.req).reasons[0] : estimate.errors[0];
    return { estimate, reason: reason || (tender && estimate.unitCost > tender.req.maxPrice ? 'widthPrice' : undefined) };
  };
  const narrow = evaluate(true);
  const wide = evaluate(false);
  const saving = wide.estimate.rdCost - narrow.estimate.rdCost;
  const premium = tender && tender.units > 0 && !narrow.reason && !wide.reason
    ? Math.ceil(Math.round(saving * 100) / tender.units) / 100
    : undefined;
  return { narrow, wide, saving, premium };
}
