import { useState } from 'react';
import { t } from '../../i18n/t';
import { fmtMoney } from '../../sim';
import { futureDay, LAST_DAY, SCORING_DAY } from '../../sim/calendar';
import { MAX_CHIP_PRICE, validPrice } from '../../sim/products/limits';
import { gradeMix, minGradeFreq } from '../../sim/production/grades';
import { fmtFreq, fmtPct } from '../../sim';
import { stage } from '../../sim/products/lifecycle';
import type { Product } from '../../types/state';
import { dispatch } from '../game/engine';
import { useShell } from '../game/store';

const epoch=Date.UTC(1971,0,1);
export const isoDay=(day:number)=>new Date(epoch+86400000*day).toISOString().slice(0,10);
export const dayFromDate=(date:string)=>(Date.parse(date)-epoch)/86400000;

export function ScoringNote({day, entry = false}:{day:number; entry?:boolean}) {
  const { sh } = useShell();
  if (sh.S?.endless) return null;
  return <>
    {!entry && <span className="text-muted text-xs">{t('planScoring', {date: isoDay(SCORING_DAY)})}</span>}
    {day > SCORING_DAY && <span className="text-warn text-xs ml-2">{t('planAfterScore')}</span>}
  </>;
}

export function Schedule({p}:{p:Product}){
  const {sh,bump}=useShell();
  const S=sh.S!;
  const [freq,setFreq]=useState('');
  const [error,setError]=useState(false);
  const family=S.products.filter(x=>(x.id===(p.gradeOf??p.id)||x.gradeOf===(p.gradeOf??p.id)) && (x.status==='sale'||x.status==='contract'));
  const mix=family.length?gradeMix(S,family):[];
  const [date,setDate]=useState(isoDay(Math.min(S.day+90, S.endless ? LAST_DAY : SCORING_DAY)));
  const [price,setPrice]=useState(String(p.price));
  const day=dayFromDate(date);
  const send=(day:number,price?:number,remove=false)=>{
    dispatch(S,{t:'schedule',pid:p.id,day,price,remove});
    bump();
  };
  const units=p.monthlyUnits??[];
  const peak=Math.max(1,...units);
  return <section className="mb-3">
    <strong>{t('life_'+stage(p))}</strong>
    {units.length>0 && <svg viewBox="0 0 640 96" className="w-full" role="img" aria-label={t('p_sold')}>
      {units.map((u,i)=><rect key={i} x={640*i/units.length} width={638/units.length} y={96-94*u/peak} height={94*u/peak} fill={u===peak?'#22c3a6':'#4ea1ff'}><title>{u}</title></rect>)}
    </svg>}
    {p.status==='sale' && <>
      <details className="my-3">
        <summary className="cursor-pointer">{t('gradeTitle')} · {fmtPct(p.yield)}</summary>
        {family.map((x,i)=><div className="num py-1" key={x.id}>{x.name} · {fmtFreq(x.spec.freq)} · {fmtPct(mix[i])} · {fmtMoney(x.price)}</div>)}
        {p.gradeOf===undefined && p.contractId===undefined && <div className="flex flex-wrap gap-2">
          <input type="number" step="any" min={minGradeFreq(p.spec.freq)} max={p.spec.freq} className="field" placeholder="MHz" aria-label="MHz" value={freq} onChange={e=>setFreq(e.target.value)}/>
          <input type="number" step=".01" min=".01" max={MAX_CHIP_PRICE} className="field" aria-label={t('lifeCost')} value={price} onChange={e=>setPrice(e.target.value)}/>
          <button className="btn" onClick={()=>{
            const r=dispatch(S,{t:'grade',pid:p.id,freq:+freq,price:+price});
            setError(!r.ok);
            if(r.ok) setFreq('');
            bump();
          }}>{t('gradeAdd')}</button>
          {error && <span role="alert">{t('gradeErr',{min:minGradeFreq(p.spec.freq),max:MAX_CHIP_PRICE})}</span>}
        </div>}
      </details>
      <h3 className="my-2">{t('lifePlan')}</h3>
      <ScoringNote day={day} />
      <div className="flex flex-wrap gap-2">
        <input aria-label={t('lifeDay')} type="date" className="field" min={isoDay(S.day+1)} max={isoDay(LAST_DAY)} value={date} onChange={e=>setDate(e.target.value)}/>
        <input aria-label={t('lifeCost')} className="field" type="number" step=".01" min=".01" max={MAX_CHIP_PRICE} value={price} onChange={e=>setPrice(e.target.value)}/>
        <button className="btn" disabled={!(futureDay(day,S.day) && validPrice(+price))} onClick={()=>send(day,+price)}>{t('lifePrice')}</button>
        <button className="btn" disabled={!futureDay(day,S.day)} onClick={()=>send(day)}>{t('lifeEnd')}</button>
      </div>
      {p.pricePlan?.map(x=><div key={x.day}>{isoDay(x.day)} · {fmtMoney(x.price)} <ScoringNote day={x.day} entry /> <button aria-label={t('lifeRemove')} onClick={()=>send(x.day,x.price,true)}>×</button></div>)}
      {p.eolPlan!==undefined && <div>{isoDay(p.eolPlan)} · {t(p.eolPlan<=S.day?'lifeWait':'lifeEnd')} <ScoringNote day={p.eolPlan} entry /> <button aria-label={t('lifeRemove')} onClick={()=>send(p.eolPlan!,undefined,true)}>×</button></div>}
    </>}
  </section>;
}
