import { useState } from 'react';
import { getLang } from '../../i18n/lang';
import { t } from '../../i18n/t';
import { defaultSpec, evalDesign, evaluateBid, fmtMoney, fmtPerf, gameYf, pkgMatchesClass, planDesign, waferSize } from '../../sim';
import type { ContractBidInput, Tender } from '../../types/contracts';
import type { DesignSpec } from '../../types/design';
import type { GameState } from '../../types/state';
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
  const lang = getLang();
  const prods = S.products.filter((p) => p.status !== 'recalled' && p.contractId === undefined);
  const projs = S.projects.filter((p) => p.contractId === undefined);
  const draft: DesignSpec = sh.draft ? { ...sh.draft } : { ...defaultSpec(S) };
  if (tender.req.needFpu && S.researched.feat.fpu) draft.fpu = true;
  if (tender.req.needIgpu && S.researched.feat.igpu) draft.igpu = true;
  if (tender.req.minCores && S.researched.arch.mc) draft.cores = Math.max(draft.cores, tender.req.minCores);
  if (!pkgMatchesClass(draft.pkg, tender.req.pkgClass)) {
    const fallback = tender.req.pkgClass === 'compact' ? 'BGA' : 'PGA';
    if (S.researched.pkg[fallback]) draft.pkg = fallback;
  }

  const defType: ContractBidInput['targetType'] = prods.length ? 'product' : projs.length ? 'project' : 'new';
  const [targetType, setTargetType] = useState<ContractBidInput['targetType']>(defType);
  const [targetId, setTargetId] = useState<number>(prods[0]?.id ?? projs[0]?.id ?? 0);
  const [unitPrice, setUnitPrice] = useState<number>(Math.round(tender.req.maxPrice * 0.95));
  const [nreShare, setNreShare] = useState<number>(Math.min(0.25, tender.maxNreShare));
  const [strictSla, setStrictSla] = useState<boolean>(false);

  const yf = gameYf(S);
  const w = waferSize(S);
  const selProd = targetType === 'product' ? prods.find((p) => p.id === targetId) || prods[0] : undefined;
  const selProj = targetType === 'project' ? projs.find((p) => p.id === targetId) || projs[0] : undefined;
  const activeSpec = targetType === 'product' ? selProd?.spec : targetType === 'project' ? selProj?.spec : draft;
  const specEval = activeSpec ? (targetType === 'new' ? planDesign(S, { ...activeSpec }) : evalDesign(activeSpec, yf, w)) : undefined;

  const bid: ContractBidInput = {
    tenderId: tender.id,
    targetType,
    targetId: targetType === 'product' ? selProd?.id : targetType === 'project' ? selProj?.id : undefined,
    spec: targetType === 'new' ? draft : undefined,
    unitPrice,
    nreShare: targetType === 'product' ? 0 : nreShare,
    strictSla,
  };
  const res = activeSpec && specEval ? evaluateBid(S, tender, activeSpec, specEval, bid) : null;
  const title = lang === 'ru' ? tender.titleRu : tender.titleEn;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3" data-testid="contract-modal">
      <div className="card w-full max-w-[560px] border-accent">
        <h3 className="m-0 mb-2 text-accent">{t('ct_negTitle', { title })}</h3>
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
              <select className="field" value={selProd?.id || ''} onChange={(e) => setTargetId(+e.target.value)}>
                {prods.map((p) => <option key={p.id} value={p.id}>{p.name} ({fmtPerf(p.perf)}, {p.power.toFixed(0)}W)</option>)}
              </select>
            ) : null}
            {targetType === 'project' && projs.length ? (
              <select className="field" value={selProj?.id || ''} onChange={(e) => setTargetId(+e.target.value)}>
                {projs.map((p) => <option key={p.id} value={p.id}>{p.name} ({fmtPerf(p.est.perf)})</option>)}
              </select>
            ) : null}
          </div>

          {tender.kind !== 'cost_plus' ? (
            <label className="flex justify-between items-center gap-2">
              <span>{t('ct_priceSlider')}: <b>{fmtMoney(unitPrice)}</b></span>
              <input
                type="range"
                data-testid="bid-price-slider"
                min={Math.round(tender.req.maxPrice * 0.85)}
                max={Math.round(tender.req.maxPrice * 1.15)}
                step={1}
                value={unitPrice}
                onChange={(e) => setUnitPrice(+e.target.value)}
                className="w-48"
              />
            </label>
          ) : null}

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
          ) : null}

          <label className="flex gap-2 items-center">
            <input type="checkbox" checked={strictSla} onChange={(e) => setStrictSla(e.target.checked)} />
            <span>{t('ct_slaCheck')}</span>
          </label>

          {res ? (
            <div className="bg-bg2 border border-line rounded p-2">
              <div>{t('ct_bidScore', { sc: res.score.toFixed(2), th: res.threshold.toFixed(2) })}</div>
              {!res.fits.ok ? (
                <p className="text-bad m-0 mt-1">{res.fits.reasons.map((r) => t('e_' + r)).join(' ')}</p>
              ) : res.repBlocked ? (
                <p className="text-bad m-0 mt-1">{t('e_clientRep')}</p>
              ) : (
                <p className={'m-0 mt-1 ' + (res.wins ? 'text-good' : 'text-warn')}>
                  {res.wins ? t('ct_win') : t('ct_lost')}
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
            disabled={!res || !res.fits.ok || res.repBlocked}
            onClick={() => {
              const r = dispatch(S, { t: 'bidContract', bid });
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
