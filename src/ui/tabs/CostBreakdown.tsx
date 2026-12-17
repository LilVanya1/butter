import { fmtNum } from '../display';
import { WAFER_COST_SHARE } from '../../data/economy';
import { getLang } from '../../i18n/lang';
import { t } from '../../i18n/t';
import { fmtMoney, fmtPct, toNominal } from '../../sim';
import type { DesignEval } from '../../types/design';

/** 0.0.1b: per-chip cost breakdown. Every amount is 2026 $; hover shows the same amount in dollars of the game year. */
export function CostBreakdown({ e, sug, yf, year }: { e: DesignEval; sug?: number; yf: number; year: number }) {
  const money = (v: number) => (
    <span className="cursor-help underline decoration-dotted" title={t('nominalHint', { v: fmtMoney(toNominal(v, yf)), y: year })}>
      {fmtMoney(v)}
    </span>
  );
  const per = getLang() === 'en' ? ' /cm²' : ' /см²';
  const margin = (sug ?? e.suggestedPrice) - e.unitCost;
  const breakeven = margin > 0 ? Math.ceil(e.rdCost / margin) : 0;
  const rows: [string, React.ReactNode, boolean?][] = [
    [t('c_waferMarket'), money(e.waferPrice || 0)],
    [t('c_waferOwn', { p: Math.round(WAFER_COST_SHARE * 100) }), money(e.waferCost)],
    [t('c_fabWafer'), money(e.fabPerWafer)],
    [t('c_dpw'), fmtNum(e.dpw)],
    [t('c_yield', { d0: e.d0.toFixed(2) + per }), fmtPct(e.yield)],
    [t('c_good'), e.goodPerWafer.toFixed(1)],
    [t('c_die'), money(e.dieCost)],
    [t('c_pkg'), money(e.pkgCost || 0)],
    [t('c_test'), money(e.testCost || 0)],
    [t('c_cooling'), money(e.coolingCost || 0)],
    [t('c_unit'), money(e.unitCost), true],
    [t('c_full'), money(e.fullUnitCost), true],
    [t('c_rd'), money(e.rdCost), true],
  ];
  return (
    <div className="bg-bg2 rounded px-2.5 py-1.5 my-2 text-xs">
      <b className="block mb-1">{t('c_title')}</b>
      <table className="w-full">
        <tbody>
          {rows.map(([k, v, strong]) => (
            <tr key={k} className={strong ? 'font-bold' : ''}>
              <td className="text-muted pr-2 py-0.5">{k}</td>
              <td className="text-right font-mono">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {breakeven > 0 ? <p className="text-muted mt-1">{t('c_breakeven', { n: fmtNum(breakeven) })}</p> : null}
      <p className="text-muted mt-1">{t('c_tip', { y: year })}</p>
    </div>
  );
}
