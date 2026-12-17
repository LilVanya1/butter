import { useState } from 'react';
import { t } from '../../i18n/t';
import { fmtMoney, fmtPct, interestRate } from '../../sim';
import type { GameState } from '../../types/state';
import { useShell } from '../game/store';
import { dispatch } from '../game/engine';

export function advice(S:GameState) {
  const sale=S.products.filter(p=>p.status==='sale');
  const loss=sale.find(p=>p.price<p.unitCost);
  const empty=sale.find(p=>p.avgSales>0.5 && p.stock<p.avgSales);
  if (loss) return {text:t('briefLow',{name:loss.name}),tab:'products'};
  if (empty) return {text:t('briefStock',{name:empty.name}),tab:'products'};
  if (!sale.length) return S.projects.length ? {text:t('lesson1'),tab:'progress'} : {text:t('briefNoSale'),tab:'design'};
  return (S.months.at(-1)?.net ?? 0)>=0 ? {text:t('briefGain'),tab:'market'} : {text:t('briefLoss'),tab:'finance'};
}

export function Guide() {
  const {sh,bump}=useShell();
  const S=sh.S!;
  if (S.tutorial?.skipped || S.tutorial?.done || (!S.tutorial && S.day>=365*5)) return null;
  const step=Math.min(3,S.tutorial?.step??0);
  const tab=['design','progress','products','finance'][step];
  const reached=[!!S.projects.length||S.stats.cpusDeveloped>0,S.stats.cpusDeveloped>0,S.stats.cpusSold>0,S.months.some(m=>m.net>0)][step];
  const act=(action:'next'|'skip')=>{dispatch(S,{t:'tutorial',action});bump();};
  return <section className="card guide-panel flex flex-wrap items-center gap-3" data-testid="coach">
    <div>
      <b className="text-accent">{t('guide')} · {step+1}/4</b>
      <div className="flex gap-1 mt-1" aria-hidden>{[0,1,2,3].map(i=>
        <i key={i} className={'h-1 w-6 rounded '+(i<step||i===step&&reached?'bg-accent':'bg-line')}/>)}</div>
    </div>
    <div className="flex-1 min-w-[180px]">
      {reached && <strong className="text-good block">✓ {t('lessonDone')}</strong>}
      {t('lesson'+step)}
    </div>
    <button className="btn" onClick={()=>{sh.tab=tab;bump();}}>{t('tab_'+tab)} →</button>
    <button className={reached?'btn primary':'btn'} onClick={()=>act('next')}>{t('guideNext')}</button>
    <button className="btn ghost" onClick={()=>act('skip')}>{t('guideSkip')}</button>
  </section>;
}

export function Review() {
  const {sh,bump}=useShell('month');
  const S=sh.S!;
  const [range,setRange]=useState(12);
  const [selected,select]=useState<number>();
  const records=S.months.slice(-range);
  const last=records.at(-1);
  const record=records.find(m=>m.y*12+m.m===selected)??last;
  const max=Math.max(1,...records.map(m=>Math.abs(m.net)));
  const expense=Object.entries(record?.detail?.expense??{}).sort((a,b)=>b[1]-a[1])[0];
  const tail=S.months.slice(-3);
  const burn=-tail.reduce((sum,m)=>sum+m.net,0)/Math.max(1,tail.length);
  const tip=advice(S);
  return <details className="card review-panel" data-testid="review">
    <summary className="cursor-pointer font-bold">
      {t('brief')} {last && <span className={'num ml-2 '+(last.net<0?'text-bad':'text-good')}>{fmtMoney(last.net)}</span>}
    </summary>
    <div className="grid gap-4 mt-3 lg:grid-cols-2">
      {record?<div className="min-w-0">
        <div className="flex flex-wrap gap-2 justify-between items-center">
          <strong className="num">{record.y}/{String(record.m).padStart(2,'0')} · {t('briefNet')} {fmtMoney(record.net)}</strong>
          <select className="field" aria-label={t('briefRange')} value={range} onChange={e=>{setRange(+e.target.value);select(undefined);}}>
            {[6,12,24].map(n=><option key={n} value={n}>{t('briefMonths',{n})}</option>)}
          </select>
        </div>
        <div className="profit-chart" role="group" aria-label={t('briefNet')}>
          {records.map(m=>{
            const id=m.y*12+m.m;
            const label=m.y+'/'+m.m+' · '+fmtMoney(m.net);
            return <button key={id} title={label} aria-label={label} aria-pressed={record===m}
              onClick={()=>select(id)} onFocus={()=>select(id)}>
              <i className={m.net<0?'bg-bad':'bg-accent'} style={{[m.net<0?'top':'bottom']:'50%',height:Math.max(1,46*Math.abs(m.net)/max)+'%'}}/>
            </button>;
          })}
        </div>
        <div className="flex flex-wrap gap-x-4 text-ink2 num">
          <span>{t('monthIncome')} {fmtMoney(record.income)}</span>
          <span>{t('monthExpense')} {fmtMoney(record.expense)}</span>
        </div>
        {expense && expense[1]>0 && <p>{t('briefMain',{name:t('x_'+expense[0]),amount:fmtMoney(expense[1])})}</p>}
      </div>:<p>{t('briefWaiting')}</p>}
      <div className="flex flex-col items-start gap-2">
        <b className="text-accent">{t(S.setup?.dynamicMarket?'dynamicMarket':'tab_finance')}</b>
        <span>{t('briefRate',{rate:fmtPct(interestRate(S)*365)})}</span>
        {burn>0 && <span className="text-warn">{t('briefRunway',{n:tail.length,days:Math.max(0,Math.floor(S.company.cash*30/burn))})}</span>}
        <button className="text-left text-blue" onClick={()=>{sh.tab=tip.tab;bump();}}>{tip.text} →</button>
        <button className="btn mt-auto" onClick={()=>{dispatch(S,{t:'tutorial',action:'reset'});bump();}}>{t('lessonRestart')}</button>
      </div>
    </div>
  </details>;
}
