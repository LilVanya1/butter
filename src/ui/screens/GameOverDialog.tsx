import { fmtDate, fmtNum } from '../display';
import { t } from '../../i18n/t';
import { companyName } from '../../i18n/names';
import { fmtMoney, rivalActive, rivalValuation, score, valuation } from '../../sim';
import { dispatch } from '../game/engine';
import { colorOf } from '../color';
import { Kpi, Kpis } from '../chrome/Kit';
import { useShell } from '../game/store';

export function GameOverDialog() {
  const { sh, bump } = useShell();
  const S = sh.S;
  if (!S?.gameOver) return null;
  const go = S.gameOver;
  const days = S.outflows?.filter(row => row.day > S.day - 60) ?? [];
  const totals: Record<string, number> = {};
  for (const row of days) {
    for (const [k,v] of Object.entries(row.amounts)) totals[k] = (totals[k] || 0) + v;
  }
  const biggest = Object.entries(totals).sort((a,b) => b[1] - a[1]).slice(0,3);
  const ranking = [{ id: 'you', v: valuation(S) }, ...S.rivals.filter(rivalActive).map((r) => ({ id: r.id, v: r.dead ? 0 : rivalValuation(S, r) }))];
  ranking.sort((a, b) => b.v - a.v);
  const pos = 1 + ranking.findIndex((x) => x.id === 'you');
  const grade =
    go.reason === 'bankrupt'
      ? 'F'
      : pos === 1
        ? ranking[0].v > 3 * (ranking[1] ? ranking[1].v : 0)
          ? 'S'
          : 'A'
        : pos === 2
          ? 'B'
          : pos === 3
            ? 'C'
            : 'D';
  const cells: [string, string][] = [
    [t('date2'), fmtDate(S.day)],
    [t('valuation'), fmtMoney(valuation(S))],
    [t('finalRank'), pos + ' / ' + ranking.length],
    [t('score'), fmtNum(score(S))],
    [t('cpusDeveloped'), String(S.stats.cpusDeveloped)],
    [t('cpusSold'), fmtNum(S.stats.cpusSold)],
    [t('totalRevenue'), fmtMoney(S.stats.totalRevenue)],
    [t('peakCash'), fmtMoney(S.stats.peakCash)],
    [t('grade'), grade],
  ];
  return (
    <div className="fixed inset-0 bg-black/70 z-40 flex items-center justify-center p-5" data-testid="gameover-dialog">
      <div className="card w-full max-w-[720px] max-h-[90vh] overflow-y-auto mb-0">
        <h2 className={go.reason === 'bankrupt' ? 'text-bad' : 'text-accent'}>{go.reason === 'bankrupt' ? t('bankrupt') : t('gameOver')}</h2>
        <p>{go.reason === 'bankrupt' ? t('bankruptText', { name: S.company.name }) : t('endText', { name: S.company.name })}</p>
        {go.reason === 'bankrupt' && biggest.length > 0 && (
          <section className="mb-3" data-testid="bankruptcy-outflows">
            <h3>{t('biggestOutflows', { n: S.day - days[0].day + 1 })}</h3>
            {biggest.map(([key, amount]) => (
              <div key={key} className="flex justify-between gap-3 text-sm">
                <span>{t('x_' + key)}</span><b className="num text-bad">{fmtMoney(amount)}</b>
              </div>
            ))}
          </section>
        )}
        <Kpis>
          {cells.map(([k, v]) => (
            <Kpi key={k} label={k} value={v} />
          ))}
        </Kpis>
        <table className="tbl">
          <tbody>
            {ranking.map((r, i) => (
              <tr key={r.id} className={r.id === 'you' ? 'bg-accent/10' : ''}>
                <td>{i + 1}</td>
                <td>
                  <i className="inline-block w-2 h-2 rounded-full mr-1" style={{ background: colorOf(S, r.id) }} />
                  {companyName(S, r.id)}
                </td>
                <td>{fmtMoney(r.v)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex justify-end gap-2 mt-3">
          {go.reason === 'end' ? (
            <button
              className="btn"
              onClick={() => {
                dispatch(S, { t: 'endless' });
                sh.modal = null;
                sh.block = false;
                sh.paused = false;
                bump();
              }}
            >
              {t('keepPlaying')}
            </button>
          ) : null}
          <button
            className="btn"
            onClick={() => {
              sh.modal = 'saves';
              sh.block = false;
              bump();
            }}
          >
            {t('loadGame')}
          </button>
          <button
            className="btn primary"
            onClick={() => {
              sh.S = null;
              sh.screen = 'menu';
              sh.modal = null;
              sh.block = false;
              bump();
            }}
          >
            {t('toMenu')}
          </button>
        </div>
      </div>
    </div>
  );
}
