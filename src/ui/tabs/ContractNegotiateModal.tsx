import { useEffect, useState } from 'react';
import { getLang } from '../../i18n/lang';
import { t } from '../../i18n/t';
import {
  contractPriceNow, costPlusFee, costPlusPrice, draftName, eligibleProductsForTender, smartDraft, bidBand, snapBidPrice, eligibleProjectsForTender, twinProject, tenderCapacity, evalDesign, evaluateBid, isExclusiveContractKind,
  fmtMoney, fmtNum, fmtPerf, formerCustomClient, gameYf, isFormerCustomChip, pkgMatchesClass, planDesign, specFitsReq, waferSize,
} from '../../sim';
import type { ContractBidInput, Tender } from '../../types/contracts';
import type { DesignSpec } from '../../types/design';
import type { GameState, Product } from '../../types/state';
import { dispatch } from '../game/engine';
import { fail, useShell } from '../game/store';

export function ContractNegotiateModal({
  S,
  tender,
  onClose,
}: {
  S: GameState;
  tender: Tender;
  onClose: () => void;
}) {
  const { sh, bump } = useShell();
  const liveS = sh.S || S;
  const lang = getLang();
  // Released chips that already meet the spec come first (cheapest to make on top), then the rest by speed.
  const yf0 = gameYf(liveS), w0 = waferSize(liveS);
  // T-28 (audit 058 #2): an exclusive deal takes the chip off the shelf, so for exclusive/custom tenders the chips
  // that sell at retail right now go last and the newest on-sale chip is never the default.
  const excl = isExclusiveContractKind(tender.kind);
  const onShelf = (p: Product) => p.status === 'sale' && !p.retailHold;
  const prods = eligibleProductsForTender(liveS, tender)
    .map((p) => { const e = evalDesign(p.spec, yf0, w0); return { p, fit: specFitsReq(p.spec, e, tender.req).ok, cost: e.unitCost, shelf: excl && onShelf(p) }; })
    .sort((a, b) => (a.fit !== b.fit ? (a.fit ? -1 : 1) : a.shelf !== b.shelf ? (a.shelf ? 1 : -1) : a.fit ? a.cost - b.cost : b.p.perf - a.p.perf))
    .map((x) => x.p);
  const projs = eligibleProjectsForTender(liveS, tender);
  // T-28: without a draft on the Design tab, «Черновик из Дизайна» is the era-tuned draft that meets this tender.
  const [smart] = useState<DesignSpec>(() => (sh.draft ? sh.draft : { ...smartDraft(liveS, tender.req).spec, name: draftName(tender.clientName, tender.yearOpen) }));
  const draft: DesignSpec = sh.draft ? { ...sh.draft } : { ...smart };
  if (tender.req.needFpu && liveS.researched.feat.fpu) draft.fpu = true;
  if (tender.req.needIgpu && liveS.researched.feat.igpu) draft.igpu = true;
  if (tender.req.isa === 'cisc') draft.isa = undefined;
  if (tender.req.minCores && liveS.researched.arch.mc) draft.cores = Math.max(draft.cores, tender.req.minCores);
  if (!pkgMatchesClass(draft.pkg, tender.req.pkgClass)) {
    const fallback = tender.req.pkgClass === 'compact' ? 'BGA' : 'PGA';
    if (liveS.researched.pkg[fallback]) draft.pkg = fallback;
  }

  const firstFit = prods[0] && specFitsReq(prods[0].spec, evalDesign(prods[0].spec, yf0, w0), tender.req).ok ? prods[0] : undefined;
  // The flagship = the fastest chip on the shelf; it is never pre-selected for an exclusive deal.
  const flagship = liveS.products.filter(onShelf).reduce<Product | undefined>((a, p) => (!a || p.perf > a.perf ? p : a), undefined);
  const defType: ContractBidInput['targetType'] = excl
    ? firstFit && firstFit.id !== flagship?.id ? 'product' : projs.length ? 'project' : 'new'
    : prods.length ? 'product' : projs.length ? 'project' : 'new';
  const [targetType, setTargetType] = useState<ContractBidInput['targetType']>(defType);
  const [targetId, setTargetId] = useState<number>(prods[0]?.id ?? projs[0]?.id ?? 0);
  const band = bidBand(liveS, tender);
  const [rawPrice, setUnitPrice] = useState<number>(band.ref * 0.97);
  const unitPrice = snapBidPrice(tender, rawPrice, band);
  const [nreShare, setNreShare] = useState<number>(Math.min(0.25, tender.maxNreShare));
  const [strictSla, setStrictSla] = useState<boolean>(false);

  const yf = gameYf(liveS);
  const w = waferSize(liveS);
  const selProd = targetType === 'product' ? prods.find((p) => p.id === targetId) || prods[0] : undefined;
  const selProj = targetType === 'project' ? projs.find((p) => p.id === targetId) || projs[0] : undefined;
  const activeSpec = targetType === 'product' ? selProd?.spec : targetType === 'project' ? selProj?.spec : draft;
  const specEval = activeSpec ? (targetType === 'new' ? planDesign(liveS, { ...activeSpec }) : evalDesign(activeSpec, yf, w)) : undefined;

  const bid: ContractBidInput = {
    tenderId: tender.id,
    targetType,
    targetId: targetType === 'product' ? selProd?.id : targetType === 'project' ? selProj?.id : undefined,
    spec: targetType === 'new' ? draft : undefined,
    unitPrice,
    nreShare: targetType === 'product' ? 0 : nreShare,
    strictSla,
  };
  const twin = targetType === 'new' ? twinProject(liveS, tender, draft) : undefined;
  const res = activeSpec && specEval ? evaluateBid(liveS, tender, activeSpec, specEval, bid) : null;
  const cap = specEval ? tenderCapacity(liveS, tender.unitsTotal, tender.durationDays, specEval) : null;
  const title = lang === 'ru' ? tender.titleRu : tender.titleEn;

  // T-28 (audit 058 #16): Esc or a click on the backdrop closes the window, as the hotkey hint promises
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3"
      data-testid="contract-modal"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="card w-full max-w-[560px] border-accent">
        <h3 className="m-0 mb-3 text-[16px] font-semibold text-accent">{t('ct_negTitle', { title })}</h3>
        <div className="flex flex-col gap-2 text-xs">
          <div className="flex gap-2 items-center flex-wrap">
            <span className="text-muted">{t('ct_target')}</span>
            <select
              className="field"
              data-testid="bid-target-type"
              value={targetType}
              onChange={(e) => {
                const nt = e.target.value as ContractBidInput['targetType'];
                setTargetType(nt);
                if (nt === 'product' && prods.length) setTargetId(prods[0].id);
                if (nt === 'project' && projs.length) setTargetId(projs[0].id);
              }}
            >
              {prods.length ? <option value="product">{t('ct_targetProd')}</option> : null}
              {projs.length ? <option value="project">{t('ct_targetProj')}</option> : null}
              <option value="new">{t('ct_targetDraft')}</option>
            </select>
            {targetType === 'product' && prods.length ? (
              <select className="field" data-testid="bid-product-select" value={selProd?.id || ''} onChange={(e) => setTargetId(+e.target.value)}>
                {prods.map((p) => {
                  const former = isFormerCustomChip(liveS, p) ? formerCustomClient(liveS, p) : undefined;
                  return <option key={p.id} value={p.id}>{p.name}{former ? ' · ' + t('ct_formerCustomShort', { c: former }) : ''} ({fmtPerf(p.perf)}, {p.power < 10 ? p.power.toFixed(1) : p.power.toFixed(0)} W, {fmtMoney(p.unitCost)})</option>;
                })}
              </select>
            ) : null}
            {targetType === 'project' && projs.length ? (
              <select className="field" value={selProj?.id || ''} onChange={(e) => setTargetId(+e.target.value)}>
                {projs.map((p) => <option key={p.id} value={p.id}>{p.name} ({fmtPerf(p.est.perf)})</option>)}
              </select>
            ) : null}
            {!prods.length ? (
              <span className="text-[11px] text-muted">
                {t(liveS.products.some((p) => p.status !== 'recalled') ? 'ct_prodsLocked' : 'ct_noProdsYet')}
              </span>
            ) : null}
          </div>
          {excl && selProd && onShelf(selProd) ? (() => {
            const rev = liveS.products.reduce((a, p) => a + (p.monthRev || 0), 0);
            const share = rev > 0 ? Math.round(((selProd.monthRev || 0) / rev) * 100) : 0;
            return (
              <p className="text-[11px] text-bad m-0 font-semibold" data-testid="bid-excl-warn">
                ! {t('ct_exclLeavesRetail', { name: selProd.name, y: (tender.durationDays / 365).toFixed(1), u: fmtNum(Math.round(selProd.avgSales || 0)), s: share })}
              </p>
            );
          })() : excl ? (
            <p className="text-[11px] text-muted m-0" data-testid="bid-excl-note">{t('ct_exclNote')}</p>
          ) : null}
          {selProd && isFormerCustomChip(liveS, selProd) ? (
            <p className="text-[11px] text-warn m-0" data-testid="bid-former-custom">
              {t('ct_formerCustom', { c: formerCustomClient(liveS, selProd) || selProd.name })}
            </p>
          ) : null}

          {tender.kind !== 'cost_plus' ? (
            <div className="flex flex-col gap-0.5">
              <label className="flex justify-between items-center gap-2">
                <span>{t('ct_priceSlider')}: <b className="num">{fmtMoney(unitPrice)}</b></span>
                <input
                  type="range"
                  data-testid="bid-price-slider"
                  aria-label={t('ct_priceSlider')}
                  min={band.floor}
                  max={band.ceil}
                  step={band.step}
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(+e.target.value)}
                  className="w-48"
                />
              </label>
              <span className="text-[11px] text-muted num" data-testid="bid-price-band" data-tip={t('ct_priceRefTip', { ref: fmtMoney(band.ref) })}>
                {t('ct_priceBand', { pct: Math.round((unitPrice / band.ref) * 100), ceil: fmtMoney(band.ceil), step: fmtMoney(band.step) })}
                {tender.priceDown ? <span data-tip={t('ct_priceDownTip')}> · {t('ct_priceDown', { p: Math.round(tender.priceDown * 100) })}</span> : null}
              </span>
            </div>
          ) : (
            <span className="chip border-line text-muted self-start num" data-testid="bid-cost-plus" data-tip={t('ct_costPlusTip', { fee: Math.round(costPlusFee(tender) * 100), ceil: fmtMoney(tender.req.maxPrice) })}>
              {t('ct_costPlus', { fee: Math.round(costPlusFee(tender) * 100), q: fmtMoney(tender.qualCost || 0) })}
            </span>
          )}

          {targetType !== 'product' && tender.maxNreShare > 0 ? (
            <label className="flex justify-between items-center gap-2">
              <span>{t('ct_nreSlider')}: <b>{Math.round(nreShare * 100)}%</b></span>
              <input
                type="range"
                data-testid="bid-nre-slider"
                min={0}
                max={Math.round(tender.maxNreShare * 100)}
                step={5}
                value={Math.round(nreShare * 100)}
                onChange={(e) => setNreShare(+e.target.value / 100)}
                className="w-48"
              />
            </label>
          ) : tender.maxNreShare === 0 ? (
            <span className="chip border-line text-muted self-start" data-tip={t('ct_oemNoNre')}>NRE 0% · OEM</span>
          ) : null}

          <label className="flex gap-2 items-center">
            <input type="checkbox" checked={strictSla} onChange={(e) => setStrictSla(e.target.checked)} />
            <span>{t('ct_slaCheck')}</span>
          </label>

          {res ? (
            <div className={'bg-bg2 border rounded-[10px] p-3 ' + (!res.fits.ok || res.repBlocked ? 'border-bad/60' : res.wins ? 'border-good/60' : 'border-warn/60')}>
              <div className="flex items-baseline gap-3" data-tip={t('ct_bidScore', { sc: res.score.toFixed(2), th: res.threshold.toFixed(2) })}>
                <span className="caps">{t('ct_scoreShort')}</span>
                <b className={'num text-[22px] ' + (res.wins ? 'text-good' : 'text-warn')}>{res.score.toFixed(2)}</b>
                <span className="num text-muted">/ {res.threshold.toFixed(2)}</span>
                <span className="flex-1 relative h-2 rounded-full bg-panel overflow-hidden self-center">
                  <i className={'absolute inset-y-0 left-0 ' + (res.wins ? 'bg-good' : 'bg-warn')} style={{ width: Math.min(100, (res.score / Math.max(0.01, res.threshold * 1.5)) * 100) + '%' }} />
                  <i className="absolute inset-y-0 w-0.5 bg-ink" style={{ left: (100 / 1.5).toFixed(1) + '%' }} />
                </span>
              </div>
              {specEval ? (() => {
                const price = tender.kind === 'cost_plus' ? costPlusPrice(tender, specEval.unitCost) : unitPrice;
                // Average price over the deal after the yearly price-down; cost-plus screening is a pass-through cost.
                const avg = tender.kind === 'cost_plus' ? price : contractPriceNow({ kind: tender.kind, unitPrice: price, priceDown: tender.priceDown, devDeadlineDay: 0 } as never, specEval.unitCost, tender.durationDays / 2);
                const m = avg - specEval.unitCost - (tender.kind === 'cost_plus' ? tender.qualCost || 0 : 0);
                // T-28 (audit 058 #8): a draft bid starts a whole project; its R&D (minus the client's NRE) is in the profit.
                const dev = targetType === 'new' && !twin ? Math.max(0, specEval.rdCost * (1 - Math.min(nreShare, tender.maxNreShare))) : 0;
                return (
                  <>
                    <div className="num text-[11px] mt-1.5 text-ink2" data-testid="bid-economics">
                      {t('ct_bidEcon', { cost: fmtMoney(specEval.unitCost), m: Math.round((m / Math.max(0.01, avg)) * 100), rev: fmtMoney(avg * tender.unitsTotal), pr: fmtMoney(m * tender.unitsTotal - dev), u: fmtNum(tender.unitsTotal / Math.max(1, tender.durationDays)) })}
                    </div>
                    {cap ? (
                      <div className={'num text-[11px] mt-0.5 ' + (cap.level === 'ok' ? 'text-ink2' : 'text-bad font-semibold')} data-testid="bid-capacity" data-level={cap.level}>
                        {cap.level === 'ok' ? '' : '! '}
                        {t(cap.level === 'ok' ? 'ct_capOk' : cap.level === 'warn' ? 'ct_capWarn' : 'ct_capBlock', { q: fmtNum(cap.quota), l: cap.linesNeeded.toFixed(1), f: Math.max(0, cap.pool - cap.committed).toFixed(1), p: cap.pool, r: cap.reach, fu: fmtNum(cap.freeUnits) })}
                      </div>
                    ) : null}
                    {targetType === 'new' ? (
                      <div className={'num text-[11px] mt-0.5 ' + (twin ? 'text-muted' : 'text-warn')} data-testid="bid-new-project">
                        {twin ? t('ct_twinProject', { name: twin.name }) : t('ct_newProject', { rd: fmtMoney(specEval.rdCost), d: specEval.rdDays, nre: fmtMoney(specEval.rdCost * Math.min(nreShare, tender.maxNreShare)) })}
                      </div>
                    ) : null}
                  </>
                );
              })() : null}
              <div className="text-[11px] text-muted mt-0.5" data-testid="bid-rival-list">
                {res.rivalBids.length
                  ? t('ct_rivalBids', { list: res.rivalBids.slice(0, 3).map((b) => `${b.rivalName} ${b.chipName} (${fmtMoney(b.unitPrice)} · ${b.score.toFixed(2)})`).join(' · ') })
                  : t('ct_noRivalFit')}
              </div>
              {!res.fits.ok ? (
                <p className="text-bad m-0 mt-1.5">! {res.fits.reasons.map((r) => t('e_' + r)).join(' ')}</p>
              ) : res.repBlocked ? (
                <p className="text-bad m-0 mt-1">{t('e_clientRep')}</p>
              ) : (
                <p className={'m-0 mt-1.5 font-semibold ' + (res.wins ? 'text-good' : 'text-warn')}>
                  {res.wins ? '✓ ' + t('ct_win') : '! ' + t('ct_lost')}
                </p>
              )}
            </div>
          ) : null}
        </div>

        <div className="flex justify-end gap-2 mt-3">
          <button className="btn" onClick={onClose}>{t('ct_cancel')}</button>
          <button
            className="btn primary"
            data-testid="bid-submit"
            disabled={!res || !res.fits.ok || res.repBlocked || cap?.level === 'block'}
            onClick={() => {
              const r = dispatch(liveS, { t: 'bidContract', bid });
              if (!r.ok) fail(sh, r, bump);
              else { onClose(); bump(); }
            }}
          >
            {t('ct_submit')}
          </button>
        </div>
      </div>
    </div>
  );
}
