import { useState } from 'react';
import { HIST_CHIPS } from '../../data/history/chips';
import { nodeById } from '../../data/lookup';
import { fmtFreq,fmtMoney,fmtPerf,gameYf,histStats } from '../../sim';
import type { Product, GameState } from '../../types/state';
import { t } from '../../i18n/t';

export function CompareModels({p,S}:{p:Product;S:GameState}){
  const [ids,set]=useState<string[]>([]);
  const own=(x:Product)=>({id:'p'+x.id,name:x.name+(x.rev?' Rev.'+x.rev:''),values:[x.perf,x.spec.freq,x.spec.cores,x.power,x.price,nodeById(x.spec.node).nm]});
  const peers=HIST_CHIPS.filter(c=>c.yf<=gameYf(S)).sort((a,b)=>Math.abs(a.yf-gameYf({day:p.launch}))-Math.abs(b.yf-gameYf({day:p.launch})));
  const options=[...S.products.filter(x=>x.id!==p.id).map(own),
    ...S.rivals.filter(r=>!r.dead).flatMap(r=>r.products.map((q,i)=>({id:'r'+r.id+'-'+i,name:r.name+' '+q.name,values:[q.perf,0,0,q.power,q.price,nodeById(q.node).nm]}))),
    ...peers.map(c=>({id:'h'+c.idx,name:c.ref,values:[histStats(c).perf,c.mhz,c.cores,c.tdp,histStats(c).price2026,c.nm]}))];
  const a=options.find(x=>x.id===ids[0])??options[0];
  const b=options.find(x=>x.id===ids[1] && x!==a);
  if(!a) return <p>{t('pv_missing')}</p>;
  const models=[own(p),a,...b?[b]:[]];
  const labels=[t('perf'),t('pv_freq'),t('pv_cores'),t('pv_power'),t('price'),t('pv_node')];
  const format=[fmtPerf,fmtFreq,String,(n:number)=>n.toFixed(2)+' W',fmtMoney,(n:number)=>n+' nm'];
  const best=labels.map((_,i)=>{
    const values=models.map(x=>x.values[i]).filter(v=>v>0);
    return i<3?Math.max(...values):Math.min(...values);
  });
  const point=(i:number,r:number)=>[150+Math.sin(i*Math.PI/3)*r,115-Math.cos(i*Math.PI/3)*r].join(',');
  const colors=['#57afff','#35d8b2','#ffbc66'];
  return <>
    <div className="flex flex-wrap gap-2">
      {[a,b].map((model,index)=><select key={index} className="field max-w-full" value={model?.id??''} aria-label={t('pv_compare')+' '+(index+2)}
        onChange={e=>set(index===0?[e.target.value,b?.id??'']:[a.id,e.target.value])}>
        {index===1&&<option value="">—</option>}
        {options.filter(x=>x!==(index?a:b)).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
      </select>)}
      {peers.length>0&&<button className="btn" onClick={()=>set(peers.slice(0,2).map(c=>'h'+c.idx))}>{t('peerCompare')}</button>}
    </div>
    <svg viewBox="0 0 300 230" className="w-full h-52" role="img" aria-label={t('pv_compare')}>
      {[25,50,75,100].map(r=><polygon key={r} fill="none" stroke="#384c67" points={labels.map((_,i)=>point(i,r)).join(' ')}/>)}
      {models.map((x,j)=><polygon key={x.id} stroke={colors[j]} strokeWidth="2" fill={colors[j]} fillOpacity=".1" points={x.values.map((v,i)=>point(i,v>0?100*(i<3?v/best[i]:best[i]/v):0)).join(' ')}/>)}
      {labels.map((label,i)=>{const [x,y]=point(i,110).split(',');return <text key={label} x={x} y={+y+3} textAnchor="middle" fill="#c6d6e7" fontSize="8">{label}</text>;})}
    </svg>
    <table className="w-full text-right num"><thead><tr><th/>{models.map((x,i)=><th key={x.id} style={{color:colors[i]}}>{x.name}</th>)}</tr></thead>
      <tbody>{labels.map((label,i)=><tr className="border-t border-line" key={label}>
        <th className="text-muted text-left py-2">{label}</th>
        {models.map((x,j)=>{
          const v=x.values[i],base=models[0].values[i];
          return <td key={x.id} className={v===best[i]?'text-good':''}>{v?format[i](v):'—'}
            {j>0&&v>0&&base>0&&<small> ({v>=base?'+':''}{Math.round((v/base-1)*100)}%)</small>}</td>;
        })}
      </tr>)}</tbody>
    </table>
  </>;
}
