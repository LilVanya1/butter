import { HIST_CHIPS } from '../../data/history/chips';
import { fmtKB } from '../../sim/format';
import { getLang } from '../../i18n/lang';
import { t } from '../../i18n/t';
import { fmtMoney, fmtNum, fmtPerf, histStats, rivalActive } from '../../sim';
import type { GameState } from '../../types/state';
import { Card } from '../chrome/Kit';

export function Lineups({ S }: { S: GameState }) {
  const rows = S.rivals
    .filter(rivalActive)
    .flatMap((r) => r.products.filter((q) => q.hist !== undefined && HIST_CHIPS[q.hist]).map((q) => ({ r, q, c: HIST_CHIPS[q.hist!] })))
    .sort((a, b) => b.q.perf - a.q.perf);
  return (
    <Card title={t('lineups')}>
      <p className="text-muted text-[11px]">{t('lineupsNote')}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-[11px] whitespace-nowrap">
          <thead>
            <tr>
              {[
                t('product'),
                t('vendor'),
                t('yearCol'),
                t('nodeCol'),
                t('transCol'),
                t('dieCol'),
                t('clockCol'),
                t('coresCol'),
                t('cacheCol'),
                'TDP',
                t('priceCol'),
                t('performance'),
              ].map((h) => (
                <th key={h} className="text-left text-muted">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((x) => {
                const c = x.c;
                const en = getLang() === 'en';
                const st = histStats(c);
                const node = c.nm >= 1000 ? c.nm / 1000 + (en ? ' µm' : ' мкм') : c.nm + (en ? ' nm' : ' нм');
                const clock =
                  c.mhz >= 1000 ? (c.mhz / 1000).toFixed(2).replace(/\.?0+$/, '') + (en ? ' GHz' : ' ГГц') : c.mhz + (en ? ' MHz' : ' МГц');
                const cache =
                  [c.l1 ? 'L1 ' + fmtKB(c.l1) : '', c.l2 ? 'L2 ' + fmtKB(c.l2) : '', c.l3 ? 'L3 ' + fmtKB(c.l3) : ''].filter(Boolean).join(' · ') ||
                  '—';
                return (
                  <tr key={c.idx}>
                    <td>
                      <b>{x.q.name}</b>
                      {c.flags.includes('p') || c.flags.includes('s') ? '*' : ''}
                    </td>
                    <td>{x.r.name}</td>
                    <td>{c.y}</td>
                    <td>{node}</td>
                    <td>{c.T ? fmtNum(c.T) : '≈' + fmtNum(st.T)}</td>
                    <td>{c.die ? c.die + ' mm²' : '≈' + Math.round(st.die) + ' mm²'}</td>
                    <td>{clock}</td>
                    <td>
                      {c.cores}/{c.thr}
                    </td>
                    <td>{cache}</td>
                    <td>{c.tdp} W</td>
                    <td>
                      {fmtMoney(x.q.launchPrice || x.q.price)} → {fmtMoney(x.q.price)}
                    </td>
                    <td>{fmtPerf(x.q.perf)}</td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td className="text-muted">{t('none')}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
