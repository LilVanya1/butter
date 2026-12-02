import { segShare, SEGMENTS } from '../../data/segments';
import { worldEventOf } from '../../data/world';
import { HEAT } from '../../data/economy';
import { t } from '../../i18n/t';
import { techName } from '../../i18n/names';
import { badges, fmtDate, fmtMoney, fmtNum, fmtPerf, frontier, frontierChip, gameYf, monthlyNet, rivalActive, score, valuation } from '../../sim';
import { getLang } from '../../i18n/lang';
import { frontierName } from '../../data/frontier';
import { newsText } from '../../i18n/news';
import { Bar, Card, Kpi, Kpis } from '../chrome/Kit';
import { Logo } from '../chrome/Logo';
import { DonutChart } from '../charts/Charts';
import { colorOf } from '../color';
import { useShell } from '../game/store';
import { Achievements } from '../game/Achievements';

export function OverviewTab() {
  const { sh } = useShell();
  const S = sh.S!;
  const c = S.company;
  const net = monthlyNet(S);
  const sale = S.products.filter((p) => p.status === 'sale');
  const alerts = alertList(S);
  const best = sale.slice().sort((a, b) => b.avgSales * b.price - a.avgSales * a.price)[0];
  const tot: Record<string, number> = {};
  const yf = gameYf(S);
  SEGMENTS.forEach((seg) => {
    const s = S.lastShares[seg.id] || {};
    const shW = segShare(seg.id, yf);
    Object.keys(s).forEach((k) => {
      tot[k] = (tot[k] || 0) + s[k] * shW;
    });
  });
  const items = ['you', ...S.rivals.filter(rivalActive).map((r) => r.id)].map((id) => ({
    label: id === 'you' ? t('you') : rname(S, id),
    color: colorOf(S, id),
    value: tot[id] || 0,
  }));
  return (
    <>
      <div className="grid lg:grid-cols-2 gap-3">
        <Card>
          <div className="flex gap-3 items-center">
            <Logo logo={c.logo} size={64} letter={c.name[0]} />
            <div>
              <h1 className="text-[22px] m-0">{c.name}</h1>
              <p className="text-muted m-0">
                {c.founder} · {t(S.difficulty)} · {t('founded')} 1971
              </p>
              <div className="flex items-center gap-2 max-w-[360px]">
                {t('brandLevel')}: <b>{c.brand.toFixed(0)}/100</b> <Bar frac={c.brand / 100} />
              </div>
            </div>
          </div>
          <Kpis>
            <Kpi label={t('cash')} value={fmtMoney(c.cash)} tone={c.cash < 0 ? 'neg' : undefined} />
            <Kpi label={t('monthlyNet')} value={fmtMoney(net)} tone={net < 0 ? 'neg' : 'pos'} />
            <Kpi label={t('valuation')} value={fmtMoney(valuation(S))} />
            <Kpi label={t('score')} value={fmtNum(score(S))} />
            <Kpi label={t('cpusSold')} value={fmtNum(S.stats.cpusSold)} />
            <Kpi
              label={t('frontierPerf')}
              value={
                <>
                  {fmtPerf(frontier(gameYf(S)))}{' '}
                  <small className="block text-muted text-[10px] font-normal">{frontierName(frontierChip(gameYf(S)), getLang())}</small>
                </>
              }
            />
          </Kpis>
        </Card>
        <Card title={t('alerts')}>
          {alerts.length ? (
            <ul className="list-none p-0 m-0">
              {alerts.map((a, i) => (
                <li
                  key={i}
                  className={'px-2.5 py-1.5 mb-1 rounded border-l-[3px] ' + (a[0] === 'bad' ? 'border-bad bg-bad/10' : 'border-warn bg-warn/10')}
                >
                  {a[1]}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">{t('noAlerts')}</p>
          )}
        </Card>
      </div>
      <div className="grid lg:grid-cols-3 gap-3">
        <Card title={t('activeProjects')}>
          {S.projects.map((p) => (
            <div key={p.id} className="flex items-center gap-2 my-1">
              <b className="min-w-[110px]">{p.name}</b>
              <Bar frac={p.progress / p.days} />
              <span>{Math.floor((p.progress / p.days) * 100)}%</span>
            </div>
          ))}
          {S.researching.map((r) => (
            <div key={r.cat + r.id} className="flex items-center gap-2 my-1">
              <b className="min-w-[110px]">{techName(r.cat, r.id)}</b>
              <Bar frac={r.progress / r.days} tone="violet" />
              <span>{Math.min(99, Math.floor((r.progress / r.days) * 100))}%</span>
            </div>
          ))}
          {!S.projects.length && !S.researching.length ? <p className="text-muted">{t('none')}</p> : null}
        </Card>
        <Card title={t('bestProduct')}>
          {best ? (
            <div>
              <b className="text-blue">{best.name}</b> <Badges S={S} p={best} />
              <p className="text-muted">
                {fmtPerf(best.perf)} · {fmtMoney(best.price)} · {t('salesDay')}: {fmtNum(best.avgSales)}
              </p>
            </div>
          ) : (
            <p className="text-muted">{t('none')}</p>
          )}
        </Card>
        <Card title={t('marketShare')}>
          <DonutChart items={items} empty={t('noData')} />
        </Card>
      </div>
      {S.events.length ? (
        <Card title={t('worldEvents')}>
          <ul className="pl-4">
            {S.events.map((e, i) => (
              <li key={i}>
                {e.x ? t('x86ev_' + e.x) : (worldEventOf(e)?.[getLang() === 'en' ? 'en' : 'ru'] || '')}{' '}
                <span className="text-muted">
                  ({Math.ceil((e.until - S.day) / 30)} {getLang() === 'en' ? 'mo' : 'мес.'})
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      <Card title={t('recentNews')}>
        <ul className="list-none p-0 m-0 text-xs">
          {S.news.slice(0, 8).map((n, i) => (
            <li key={i} className="py-1 border-b border-line/50">
              <span className="text-muted font-mono mr-1.5">{fmtDate(n.day)}</span>
              {newsText(S, n)}
            </li>
          ))}
        </ul>
      </Card>
      <Achievements S={S} />
    </>
  );
}

function rname(S: NonNullable<ReturnType<typeof useShell>['sh']['S']>, id: string) {
  return S.rivals.find((r) => r.id === id)?.name || id;
}

function alertList(S: NonNullable<ReturnType<typeof useShell>['sh']['S']>): [string, string][] {
  const a: [string, string][] = [];
  if (S.company.cash < 0) a.push(['bad', t('al_negative', { d: 60 - S.negDays })]);
  const net = monthlyNet(S);
  if (S.months.length && net < 0) a.push(['warn', t('al_loss', { v: fmtMoney(-net) })]);
  const sale = S.products.filter((p) => p.status === 'sale');
  if (!sale.length && !S.projects.length) a.push(['warn', t('al_noproduct')]);
  sale.forEach((p) => {
    if (p.invWarn) a.push(['warn', t('al_inv', { name: p.name })]);
    if (p.temp >= HEAT.l1) a.push([p.temp >= HEAT.l3 ? 'bad' : 'warn', t('al_hot', { name: p.name, t: Math.round(p.temp) })]);
  });
  const used = S.fab.used || 0;
  if (sale.length && used >= S.fab.lines * 0.98 && sale.some((p) => p.stock < p.avgSales * 10)) a.push(['warn', t('al_full')]);
  if (sale.length) {
    const best = Math.max(...sale.map((p) => p.perf));
    const fr = frontier(gameYf(S));
    if (best < fr * 0.35) a.push(['warn', t('al_old', { x: (fr / best).toFixed(1) })]);
  }
  return a;
}

export function Badges({
  S,
  p,
}: {
  S: NonNullable<ReturnType<typeof useShell>['sh']['S']>;
  p: NonNullable<ReturnType<typeof useShell>['sh']['S']>['products'][number];
}) {
  return (
    <>
      {badges(S, p).map((b) => (
        <span key={b} className={'text-[10px] font-semibold px-1.5 rounded ' + badgeCls(b)}>
          {t('b_' + b)}
        </span>
      ))}
    </>
  );
}

function badgeCls(b: string) {
  if (b === 'sale') return 'bg-[#12402c] text-[#7ef0b0]';
  if (b === 'contract') return 'bg-[#2c214a] text-[#c7b3ff]';
  if (b === 'disc') return 'bg-[#2b3242] text-[#aab4c6]';
  if (b === 'oos') return 'bg-[#4a3510] text-[#ffcf70]';
  if (b === 'classic') return 'bg-[#12304a] text-[#8fd0ff]';
  if (b === 'legendary') return 'bg-[#5a4210] text-[#ffe39a]';
  if (b === 'recalled' || b === 'hot2' || b === 'hot3') return 'bg-[#4a1418] text-[#ff9c9c]';
  return 'bg-[#3d2f10] text-[#ffcf70]';
}
