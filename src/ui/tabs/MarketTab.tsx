import { activeSegments, SEGMENTS } from '../../data/segments';
import { companyName, segName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { attract, fmtMoney, fmtNum, fmtPct, fmtPerf, frontier, gameYf, offers, rivalActive, rivalValuation, rivalVisible, segAnchor, segDemand, valuation } from '../../sim';
import { dispatch } from '../game/engine';
import type { GameState } from '../../types/state';
import { LineChart } from '../charts/Charts';
import { Logo } from '../chrome/Logo';
import { Card } from '../chrome/Kit';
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
      <div className="grid lg:grid-cols-2 gap-3">
        {segs.map((seg) => {
          const rows = list.map((o) => ({ o, w: Math.pow(attract(seg, o, yf), SHARP) })).sort((a, b) => b.w - a.w);
          const W = rows.reduce((a, b) => a + b.w, 0);
          return (
            <Card key={seg.id} title={segName(seg.id)}>
              <p className="text-muted text-[11px]">
                {t('dailyDemand')} {fmtNum(segDemand(S, seg, yf))} · {t('refBudget')} {fmtMoney(segAnchor(seg, yf))} · {t('targetPerf')}{' '}
                {fmtPerf(frontier(yf) * seg.perfRel)}
              </p>
              <table className="w-full text-xs">
                <thead>
                  <tr>
                    {[t('product'), t('vendor'), t('performance'), t('price'), t('share')].map((h) => (
                      <th key={h} className="text-left text-muted">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 10).map((r, i) => (
                    <tr key={i} className={r.o.owner === 'you' ? 'bg-accent/10' : ''}>
                      <td>{r.o.owner === 'you' ? r.o.p?.name : r.o.q?.name}</td>
                      <td>
                        <i className="inline-block w-2 h-2 rounded-full mr-1" style={{ background: colorOf(S, r.o.owner) }} />
                        {r.o.owner === 'you' ? t('you') : r.o.r?.name}
                      </td>
                      <td>{fmtPerf(r.o.perf)}</td>
                      <td>{fmtMoney(r.o.price)}</td>
                      <td>{W > 0 ? fmtPct(r.w / W) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <WhyShare seg={seg} rows={rows} yf={yf} />
            </Card>
          );
        })}
      </div>
      <Rivals S={S} />
      {S.x86 ? <X86Card S={S} onLicense={() => fail(sh, dispatch(S, { t: 'x86' }), bump)} /> : null}
      {S.histRivals ? <Lineups S={S} /> : null}
      <Card title={t('shareHistory')}>
        <div className="flex gap-1 flex-wrap mb-2">
          {['all', ...SEGMENTS.map((s) => s.id)].map((k) => (
            <button
              key={k}
              className={'btn ' + (sh.marketSeg === k ? 'primary' : '')}
              onClick={() => {
                sh.marketSeg = k;
                bump();
              }}
            >
              {k === 'all' ? t('allSegments') : segName(k)}
            </button>
          ))}
        </div>
        <ShareChart S={S} seg={sh.marketSeg} />
      </Card>
    </>
  );
}

function Rivals({ S }: { S: GameState }) {
  const soon = S.rivals.filter((r) => !rivalVisible(r));
  return (
    <Card title={t('competitors')}>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr>
              {[t('company'), t('cash'), t('valuation'), t('brand'), t('activeProducts'), t('latestProduct')].map((h) => (
                <th key={h} className="text-left text-muted">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="bg-accent/10">
              <td>
                <i className="inline-block w-2 h-2 rounded-full mr-1" style={{ background: colorOf(S, 'you') }} />
                {S.company.name}
              </td>
              <td>{fmtMoney(S.company.cash)}</td>
              <td>{fmtMoney(valuation(S))}</td>
              <td>{S.company.brand.toFixed(0)}</td>
              <td>{S.products.filter((p) => p.status === 'sale').length}</td>
              <td>{S.products.length ? S.products[S.products.length - 1].name : '—'}</td>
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
                      {r.hist ? (
                        <span className="text-[11px]">
                          {Math.floor(r.enter || 0)}–{r.exit && r.exit < 9000 ? Math.floor(r.exit) : ''}
                        </span>
                      ) : null}{' '}
                      <RivalStatus S={S} id={r.id} />
                    </td>
                    <td>{r.dead ? '—' : fmtMoney(r.cash)}</td>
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
