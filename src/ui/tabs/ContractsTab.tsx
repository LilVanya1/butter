import { useState } from 'react';
import { getLang } from '../../i18n/lang';
import { t } from '../../i18n/t';
import { CONTRACT_CLIENTS } from '../../data/contracts';
import { PACKAGES } from '../../data/packages';
import { nodeById, pkgById, transById } from '../../data/lookup';
import { defaultSpec, effectiveFoundryLines, fmtMoney, fmtNum, fmtPct, fmtPerf, initContracts, maxFreq, pkgMatchesClass, planDesign, prodById, rivalBenchmark } from '../../sim';
import type { Tender } from '../../types/contracts';
import { Bar, Card } from '../chrome/Kit';
import { dispatch } from '../game/engine';
import { ask, useShell } from '../game/store';
import { ContractNegotiateModal } from './ContractNegotiateModal';

export function ContractsTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const lang = getLang();
  const cs = initContracts(S);
  const [bidTender, setBidTender] = useState<Tender | null>(null);
  const openTenders = cs.tenders.filter((x) => x.status === 'open');
  const clients = Object.values(cs.clients);

  function prefillDesign(tender: Tender) {
    const sp = defaultSpec(S);
    if (tender.req.needFpu && S.researched.feat.fpu) sp.fpu = true;
    if (tender.req.needIgpu && S.researched.feat.igpu) sp.igpu = true;
    if (tender.req.minCores && S.researched.arch.mc) sp.cores = Math.max(sp.cores, tender.req.minCores);
    const matchingPkg = PACKAGES.filter((p) => S.researched.pkg[p.id] && pkgMatchesClass(p.id, tender.req.pkgClass)).slice(-1)[0];
    if (matchingPkg) sp.pkg = matchingPkg.id;
    const fmax = maxFreq(nodeById(sp.node), transById(sp.trans));
    const maxA = pkgById(sp.pkg).maxArea;
    // Tune frequency/area/cooling within unlocked limits using planDesign (same stamped eval as ContractNegotiateModal)
    for (let i = 0; i < 8; i++) {
      const ev = planDesign(S, { ...sp });
      if (ev.perf >= tender.req.minPerf) break;
      if (sp.freq < fmax * 0.97) sp.freq = +(Math.min(fmax * 0.98, sp.freq * 1.15)).toPrecision(3);
      else if (sp.area < maxA) sp.area = Math.min(maxA, Math.max(sp.area + 2, Math.round(sp.area * 1.25)));
      else break;
    }
    const evPow = planDesign(S, { ...sp });
    if (evPow.temp > tender.req.maxTemp) sp.cooling = 'tower';
    if (evPow.power > tender.req.maxPower) sp.freq = +(Math.max(0.1, sp.freq * Math.sqrt(tender.req.maxPower / Math.max(0.1, evPow.power)) * 0.9)).toPrecision(3);
    sp.name = (tender.clientId.toUpperCase().slice(0, 4) + '-' + Math.round(tender.yearOpen)).slice(0, 24);
    sh.draft = sp;
    sh.tab = 'design';
    bump();
  }

  return (
    <div data-testid="contracts-tab">
      <Card title={t('ct_openTenders')}>
        {!openTenders.length ? <p className="text-muted text-xs">{t('ct_noTenders')}</p> : null}
        <div className="flex flex-col gap-2">
          {openTenders.map((td) => {
            const rb = rivalBenchmark(S, td);
            const rivalTxt = rb.rivalBids.length
              ? t('ct_rivalBids', { list: rb.rivalBids.slice(0, 3).map((b) => `${b.rivalName} ${b.chipName} (${fmtMoney(b.unitPrice)})`).join(' · ') })
              : t('ct_noRivalFit');
            return (
            <div key={td.id} className="border border-line rounded p-2.5 bg-bg2" data-testid={'tender-' + td.id}>
              <div className="flex justify-between items-start gap-2 flex-wrap">
                <div>
                  <b className="text-blue">{lang === 'ru' ? td.titleRu : td.titleEn}</b>{' '}
                  <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#1d283a] text-[#8fd0ff]">{t('ct_kind_' + td.kind)}</span>{' '}
                  <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#17202e] text-muted">
                    {td.maxNreShare > 0 ? t('ct_badge_custom', { p: Math.round(td.maxNreShare * 100) }) : t('ct_badge_oem')}
                  </span>
                  <p className="text-xs text-muted m-0 mt-0.5">{lang === 'ru' ? td.descRu : td.descEn}</p>
                </div>
                <div className="flex gap-1.5">
                  <button className="btn" data-testid={'design-for-' + td.id} onClick={() => prefillDesign(td)}>{t('ct_designFor')}</button>
                  <button className="btn primary" data-testid={'bid-open-' + td.id} onClick={() => setBidTender(td)}>{t('ct_bid')}</button>
                </div>
              </div>
              <div className="text-xs mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-muted">
                <span>{t('ct_reqs', { perf: fmtPerf(td.req.minPerf), pow: td.req.maxPower, temp: td.req.maxTemp, price: fmtMoney(td.req.maxPrice) })}</span>
                <span>{t('ct_volume', { units: fmtNum(td.unitsTotal), years: (td.durationDays / 365).toFixed(1), dev: td.devDays })}</span>
                <span>{t('ct_expires', { d: Math.max(0, td.expiresDay - S.day) })}</span>
              </div>
              <p className="text-[11px] text-muted m-0 mt-1">{rivalTxt}</p>
            </div>
            );
          })}
        </div>
      </Card>

      <Card title={t('ct_activeContracts')}>
        {!cs.active.length ? <p className="text-muted text-xs">{t('ct_noActive')}</p> : null}
        <div className="flex flex-col gap-2">
          {cs.active.map((c) => {
            const frac = c.unitsDelivered / Math.max(1, c.unitsTotal);
            const title = lang === 'ru' ? c.titleRu : c.titleEn;
            const capLines = Math.max(0, Math.floor(effectiveFoundryLines(S)));
            const linkedProd = c.productId !== undefined ? prodById(S, c.productId) : undefined;
            const curLines = linkedProd ? linkedProd.lines : (c.lines ?? 0);
            return (
              <div key={c.id} className="border border-line rounded p-2.5 bg-bg2" data-testid={'contract-' + c.id}>
                <div className="flex justify-between items-center gap-2 flex-wrap">
                  <div>
                    <b className="text-good">{c.clientName}</b> · <span>{title}</span>{' '}
                    <span className="text-[11px] text-muted">({t('ct_kind_' + c.kind)} · {fmtMoney(c.unitPrice)})</span>
                  </div>
                  <button
                    className="btn danger"
                    data-testid={'abandon-contract-' + c.id}
                    onClick={() => ask(sh, t('ct_confirmAbandon', { title }), () => {
                      dispatch(S, { t: 'abandonContract', cid: c.id });
                      bump();
                    }, bump)}
                  >
                    {t('ct_abandon')}
                  </button>
                </div>
                <div className="flex items-center gap-2 text-xs mt-1.5">
                  <Bar frac={frac} tone="green" />
                  <span>{t('ct_progress', { done: fmtNum(c.unitsDelivered), tot: fmtNum(c.unitsTotal), pct: fmtPct(frac) })}</span>
                </div>
                <div className="flex items-center gap-2 text-xs mt-1.5 flex-wrap">
                  <span className="text-muted">{t('cmd_contractLines')}:</span>
                  <input
                    type="number"
                    min={0}
                    max={capLines}
                    data-testid={'contract-lines-' + c.id}
                    className="field w-16"
                    value={curLines}
                    onChange={(e) => {
                      dispatch(S, { t: 'contractLines', cid: c.id, v: +e.target.value });
                      bump();
                    }}
                  />
                  <span className="text-muted">
                    {t('ct_linesOf', { n: capLines })}{' '}
                    {linkedProd
                      ? t('ct_linesHint', { p: linkedProd.name, e: (linkedProd.prodLines || 0).toFixed(1) })
                      : t('ct_linesReserved', { v: curLines })}
                  </span>
                </div>
                {c.productId === undefined ? (
                  <p className={'text-xs m-0 mt-1 ' + (c.lateDays > 0 ? 'text-bad' : 'text-muted')}>
                    {c.lateDays > 0 ? t('ct_lateWarn', { d: c.lateDays }) : t('ct_deadline', { d: Math.max(0, c.devDeadlineDay - S.day) })}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid lg:grid-cols-2 gap-3">
        <Card title={t('ct_clients')}>
          {!clients.length ? <p className="text-muted text-xs">{t('ct_noTenders')}</p> : null}
          <div className="flex flex-col gap-1.5 text-xs">
            {clients.map((cl) => {
              const def = CONTRACT_CLIENTS[cl.id];
              const nm = def ? (lang === 'ru' ? def.nameRu : def.nameEn) : cl.name;
              return (
                <div key={cl.id} className="flex justify-between items-center border-b border-line/40 pb-1">
                  <b>{nm}</b>
                  <span className="text-muted">{t('ct_rep', { r: Math.round(cl.rep), w: cl.won, f: cl.failed })}</span>
                </div>
              );
            })}
          </div>
        </Card>
        <Card title={t('ct_history')}>
          <div className="flex flex-col gap-1 text-xs">
            {cs.history.slice(0, 8).map((h) => (
              <div key={'h-' + h.id} className="flex justify-between">
                <span>{h.clientName} · {lang === 'ru' ? h.titleRu : h.titleEn}</span>
                <span className={h.status === 'completed' ? 'text-good' : 'text-bad'}>{t('ct_st_' + h.status)}</span>
              </div>
            ))}
            {cs.tenders.filter((x) => x.status === 'awarded_rival').slice(0, 6).map((x) => (
              <div key={'r-' + x.id} className="flex justify-between text-muted">
                <span>{x.clientName} · {lang === 'ru' ? x.titleRu : x.titleEn}</span>
                <span className="text-warn">{t('ct_wonByRival', { r: x.winnerName || '', chip: x.winnerChip || 'CPU' })}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {bidTender ? <ContractNegotiateModal S={S} tender={bidTender} onClose={() => setBidTender(null)} /> : null}
    </div>
  );
}
