import { daysRemaining, fmtNum } from '../display';
import { Guide, Review } from './Review';
import { segShare, SEGMENTS } from '../../data/segments';
import { worldEventOf } from '../../data/world';
import { HEAT } from '../../data/economy';
import { t } from '../../i18n/t';
import { techName } from '../../i18n/names';
import { ERA_GOALS, goalMet, goalState, badges, boundToContract, fmtMoney, fmtPct, fmtPerf, frontier, frontierChip, gameYf, jobFrac, monthlyNet, rivalActive, score, valuation } from '../../sim';
import { getLang } from '../../i18n/lang';
import { frontierName } from '../../data/frontier';
import { Badge, Bar, Card, Empty, Kpi, RevBadge } from '../chrome/Kit';
import { Icon } from '../chrome/Icons';
import { useRef, useState } from 'react';
import { LogoEditor, initialLogo } from '../chrome/LogoEditor';
import { dispatch } from '../game/engine';
import { Logo } from '../chrome/Logo';
import { DonutChart } from '../charts/Charts';
import { Spark } from '../charts/Spark';
import { colorOf } from '../color';
import { useShell } from '../game/store';
import { Achievements } from '../game/Achievements';
import { goalReward } from '../../i18n/news';
import type { GameState, Product } from '../../types/state';

export function OverviewTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const c = S.company;
  const yf = gameYf(S);
  const sale = S.products.filter((p) => p.status === 'sale');
  const alerts = alertList(S);
  const attention:[string,string][]=[];
  for(const x of S.seriesPlan??[]) if(!x.done && x.date-S.day<=180) attention.push(['products',t('planSeries')+' · '+x.name+' · '+daysRemaining(x.date-S.day)]);
  for(const p of sale){
    if(p.eolPlan!==undefined && p.eolPlan-S.day<=90) attention.push(['products',p.name+' · '+t(p.eolPlan<=S.day?'lifeWait':'lifeEnd')]);
    if(p.avgSales>0 && p.stock<p.avgSales) attention.push(['products',p.name+' · '+t(p.prodLines?'lowStock':'noCapacity')]);
  }
  for(const c of S.contracts?.active??[]) if(c.status==='active'&&c.unitsDelivered<c.unitsTotal && c.endDay-S.day<=90) attention.push(['contracts',c.clientName+' · '+daysRemaining(c.endDay-S.day)]);
  const best = sale.filter(p=>!p.retailHold && (p.dayUnits ?? 0)>0)
    .sort((a, b) => (b.dayUnits ?? 0) - (a.dayUnits ?? 0))[0];
  const tot: Record<string, number> = {};
  SEGMENTS.forEach((seg) => {
    const s = S.lastShares[seg.id] || {};
    const shW = segShare(seg.id, yf);
    Object.keys(s).forEach((k) => { tot[k] = (tot[k] || 0) + s[k] * shW; });
  });
  const items = ['you', ...S.rivals.filter(rivalActive).map((r) => r.id)].map((id) => ({
    label: id === 'you' ? t('you') : S.rivals.find((r) => r.id === id)?.name || id,
    color: colorOf(S, id),
    value: tot[id] || 0,
  }));
  const fr = frontier(yf);
  const ourBest = sale.length ? Math.max(...sale.map((p) => p.perf)) : 0;
  const hist = S.history.slice(-36);
  const go = (tab: string) => { sh.tab = tab; bump(); };
  return (
    <div className="flex flex-col gap-3" data-testid="overview-tab">
      <Guide />
      <section className="card mb-0 flex flex-wrap gap-4 items-center">
        <div className="flex gap-3 items-center min-w-[260px]">
          <Identity />
          <div className="min-w-0">
            <h1 className="text-[20px] font-bold m-0 truncate">{c.name}</h1>
            <p className="text-muted m-0 text-[12px]">{c.founder} · {t('fnd_' + (c.trait || 'classic'))} · {t(S.difficulty)} · {t('founded')} 1971</p>
            <div className="flex items-center gap-2 w-[220px] text-[12px]" data-tip={t('brandLevel')}>
              <Icon name="marketing" size={14} className="text-muted" />
              <Bar frac={c.brand / 100} /> <b className="num">{c.brand.toFixed(0)}</b>
            </div>
          </div>
        </div>
        <div className="flex-1 grid gap-2 min-w-0" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))' }}>
          <Kpi label={t('score')} value={fmtNum(score(S))} sub={<Spark data={hist.map((h) => h.score)} color="#a78bfa" h={18} />} />
          <Kpi label={t('valuation')} value={fmtMoney(valuation(S))} sub={<Spark data={hist.map((h) => h.val)} color="#22c3a6" h={18} />} />
          <Kpi label={t('cash')} value={fmtMoney(c.cash)} tone={c.cash < 0 ? 'neg' : 'pos'} sub={<Spark data={hist.map((h) => h.cash)} color="#3ddc84" h={18} />} />
          <Kpi label={t('marketShare')} value={fmtPct(tot.you || 0)} tone="pos" />
          <Kpi label={t('cpusSold')} value={fmtNum(S.stats.cpusSold)} />
          <Kpi
            label={t('frontierPerf')}
            value={fmtPerf(fr)}
            tone={ourBest && ourBest < fr * 0.35 ? 'warn' : undefined}
            sub={frontierName(frontierChip(yf), getLang()) + (ourBest ? ' · ' + t('you') + ' ' + fmtPct(ourBest / fr) : '')}
          />
        </div>
      </section>

      {S.setup?.dynamicMarket && <Review />}
      {yf < ERA_GOALS[ERA_GOALS.length - 1].by + 1 ? <EraGoals S={S} yf={yf} /> : null}

      <div className="grid lg:grid-cols-3 gap-3">
        <Card title={t('attention')} className="mb-0">
          {attention.map(([tab,text],i)=><button key={i} className="block text-left text-warn py-1" onClick={()=>{if(tab==='products'){sh.prodView='series';sh.prodFilter='all';sh.prodSearch='';sh.prodSeriesFilter='all';} go(tab);}}>{text} →</button>)}
          {alerts.length || attention.length ? (
            <ul className="list-none p-0 m-0 flex flex-col gap-1">
              {alerts.map((a, i) => (
                <li key={i} className={'flex gap-2 items-start px-2.5 py-1.5 rounded-md border-l-[3px] text-[12px] ' + (a[0] === 'bad' ? 'border-bad bg-bad-tint/70' : 'border-warn bg-warn-tint/60')}>
                  <Icon name="alert" size={14} className={a[0] === 'bad' ? 'text-bad mt-0.5' : 'text-warn mt-0.5'} />
                  <button className="text-left" onClick={()=>go(a[1]===t('al_noproduct')?'design':S.company.cash<0?'finance':'products')}>{a[1]} →</button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-good m-0">{t('ov_allClear')}</p>
          )}
        </Card>
        <Card title={t('activeProjects')} className="mb-0" right={<button className="btn sm ghost" onClick={() => go('progress')}>→</button>}>
          {S.projects.map((p) => (
            <Line key={p.id} icon="design" name={p.name} frac={p.progress / p.days} />
          ))}
          {S.researching.map((r) => (
            <Line key={r.cat + r.id} icon="research" name={techName(r.cat, r.id)} frac={Math.min(0.99, jobFrac(r))} violet />
          ))}
          {!S.projects.length && !S.researching.length ? <Empty>{t('none')}</Empty> : null}
        </Card>
        <Card title={t('bestProduct')} className="mb-0" right={best ? <button className="btn sm ghost" onClick={() => go('products')}>→</button> : null}>
          {best ? (
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <b className="text-blue text-[15px]" data-testid="retail-leader">{best.name}</b> <RevBadge rev={best.rev} /> <Badges S={S} p={best} />
              </div>
              <div className="grid grid-cols-3 gap-2 mt-2">
                <Kpi sm label={t('perf')} value={fmtPerf(best.perf)} />
                <Kpi sm label={t('price')} value={fmtMoney(best.price)} />
                <Kpi sm label={t('salesDay')} value={fmtNum(best.dayUnits ?? 0)} />
              </div>
            </div>
          ) : (
            <Empty>{t('none')}</Empty>
          )}
        </Card>
      </div>

      <div className="grid lg:grid-cols-[1fr_1fr] gap-3">
        <Card title={t('marketShare')} className="mb-0">
          <div className="relative">
            <DonutChart items={items} empty={t('noData')} />
            {c.logo.mode && tot.you>0 && <span className="absolute -translate-x-1/2 -translate-y-1/2 top-1/2 pointer-events-none"
              style={{left:'min(72.5%, calc(50% + 75px))'}}><Logo logo={c.logo} size={42}/></span>}
          </div>
        </Card>
        <Card title={t('worldEvents')} className="mb-0">
          {S.events.length ? (
            <ul className="list-none p-0 m-0 flex flex-col gap-1">
              {S.events.map((e, i) => (
                <li key={i} className="row text-[12px]">
                  <span>● {e.x ? t('x86ev_' + e.x) : worldEventOf(e)?.[getLang() === 'en' ? 'en' : 'ru'] || ''}</span>
                  <span className="num text-muted">{Math.ceil((e.until - S.day) / 30)} {getLang() === 'en' ? 'mo' : 'мес.'}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>{t('none')}</Empty>
          )}
        </Card>
      </div>
      {!S.setup?.dynamicMarket && <Review />}
      <Achievements S={S} />
    </div>
  );
}

function Line({ icon, name, frac, violet }: { icon: string; name: string; frac: number; violet?: boolean }) {
  return (
    <div className="flex items-center gap-2 my-1 text-[12px]">
      <Icon name={icon} size={14} className={violet ? 'text-violet' : 'text-accent'} />
      <b className="w-[120px] truncate font-medium">{name}</b>
      <Bar frac={frac} tone={violet ? 'violet' : undefined} />
      <span className="num w-9 text-right">{Math.floor(frac * 100)}%</span>
    </div>
  );
}

export function alertList(S: GameState): [string, string][] {
  const a: [string, string][] = [];
  if (S.company.cash < 0) a.push(['bad', t('al_negative', { d: 60 - S.negDays })]);
  const net = monthlyNet(S);
  if (S.months.length && net < 0) a.push(['warn', t('al_loss', { v: fmtMoney(-net) })]);
  const sale = S.products.filter((p) => p.status === 'sale');
  // T-28 (audit 058 #18): a chip shipped to a contract customer is a product too
  const shipping = S.products.some((p) => p.status !== 'disc' && p.status !== 'recalled' && boundToContract(S, p.id));
  if (!sale.length && !S.projects.length && !shipping) a.push(['warn', t('al_noproduct')]);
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

const BADGE_TONE: Record<string, string> = {
  sale: 'good', contract: 'violet', contract_retail: 'violet', contract_only: 'violet', disc: 'muted', oos: 'warn', classic: 'blue', legendary: 'warn', recalled: 'bad', hot2: 'bad', hot3: 'bad',
};
export function Badges({ S, p }: { S: GameState; p: Product }) {
  return (
    <>
      {badges(S, p).map((b) => (
        <Badge key={b} tone={BADGE_TONE[b] || 'warn'}>
          {t('b_' + b)}
        </Badge>
      ))}
    </>
  );
}

/** T-28 (audit 058 #10): early-era goals with deadline, status and reward. */
function EraGoals({ S, yf }: { S: GameState; yf: number }) {
  return (
    <Card title={t('goal_title')} className="mb-0" tip={t('goal_tip')}>
      <ul className="m-0 p-0 list-none grid gap-1.5" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }} data-testid="era-goals">
        {ERA_GOALS.map((g) => {
          const st = goalState(S, g);
          const ready = st === 'open' && goalMet(S, g);
          const tone = st === 'done' ? 'text-pos' : st === 'missed' ? 'text-muted line-through' : 'text-ink';
          const mark = st === 'done' ? '✓' : st === 'missed' ? '✗' : ready ? '…' : '○';
          return (
            <li key={g.id} className={'text-[12px] ' + tone} data-testid={'goal-' + g.id} data-state={st}>
              <b className="mr-1">{mark}</b>{t('goal_' + g.id)}
              <div className="text-muted text-[11px]">
                {st === 'open' ? t('goal_by', { y: Math.floor(g.by) - 1, left: Math.max(0, Math.ceil((g.by - yf) * 12)) }) + ' · ' : ''}
                {goalReward(g.reward.cash || 0, g.reward.brand || 0)}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Identity(){
  const {sh,bump}=useShell();
  const S=sh.S!;
  const c=S.company;
  const en=getLang()==='en';
  const title=en?'Rebrand':'Ребрендинг';
  const dialog=useRef<HTMLDialogElement>(null);
  const [draft,setDraft]=useState<typeof c.logo | null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const paused=useRef(true);
  return <>
    <button className="cursor-pointer text-center hover:text-accent" data-testid="rebrand" title={title}
      onClick={()=>{
        setDraft(c.logo.mode?{...c.logo}:initialLogo(c.name));
        setError(false);
        paused.current=sh.paused;
        sh.paused=true;
        dialog.current?.showModal();
        bump();
      }}>
      <Logo logo={c.logo} size={52} letter={c.name[0]}/>
      <span className="block text-xs text-accent">{title}</span>
    </button>
    <dialog ref={dialog} className="card m-auto w-[min(94vw,660px)] max-h-[92vh] overflow-auto p-5 text-inherit backdrop:bg-black/75"
      aria-label={title} onClose={()=>{sh.paused=paused.current;setDraft(null);bump()}} onCancel={e=>{if(busy)e.preventDefault()}}>
      <h2>{title} · {c.name}</h2>
      {draft&&<LogoEditor value={draft} name={c.name} onChange={setDraft} onBusy={setBusy}/>}
      {error&&<p role="alert">{en?'Check logo settings':'Проверьте параметры эмблемы'}</p>}
      <div className="flex items-center justify-end mt-4 gap-3">
        <button className="btn" disabled={busy} onClick={()=>dialog.current?.close()}>{en?'Cancel':'Отмена'}</button>
        <button className="btn primary" data-testid="rebrand-save" disabled={busy} onClick={()=>{
          if(!draft||!dispatch(S,{t:'brand.logo',logo:draft}).ok){setError(true);return}
          dialog.current?.close();
        }}>{en?'Apply logo':'Применить эмблему'}</button>
      </div>
    </dialog>
  </>;
}
