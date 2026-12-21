import { useState } from 'react';
import { NODES } from '../../data/nodes';
import { techName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { defaultSpec,fmtFreq } from '../../sim';
import { LAST_DAY } from '../../sim/calendar';
import { daysRemaining } from '../display';
import { fail, useShell } from '../game/store';
import { dispatch } from '../game/engine';
import { dayFromDate,isoDay,ScoringNote } from './Schedule';

export function SeriesPlan({id,archived}:{id:number;archived:boolean}){
  const {sh,bump}=useShell();
  const S=sh.S!;
  const [date, setDate] = useState('');
  const items = (S.seriesPlan ?? []).filter(x=>x.seriesId===id).sort((a,b)=>a.date-b.date);
  if (archived && !items.length) return null;
  return <details className="pb-2">
    <summary className="cursor-pointer text-blue">{t('planSeries')}</summary>
    {items.map(x=>
      <div key={x.id} className="py-2 border-b border-line">
        {isoDay(x.date)} · {x.name} {x.node} {x.targetMhz && fmtFreq(x.targetMhz)} {x.note}
        <ScoringNote day={x.date} entry />
        {x.done?' ✓':<span className={x.date<S.day?'text-warn':'text-ink2'}> · {daysRemaining(x.date-S.day)}</span>}
        {!x.done && !archived && <button className="btn ml-2" onClick={()=>{
          const draft=defaultSpec(S);
          sh.draft={...draft,name:x.name,seriesId:id,node:x.node||draft.node,freq:x.targetMhz??draft.freq};
          sh.draftAutoName=false;
          sh.tab='design';
          bump();
        }}>{t('tab_design')}</button>}
        <button className="btn danger ml-2" aria-label={t('removeMilestone')+' · '+x.name}
          onClick={()=>fail(sh,dispatch(S,{t:'roadmap.remove',id:x.id}),bump)}>{t('removeMilestone')}</button>
      </div>)}
    {!archived && <form className="flex flex-wrap gap-2 mt-2" onSubmit={e=>{
      e.preventDefault();
      const f=new FormData(e.currentTarget);
      const val=(k:string)=>String(f.get(k)||'').trim();
      const r=dispatch(S,{t:'roadmap',seriesId:id,name:val('name'),date:dayFromDate(val('date')),node:val('node')||undefined,targetMhz:val('freq') ? Number(val('freq')) : undefined,note:val('note')});
      if(r.ok) { e.currentTarget.reset(); setDate(''); }
      fail(sh,r,bump);
    }}>
      <div className="w-full"><ScoringNote day={dayFromDate(date)} /></div>
      <input className="field" aria-label={t('lifeDay')} type="date" name="date" value={date} onChange={e=>setDate(e.target.value)} min={isoDay(S.day+1)} max={isoDay(LAST_DAY)} required/>
      <input className="field" aria-label={t('planModel')} placeholder={t('planModel')} name="name" maxLength={32} required/>
      <select className="field" aria-label={t('pv_node')} name="node">
        <option value="">{t('pv_node')}</option>
        {NODES.filter(n=>S.rnd?.done['node:'+n.id]!==undefined||n.id===defaultSpec(S).node).map(n=><option key={n.id} value={n.id}>{techName('node',n.id)}</option>)}
      </select>
      <input className="field" aria-label="MHz" name="freq" type="number" step="any" min="0.01" max="100000" placeholder="MHz"/>
      <input className="field" aria-label={t('planNote')} name="note" maxLength={256} placeholder={t('planNote')}/>
      <button className="btn">{t('planAdd')}</button>
    </form>}
  </details>;
}
