import { ModelLink } from './ModelLink';
import { Press } from './Press';
import { fmtNum } from '../display';
import { activeSegments, SEGMENTS } from '../../data/segments';
import { companyName, segName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { attract, fmtMoney, fmtPct, fmtPerf, frontier, gameYf, offers, rivalActive, rivalValuation, rivalVisible, segAnchor, segDemand, valuation } from '../../sim';
import { dispatch } from '../game/engine';
import type { GameState } from '../../types/state';
import { LineChart } from '../charts/Charts';
import { Logo } from '../chrome/Logo';
import { Badge, Card, Seg } from '../chrome/Kit';
import { useState } from 'react';
import type { SegmentDef } from '../../data/types';
import type { Offer } from '../../sim';
import { colorOf } from '../color';
import { fail, useShell } from '../game/store';
import { yearFrac } from '../../sim/calendar';

import { X86Card } from './MarketX86';
import { Lineups } from './MarketLineups';
import { WhyShare } from './WhyShare';
const SHARP = 2.2;

export function MarketTab() {
  const { sh, bump } = useShell('month');
  const S = sh.S!;
  const yf = gameYf(S);
  const list = offers(S, yf);
  const segs = activeSegments(yf);
  return (
    <>
      <Press S={S} offers={list} />
      <div className="grid lg:grid-cols-2 gap-3">
        {segs.map((seg) => (
          <SegCard key={seg.id} S={S} seg={seg} rows={list.map((o) => ({ o, w: Math.pow(attract(seg, o, yf), SHARP) })).sort((a, b) => b.w - a.w)} yf={yf} />
        ))}
      </div>
      <Rivals S={S} />
      {S.x86 ? <X86Card S={S} onLicense={() => fail(sh, dispatch(S, { t: 'x86' }), bump)} /> : null}
      {S.histRivals ? <Lineups S={S} /> : null}
      <Card title={t('shareHistory')} right={S.company.logo.mode?<span className="inline-flex items-center gap-2 text-sm"><Logo logo={S.company.logo} size={30}/>{S.company.name}</span>:undefined}>
        <div className="mb-2">
          <Seg
            value={sh.marketSeg}
            onChange={(k) => { sh.marketSeg = k; bump(); }}
            options={['all', ...SEGMENTS.map((s) => s.id)].map((k) => [k, k === 'all' ? t('allSegments') : segName(k)] as [string, string])}
          />
        </div>
        <ShareChart S={S} seg={sh.marketSeg} />
      </Card>
    </>
  );
}

function SegCard({ S, seg, rows, yf }: { S: GameState; seg: SegmentDef; rows: { o: Offer; w: number }[]; yf: number }) {
  const [all, setAll] = useState(false);
  const W = rows.reduce((a, b) => a + b.w, 0);
  const mine = W > 0 ? rows.filter((r) => r.o.owner === 'you').reduce((a, b) => a + b.w, 0) / W : 0;
  const shown = all ? rows.slice(0, 15) : rows.slice(0, 5);
  return (
    <Card
      title={segName(seg.id)}
      className="mb-0"
      right={<Badge tone={mine > 0.3 ? 'good' : mine > 0 ? 'accent' : 'muted'} tip={t('you')}>{t('you')} {fmtPct(mine)}</Badge>}
    >
      <div className="num flex flex-wrap gap-x-4 text-[11px] text-muted mb-1.5">
        <span data-tip={t('dailyDemand')}>▣ {fmtNum(segDemand(S, seg, yf))}/{t('dayShort')}</span>
        <span data-tip={t('refBudget')}>$ {fmtMoney(segAnchor(seg, yf))}</span>
        <span data-tip={t('targetPerf')}>◎ {fmtPerf(frontier(yf) * seg.perfRel)}</span>
      </div>
      <div className="flex flex-col gap-0.5">
        {shown.map((r, i) => {
          const me = r.o.owner === 'you';
          const sh = W > 0 ? r.w / W : 0;
          return (
            <div key={i} className={'grid grid-cols-[1fr_88px_64px_92px] gap-2 items-center text-[12px] rounded px-2 py-1 ' + (me ? 'bg-accent-tint border border-accent/50' : 'bg-bg2 border border-transparent')}>
              <span className="truncate">
                <i className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: colorOf(S, r.o.owner) }} />
                <b className={me ? 'text-accent font-semibold' : 'font-medium'}>{me && r.o.p ? <ModelLink model={r.o.p}/> : r.o.q?.name}</b>{' '}
                <span className="text-muted">{me ? t('you') : r.o.r?.name}</span>
              </span>
              <span className="num text-right text-ink2">{fmtPerf(r.o.perf)}</span>
              <span className="num text-right text-ink2">{fmtMoney(r.o.price)}</span>
              <span className="flex items-center gap-1.5">
                <span className="flex-1 h-1.5 rounded-full bg-panel overflow-hidden"><i className="block h-full" style={{ width: sh * 100 + '%', background: colorOf(S, r.o.owner) }} /></span>
                <span className={'num w-11 text-right ' + (me ? 'text-accent' : '')}>{fmtPct(sh)}</span>
              </span>
            </div>
          );
        })}
      </div>
      {rows.length > 5 ? (
        <button className="btn ghost sm mt-1" onClick={() => setAll(!all)}>{all ? t('showLess') : t('showAll', { n: Math.min(15, rows.length) })}</button>
      ) : null}
      <WhyShare seg={seg} rows={rows} yf={yf} />
    </Card>
  );
}

function Rivals({ S }: { S: GameState }) {
  const soon = S.rivals.filter((r) => !rivalVisible(r));
  return (
    <Card title={t('competitors')}>
      <div className="overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              {[t('company'), t('cash'), t('valuation'), t('brand'), t('activeProducts'), t('latestProduct')].map((h) => (
                <th key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="bg-accent/10">
              <td>
                <Logo logo={S.company.logo} size={18} letter={S.company.name[0]}/>{' '}
                {S.company.name}
              </td>
              <td>{fmtMoney(S.company.cash)}</td>
              <td>{fmtMoney(valuation(S))}</td>
              <td>{S.company.brand.toFixed(0)}</td>
              <td>{S.products.filter((p) => p.status === 'sale').length}</td>
              <td>{S.products.length ? <ModelLink model={S.products[S.products.length - 1]}/> : '—'}</td>
            </tr>
            {S.rivals
              .filter(rivalVisible)
              .sort((a, b) => (a.dead ? 1 : 0) - (b.dead ? 1 : 0))
              .map((r) => {
                const q = r.products[r.products.length - 1];
                return (
                  <tr key={r.id} className={r.dead ? 'text-muted' : ''}>
                    <td>
                      {r.logo ? (
                        <Logo logo={r.logo} size={18} letter={r.name[0]} />
                      ) : (
                        <i className="inline-block w-2 h-2 rounded-full mr-1" style={{ background: r.color }} />
                      )}{' '}
                      {r.name}{' '}
                      <small className="block text-muted">{segName(r.focus)} · {t(r.style==='perf'?'pressPerf':r.style==='balanced'?'pressBalanced':'pressLow')}</small>
                      {r.response && (r.responseUntil ?? 0) > S.day && <small className="block text-accent">{t('response_' + r.response)}</small>}
                      {r.hist ? (
                        <span className="text-[11px]">
                          {Math.floor(r.enter || 0)}–{r.exit && r.exit < 9000 ? Math.floor(r.exit) : ''}
                        </span>
                      ) : null}{' '}
                      <RivalStatus S={S} id={r.id} />
                    </td>
                    <td data-tip={!r.dead && (r.debt || 0) > 0 ? t('rivalDebt', { v: fmtMoney(r.debt || 0) }) : undefined}>{r.dead ? '—' : fmtMoney(r.cash)}{!r.dead && (r.debt || 0) > 0 ? <span className="text-muted">*</span> : null}</td>
                    <td>{fmtMoney(r.dead ? 0 : rivalValuation(S, r))}</td>
                    <td>{r.brand.toFixed(0)}</td>
                    <td>{r.products.length}</td>
                    <td>{q ? q.name + ' (' + fmtPerf(q.perf) + ', ' + fmtMoney(q.price) + ')' : '—'}</td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
      {soon.length ? (
        <p className="text-muted text-[11px]">
          {t('upcomingRivals')}: {soon.map((r) => r.name + ' (' + Math.floor(r.enter || 0) + ')').join(', ')}
        </p>
      ) : null}
    </Card>
  );
}

function RivalStatus({ S, id }: { S: GameState; id: string }) {
  const r = S.rivals.find((x) => x.id === id);
  if (!r) return null;
  if (r.hist && r.entered === false)
    return <span className="text-[10px] border border-line rounded px-1">{t('statusSoon', { y: Math.floor(r.enter || 0) })}</span>;
  if (r.exited)
    return (
      <span className="text-[10px] bg-[#4a1418] text-[#ff9c9c] rounded px-1">
        {t('statusLeft', { y: Math.floor(r.exit || 0), why: t('why_' + (r.why || 'fade'), { by: r.by ? companyName(S, r.by) : '' }) })}
      </span>
    );
  if (r.dead) return <span className="text-[10px] bg-[#4a1418] text-[#ff9c9c] rounded px-1">{t('bankruptTag')}</span>;
  return null;
}

function ShareChart({ S, seg }: { S: GameState; seg: string }) {
  const ids = [
    'you',
    ...S.rivals.filter((r) => rivalActive(r) || S.shareHist.some((h) => (h.seg[Object.keys(h.seg)[0]] || {})[r.id])).map((r) => r.id),
  ];
  const series = ids.map((id) => ({
    label: id === 'you' ? t('you') : companyName(S, id),
    color: colorOf(S, id),
    data: S.shareHist.map((h) => {
      let v = 0;
      if (seg === 'all')
        SEGMENTS.forEach((s) => {
          v += ((h.seg[s.id] || {})[id] || 0) * s.share;
        });
      else v = (h.seg[seg] || {})[id] || 0;
      return [yearFrac(h.day), v * 100] as [number, number];
    }),
  }));
  return <LineChart series={series} tall fmtY={(v) => v.toFixed(0) + '%'} fmtX={(x) => String(Math.floor(x))} yMin={0} empty={t('noData')} />;
}
