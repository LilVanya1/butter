import { getLang } from '../../i18n/lang';
import { ModelLink } from './ModelLink';
import { t } from '../../i18n/t';
import {
  canSwapContractChip, contractLineInfo, isExclusiveContractKind, contractPriceNow, eligibleSwapProducts, fmtMoney, fmtNum, fmtPct,
  formerCustomClient, isFormerCustomChip, lineEconomics, maxLinesFor, prodById,
} from '../../sim';
import type { ActiveContract } from '../../types/contracts';
import type { GameState } from '../../types/state';
import { Badge, Bar } from '../chrome/Kit';
import { LineEconChip, LineStepper } from '../chrome/Lines';
import { dispatch } from '../game/engine';
import { ask, useShell } from '../game/store';

export function ContractCard({ S, c, onChange }: { S: GameState; c: ActiveContract; onChange: () => void }) {
  const { sh } = useShell('ui');
  const lang = getLang();
  const econ = lineEconomics(S);
  const frac = c.unitsDelivered / Math.max(1, c.unitsTotal);
  const title = lang === 'ru' ? c.titleRu : c.titleEn;
  const capLines = maxLinesFor(S, { kind: 'contract', id: c.id });
  const info = contractLineInfo(S, c);
  const linkedProd = c.productId !== undefined ? prodById(S, c.productId) : undefined;
  const curLines = c.lines ?? 0;
  const late = c.productId === undefined && c.lateDays > 0;
  const swaps = linkedProd
    ? eligibleSwapProducts(S, c).flatMap((p) => { const r = p.id !== linkedProd.id ? canSwapContractChip(S, c, p.id) : { ok: false }; return r.ok ? [{ p, f: r.factor ?? 1 }] : []; })
    : [];
  const former = linkedProd && isFormerCustomChip(S, linkedProd) ? formerCustomClient(S, linkedProd) : undefined;
  const setLines = (v: number) => { dispatch(S, { t: 'contractLines', cid: c.id, v }); onChange(); };
  return (
    <div className={'rounded-[10px] border bg-bg2 px-3 py-2 ' + (late ? 'border-bad/70' : 'border-good/40')} data-testid={'contract-' + c.id}>
      <div className="flex justify-between items-center gap-2">
        <div className="min-w-0 truncate">
          <b className="text-good">{c.clientName}</b> <span className="text-ink2">· {title}</span>{' '}
          <Badge tone="muted">{t('ct_kind_' + c.kind)} · {fmtMoney(c.unitPrice)}</Badge>
          {c.priceDown && S.day > c.devDeadlineDay + 30 ? (
            <span className="text-[11px] text-muted num" data-tip={t('ct_priceDownTip')}> {t('ct_priceNow', { p: fmtMoney(contractPriceNow(c, linkedProd?.unitCost || 0, S.day)) })}</span>
          ) : null}
          {linkedProd ? <span className="text-[11px] text-muted"> · CPU <ModelLink model={linkedProd}/></span> : null}
          {former ? <>{' '}<Badge tone="warn">{t('ct_formerCustomShort', { c: former })}</Badge></> : null}
        </div>
        <button
          className="btn danger sm"
          data-testid={'abandon-contract-' + c.id}
          onClick={() => ask(sh, t('ct_confirmAbandon', { title }), () => {
            dispatch(S, { t: 'abandonContract', cid: c.id });
            onChange();
          }, onChange)}
        >
          {t('ct_abandon')}
        </button>
      </div>
      {linkedProd && swaps.length ? (
        <div className="flex items-center gap-2 mt-1.5 text-[12px] flex-wrap">
          <span className="text-muted" data-tip={t('ct_swapTip')}>{t('ct_swapChip')}</span>
          <select
            className="field h-7"
            aria-label={t('ct_swapChip')}
            data-testid={'contract-swap-' + c.id}
            value=""
            onChange={(e) => {
              const id = +e.target.value;
              if (id) { dispatch(S, { t: 'contractChip', cid: c.id, productId: id }); onChange(); }
            }}
          >
            <option value="">{linkedProd.name}</option>
            {swaps.map(({ p, f }) => (
              <option key={p.id} value={p.id}>
                {p.name}{isFormerCustomChip(S, p) ? ' · ' + t('ct_formerCustomShort', { c: formerCustomClient(S, p) || p.name }) : ''}{f < 1 ? ' · ' + t('ct_swapCut', { p: Math.round((1 - f) * 100) }) : ''}
              </option>
            ))}
          </select>
        </div>
      ) : linkedProd && linkedProd.status === 'contract' && isExclusiveContractKind(c.kind) ? (
        <div className="text-[11px] text-muted mt-1" data-testid={'contract-swap-none-' + c.id} data-tip={t('ct_swapTip')}>{t('ct_swapNone')}</div>
      ) : null}
      <div className="flex items-center gap-3 text-[12px] mt-1.5 flex-wrap">
        <div className="flex items-center gap-2 flex-1 min-w-[260px]">
          <Bar frac={frac} tone="green" />
          <span className="num whitespace-nowrap">{fmtNum(c.unitsDelivered)} / {fmtNum(c.unitsTotal)} · {fmtPct(frac)}</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-muted">{t('ct_linesShort')}</span>
          <LineStepper testid={'contract-lines-' + c.id} value={curLines} max={capLines} onSet={setLines} />
          {linkedProd && info.needed > 0 && info.needed !== curLines && info.needed <= capLines ? (
            <button className="btn sm" data-testid={'contract-need-' + c.id} data-tip={t('ln_needTip', { q: fmtNum(Math.round(info.quota)), g: fmtNum(Math.round(info.perLine)), n: info.needed })} onClick={() => setLines(info.needed)}>
              {t('ln_need', { n: info.needed })}
            </button>
          ) : null}
          {linkedProd ? <LineEconChip e={econ.contract[c.id]} /> : null}
          {linkedProd ? (
            info.pending
              ? <span className="text-muted num" data-testid={'contract-pending-' + c.id}>⏳ {t('ln_pending')}</span>
              : info.under
              ? <span className="text-bad num" data-testid={'contract-under-' + c.id} data-tip={t('ln_underTip')}>! {t('ln_under', { s: fmtNum(Math.round(info.supply)), q: fmtNum(Math.round(info.productQuota)) })}</span>
              : info.supply < info.productQuota * 0.95 && info.ahead >= 30
                ? <span className="text-muted num" data-testid={'contract-ahead-' + c.id} data-tip={t('ln_aheadTip')}>✓ {t('ln_ahead', { d: Math.round(info.ahead) })}</span>
              : <span className="text-good num" data-tip={t('ln_sharedWith', { n: S.contracts?.active.filter((x) => x.productId === linkedProd.id).length || 1 })}>✓ {t('ln_ok', { s: fmtNum(Math.round(info.supply)), q: fmtNum(Math.round(info.productQuota)) })}</span>
          ) : <span className="text-muted text-[11px]">{t('ln_noChip')}</span>}
        </div>
        {c.productId === undefined ? (
          <span className={'num ' + (late ? 'text-bad' : 'text-muted')}>
            {late ? '! ' + t('ct_lateWarn', { d: c.lateDays }) : '⏱ ' + t('ct_deadline', { d: Math.max(0, c.devDeadlineDay - S.day) })}
          </span>
        ) : null}
      </div>
    </div>
  );
}
