import { useState } from 'react';
import { getLang } from '../../i18n/lang';
import { t } from '../../i18n/t';
import { CONTRACT_CLIENTS } from '../../data/contracts';
import { PACKAGES } from '../../data/packages';
import { nodeById, pkgById, transById } from '../../data/lookup';
import { defaultSpec, contractLineInfo, fmtMoney, fmtNum, fmtPct, fmtPerf, initContracts, lineEconomics, maxFreq, maxLinesFor, pkgMatchesClass, planDesign, prodById, rivalBenchmark } from '../../sim';
import type { Tender } from '../../types/contracts';
import { Badge, Bar, Card, Empty } from '../chrome/Kit';
import { LineEconChip, LinePool, LineStepper } from '../chrome/Lines';
import { Icon } from '../chrome/Icons';
import { dispatch } from '../game/engine';
import { ask, useShell } from '../game/store';
import { ContractNegotiateModal } from './ContractNegotiateModal';

export function ContractsTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const lang = getLang();
  const cs = initContracts(S);
  const econ = lineEconomics(S);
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

  const yr = (d: number) => (d / 365).toFixed(1);
  return (
    <div data-testid="contracts-tab">
      <Card title={t('ct_openTenders')} right={<Badge tone="violet">{openTenders.length}</Badge>}>
        {!openTenders.length ? <Empty>{t('ct_noTenders')}</Empty> : null}
        <div className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(340px,1fr))' }}>
          {openTenders.map((td) => {
            const rb = rivalBenchmark(S, td);
            const rivalTxt = rb.rivalBids.length
              ? rb.rivalBids.slice(0, 4).map((b) => `${b.rivalName} ${b.chipName} · ${fmtMoney(b.unitPrice)}`).join('\n')
              : t('ct_noRivalFit');
            const left = Math.max(0, td.expiresDay - S.day);
            return (
              <div key={td.id} className="flex flex-col rounded-[10px] border border-line bg-bg2 p-3" data-testid={'tender-' + td.id}>
                <div className="flex items-start justify-between gap-2">
                  <b className="text-blue leading-snug" data-tip={lang === 'ru' ? td.descRu : td.descEn}>
                    {lang === 'ru' ? td.titleRu : td.titleEn}
                  </b>
                  <span className={'num text-[11px] whitespace-nowrap ' + (left < 30 ? 'text-warn' : 'text-muted')} data-tip={t('ct_closeIn')}>
                    ⏱ {t('ct_daysLeft', { d: left })}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  <Badge tone="blue">{t('ct_kind_' + td.kind)}</Badge>
                  <Badge tone={td.maxNreShare > 0 ? 'accent' : 'muted'}>
                    {td.maxNreShare > 0 ? t('ct_badge_custom', { p: Math.round(td.maxNreShare * 100) }) : t('ct_badge_oem')}
                  </Badge>
                </div>
                <div className="num text-[12px] mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-ink2" data-tip={t('ct_tipReqs')}>
                  <span>≥ {fmtPerf(td.req.minPerf)}</span>
                  <span>≤ {td.req.maxPower} W</span>
                  <span>≤ {td.req.maxTemp}°C</span>
                  <span>≤ {fmtMoney(td.req.maxPrice)}</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 mt-2 text-[11px]">
                  <Mini k={t('ct_volumeShort')} v={fmtNum(td.unitsTotal)} />
                  <Mini k={t('ct_term')} v={yr(td.durationDays) + (lang === 'ru' ? ' г.' : ' yr')} />
                  <Mini k={t('ct_devShort')} v={t('ct_daysLeft', { d: td.devDays })} />
                </div>
                <div className="text-[11px] text-muted mt-1.5 truncate" data-tip={rivalTxt}>
                  <Icon name="market" size={12} className="inline mr-1 -mt-0.5" />
                  {t('ct_rivalsShort')}: {rb.rivalBids.length ? rb.rivalBids.slice(0, 2).map((b) => `${b.rivalName} ${b.chipName}`).join(', ') + (rb.rivalBids.length > 2 ? ' …' : '') : '—'}
                </div>
                <div className="flex gap-1.5 mt-auto pt-2.5">
                  <button className="btn primary flex-1" data-testid={'bid-open-' + td.id} onClick={() => setBidTender(td)}>{t('ct_bid')}</button>
                  <button className="btn flex-1" data-testid={'design-for-' + td.id} onClick={() => prefillDesign(td)}>
                    <Icon name="design" size={14} /> {t('ct_designFor')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {cs.active.length ? <LinePool S={S} /> : null}
      <Card title={t('ct_activeContracts')} right={cs.active.length ? <Badge tone="good">{cs.active.length}</Badge> : null}>
        {!cs.active.length ? <Empty>{t('ct_noActive')}</Empty> : null}
        <div className="flex flex-col gap-2">
          {cs.active.map((c) => {
            const frac = c.unitsDelivered / Math.max(1, c.unitsTotal);
            const title = lang === 'ru' ? c.titleRu : c.titleEn;
            const capLines = maxLinesFor(S, { kind: 'contract', id: c.id });
            const info = contractLineInfo(S, c);
            const linkedProd = c.productId !== undefined ? prodById(S, c.productId) : undefined;
            const curLines = c.lines ?? 0;
            const late = c.productId === undefined && c.lateDays > 0;
            return (
              <div key={c.id} className={'rounded-[10px] border bg-bg2 px-3 py-2 ' + (late ? 'border-bad/70' : 'border-good/40')} data-testid={'contract-' + c.id}>
                <div className="flex justify-between items-center gap-2">
                  <div className="min-w-0 truncate">
                    <b className="text-good">{c.clientName}</b> <span className="text-ink2">· {title}</span>{' '}
                    <Badge tone="muted">{t('ct_kind_' + c.kind)} · {fmtMoney(c.unitPrice)}</Badge>
                    {linkedProd ? <span className="text-[11px] text-muted"> · CPU {linkedProd.name}</span> : null}
                  </div>
                  <button
                    className="btn danger sm"
                    data-testid={'abandon-contract-' + c.id}
                    onClick={() => ask(sh, t('ct_confirmAbandon', { title }), () => {
                      dispatch(S, { t: 'abandonContract', cid: c.id });
                      bump();
                    }, bump)}
                  >
                    {t('ct_abandon')}
                  </button>
                </div>
                <div className="flex items-center gap-3 text-[12px] mt-1.5 flex-wrap">
                  <div className="flex items-center gap-2 flex-1 min-w-[260px]">
                    <Bar frac={frac} tone="green" />
                    <span className="num whitespace-nowrap">{fmtNum(c.unitsDelivered)} / {fmtNum(c.unitsTotal)} · {fmtPct(frac)}</span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-muted">{t('ct_linesShort')}</span>
                    <LineStepper testid={'contract-lines-' + c.id} value={curLines} max={capLines} onSet={(v) => { dispatch(S, { t: 'contractLines', cid: c.id, v }); bump(); }} />
                    {linkedProd && info.needed > 0 && info.needed !== curLines && info.needed <= capLines ? (
                      <button className="btn sm" data-testid={'contract-need-' + c.id} data-tip={t('ln_needTip', { q: fmtNum(Math.round(info.quota)), g: fmtNum(Math.round(info.perLine)), n: info.needed })} onClick={() => { dispatch(S, { t: 'contractLines', cid: c.id, v: info.needed }); bump(); }}>
                        {t('ln_need', { n: info.needed })}
                      </button>
                    ) : null}
                    {linkedProd ? <LineEconChip e={econ.contract[c.id]} /> : null}
                    {linkedProd ? (
                      info.under
                        ? <span className="text-bad num" data-testid={'contract-under-' + c.id} data-tip={t('ln_underTip')}>! {t('ln_under', { s: fmtNum(Math.round(info.supply)), q: fmtNum(Math.round(info.productQuota)) })}</span>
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
          })}
        </div>
      </Card>

      <div className="grid lg:grid-cols-2 gap-3">
        <Card title={t('ct_clients')}>
          {!clients.length ? <Empty>{t('none')}</Empty> : null}
          <div className="grid gap-1.5" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))' }}>
            {clients.map((cl) => {
              const def = CONTRACT_CLIENTS[cl.id];
              const nm = def ? (lang === 'ru' ? def.nameRu : def.nameEn) : cl.name;
              const r = Math.round(cl.rep);
              return (
                <div key={cl.id} className="rounded-md border border-line bg-bg2 px-2.5 py-1.5" data-tip={t('ct_rep', { r, w: cl.won, f: cl.failed })}>
                  <div className="flex justify-between gap-2 text-[12px]">
                    <b className="truncate font-medium">{nm}</b>
                    <span className="num text-muted whitespace-nowrap">{t('ct_wonFailed', { w: cl.won, f: cl.failed })}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Bar frac={r / 100} tone={r >= 60 ? 'green' : r < 40 ? 'red' : 'blue'} />
                    <span className="num text-[11px] w-7 text-right">{r}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
        <Card title={t('ct_history')}>
          <div className="flex flex-col gap-0.5 text-[12px]">
            {cs.history.slice(0, 8).map((h) => (
              <div key={'h-' + h.id} className="flex justify-between gap-2 py-0.5 border-b border-line/40">
                <span className="truncate">{h.clientName} · {lang === 'ru' ? h.titleRu : h.titleEn}</span>
                <span className={'whitespace-nowrap ' + (h.status === 'completed' ? 'text-good' : 'text-bad')}>
                  {h.status === 'completed' ? '✓' : '✗'} {t('ct_st_' + h.status)}
                </span>
              </div>
            ))}
            {cs.tenders.filter((x) => x.status === 'awarded_rival').slice(0, 6).map((x) => (
              <div key={'r-' + x.id} className="flex justify-between gap-2 py-0.5 border-b border-line/40 text-muted">
                <span className="truncate">{x.clientName} · {lang === 'ru' ? x.titleRu : x.titleEn}</span>
                <span className="text-warn whitespace-nowrap">◆ {t('ct_wonByRival', { r: x.winnerName || '', chip: x.winnerChip || 'CPU' })}</span>
              </div>
            ))}
            {!cs.history.length && !cs.tenders.some((x) => x.status === 'awarded_rival') ? <Empty>{t('none')}</Empty> : null}
          </div>
        </Card>
      </div>

      {bidTender ? <ContractNegotiateModal S={S} tender={bidTender} onClose={() => setBidTender(null)} /> : null}
    </div>
  );
}

function Mini({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-md bg-panel border border-line/70 px-2 py-1 min-w-0">
      <span className="caps block truncate">{k}</span>
      <span className="num text-ink">{v}</span>
    </div>
  );
}
