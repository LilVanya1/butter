import { LineReturn } from '../chrome/Returns';
import { useState } from 'react';
import { NODES } from '../../data/nodes';
import { PROCS } from '../../data/process';
import type { ProcessNode } from '../../data/types';
import { getLang } from '../../i18n/lang';
import { t } from '../../i18n/t';
import { fmtMoney, effectiveFoundryLines } from '../../sim';
import { compareGeneration, quoteExpansion } from '../../sim/factory/estimate';
import { fmtNum } from '../display';
import { CashPreview, cashWarning, previewCash } from '../chrome/CashPreview';
import { dispatch } from '../game/engine';
import { ask, fail, useShell } from '../game/store';

export const toolNames = () => ({
  contact: t('fabContact'), projection: t('fabProjection'), stepper: t('fabStepper'),
  iline: 'i-line', krf: 'KrF', arf: 'ArF', immersion: 'ArF immersion', euv: 'EUV + DUV',
});
const label = (node: ProcessNode) => getLang() === 'ru' ? node.label.replace(' nm', ' нм') : node.labelEn;

export function FabExpansion() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const [lines, setLines] = useState('2');
  const q = quoteExpansion(S, Number(lines));
  const external = S.foundry?.bizModel === 'fabless';
  const preview = q.n ? previewCash(S, { kind: 'fab', n: q.n, total: q.total }) : null;
  const capacity = effectiveFoundryLines(S);
  const idle = !external && capacity > 0 && S.fab.used !== undefined && S.fab.used <= capacity / 2
    ? t('cfIdle', { n: Math.round(100 * (1 - S.fab.used / capacity)) }) : '';
  const notice = external && S.setup?.economy === 2 ? t('fabReturnNote') : '';
  const purchase = () => {
    const text = t('fabConfirm', { n: q.n, node: label(q.node), cost: fmtMoney(q.total), upkeep: fmtMoney(q.upkeep30) });
    ask(sh, [text, notice, idle, preview && cashWarning(preview)].filter(Boolean).join(' '), () => {
      fail(sh, dispatch(S, { t: 'expand', n: q.n, revision: q.revision }), bump);
    }, bump);
  };
  const costs = [
    ['fabBuilding', q.parts.building, 'bg-blue'],
    ['fabExposure', q.parts.exposure, 'bg-accent'],
    ['fabProcessing', q.parts.processing, 'bg-violet'],
    ['fabInspection', q.parts.inspection, 'bg-warn'],
  ] as const;
  const future = compareGeneration(S, q.n);
  const required = PROCS.find(p => p.id === future?.target.reqProc);
  const choices = { rebuild: 'fabRebuild', refit: 'fabRefit', qualify: 'fabQualify' };
  return (
    <div className="border border-line bg-bg2 px-3 py-3 mt-2 text-xs" data-testid="fab-expansion">
      <div className="flex items-center flex-wrap gap-3">
        <b className="text-[13px]">{t(external ? 'fabReturn' : 'fabInstall')}</b>
        <span>{label(q.node)} · {q.node.wafer} mm · {toolNames()[q.tool]}</span>
        <label className="ml-auto">{t('newLines')}{' '}
          <input type="number" className="field w-20" min={1} value={lines} data-testid="fab-add"
            onChange={e => setLines(e.target.value)} />
        </label>
        <button type="button" className="btn primary" disabled={!q.n || q.cashAfter < 0}
          data-testid="fab-purchase" onClick={purchase}>
          {t('expand')} · {fmtMoney(q.total)}
        </button>
      </div>
      {!q.n ? <p className="text-warn">{t('fabLimit')}</p> : <>
        <div className="mt-2 flex gap-x-5 gap-y-1 flex-wrap text-muted num">
          <span>{t('fabWafers')} · {fmtNum(q.wafersBefore)} → <b className="text-ink">{fmtNum(q.wafersAfter)}</b></span>
          <span>{t('fabMaintenance')} · +{fmtMoney(q.upkeep30)}</span>
          <span className={q.cashAfter < 0 ? 'text-bad' : ''}>{t('fabAfter')} · {fmtMoney(q.cashAfter)}</span>
          {preview && q.cashAfter >= 0 && <CashPreview value={preview} compact />}
        </div>
        <LineReturn S={S} q={q} />
        {notice && <div className="mt-2 text-warn">{notice}</div>}
        {idle && q.cashAfter >= 0 && <div className="mt-1 text-warn">{idle}</div>}
        <details className="mt-2">
          <summary className="cursor-pointer text-accent" data-testid="fab-breakdown">{t('fabEstimate')}</summary>
          <div className="grid md:grid-cols-[2fr_3fr] gap-5 mt-3" data-testid="fab-costs">
            <div>
              <b>{t('fabRoom', { d: q.room })} · {q.node.year}</b>
              <div className="flex gap-px h-2 my-3" aria-hidden="true">
                {costs.map(([name, cost, color]) => <span key={name} className={color} style={{ flex: cost / q.total }} />)}
              </div>
              {costs.map(([name, cost, color]) => (
                <div key={name} className="flex items-center gap-2 my-1">
                  <span className={'h-2 w-2 ' + color} />{t(name)}
                  <span className="ml-auto num">{fmtMoney(cost)}</span>
                </div>
              ))}
            </div>
            {future ? <div data-testid="fab-next">
              <b>{t('fabCompare')} · {label(future.source)} → {label(future.target)} · {future.target.wafer} mm · {toolNames()[future.tool]}</b>
              <div className="text-muted my-1">{t('fabAssumption', { n: q.n })}</div>
              <div className="grid grid-cols-[auto_auto_auto_auto] gap-x-2 gap-y-1 py-2 num border-y border-line">
                <span>{t(choices[future.change])}</span><b>{fmtMoney(future.cost)}</b>
                <span>{t('fabDuration', { n: future.days })}</span><span className="text-warn">{t('fabOffline', { n: future.offline })}</span>
                <span>{t('fabNew')}</span><b>{fmtMoney(future.newRoom.cost)}</b>
                <span>{t('fabDuration', { n: future.newRoom.days })}</span><span className="text-good">{t('fabOnline')}</span>
              </div>
              <div className="text-muted mt-2">{t('fabThreshold', { cost: fmtMoney(future.breakEven30) })}</div>
              {required && !S.researched.proc[required.id] && <div className="text-warn mt-1">
                {t('fabNeeds', { name: getLang() === 'ru' ? required.nameRu : required.name })}
              </div>}
            </div> : !external && NODES[q.node.idx + 1] ? <span>{t('fabCompareLimit', { n: S.fab.lines - (S.foundry?.leasedOutLines ?? 0) })}</span> : null}
          </div>
        </details>
      </>}
    </div>
  );
}
