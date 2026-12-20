import { t } from '../../i18n/t';
import { fmtMoney, fmtPerf } from '../../sim';
import { compareWidths } from '../../sim/design/width';
import { fmtNum } from '../display';
import type { DesignCtx } from './context';

export function CoreWidth({ c }: { c: DesignCtx }) {
  const { S, d, spec, sh, set, yf } = c;
  if (spec.base !== undefined) {
    const width = spec.compact32 ? t('bits32') : spec.arch?.includes('x64') ? t('bits64') : t('widthLegacy');
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted" data-testid="width-inherited">
        <span>{t('widthInherited', { width })}</span>
        <button type="button" className="btn sm" data-testid="width-new-core" onClick={() => set({ base: undefined })}>
          {t('newCore')}
        </button>
      </div>
    );
  }
  const { narrow, wide, saving, premium } = compareWidths(S, d, sh.tenderReq);
  const row = (bits: 32 | 64, { estimate, reason }: typeof narrow) => {
    const selected = (bits === 32) === !!spec.compact32;
    return (
      <button key={bits} type="button" aria-pressed={selected} data-testid={'width-' + bits}
        className={'rounded-md border p-2 text-left cursor-pointer ' + (selected ? 'bg-accent-tint border-accent' : 'bg-bg2 border-line hover:border-line2')}
        onClick={() => set({ compact32: bits === 32 || undefined })}>
        <span className="flex items-center justify-between gap-1 flex-wrap">
          <b className={selected ? 'text-accent' : 'text-ink'}>{selected && '✓ '}{t(bits === 32 ? 'bits32' : 'bits64')}</b>
          <span className="num">{fmtPerf(estimate.perf)} · {estimate.power.toFixed(2)} W</span>
        </span>
        <span className="block text-muted mt-1">{t('rdCost')} · {fmtMoney(estimate.rdCost)}</span>
        {reason && <span className="block text-warn mt-1">{t('e_' + reason)}</span>}
      </button>
    );
  };
  return (
    <fieldset className="mt-2 text-xs" data-testid="core-width">
      <legend className="caps mb-1">{t('coreWidth')}</legend>
      <div className="grid sm:grid-cols-2 gap-2">{row(32, narrow)}{row(64, wide)}</div>
      {!narrow.reason && !wide.reason && <p className="my-1 text-ink2">
        {premium !== undefined && sh.tenderReq
          ? t('widthPremium', { n: fmtNum(sh.tenderReq.units), price: '$' + premium.toFixed(2) })
          : t('widthSaving', { cost: fmtMoney(saving) })}
      </p>}
      {yf >= 2006 && <p className="my-1 text-muted">{t('widthMarket')}</p>}
    </fieldset>
  );
}
