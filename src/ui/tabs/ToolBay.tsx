import { useState } from 'react';
import { NODES } from '../../data/nodes';
import { techName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { bestNode, effectiveFoundryLines, fmtDate, fmtMoney, fmtPct, lineOpex } from '../../sim';
import { condition, plantOpex, quoteRefit } from '../../sim/factory/refit';
import { lithography } from '../../sim/factory/estimate';
import { offlineLines } from '../../sim/foundry/capacity';
import { contribution } from '../chrome/Returns';
import { dispatch } from '../game/engine';
import { ask, fail, useShell } from '../game/store';
import { toolNames } from './FabExpansion';

function Equipment({nm}:{nm:number}) {
  const projection = nm<10000;
  const modern = nm<350;
  return <svg viewBox="0 0 270 110" className="w-full max-h-32" aria-hidden="true">
    <rect width="270" height="110" fill="#09121e"/>
    <path d="M0 94H270M0 100H270" stroke="#30455b"/>
    {Array.from({length:13},(_,i)=><path key={i} d={'M'+(15+i*20)+' 100v4'} stroke="#456179"/>)}
    <g stroke="#111a24" strokeWidth="2" fill="#99abba">
      <path d="M80 92V9H185V92H165V22H100V92Z"/>
      <rect x="95" y="12" width="72" height="12" fill="#e1e9e9"/>
      <rect x="67" y="82" width="123" height="11"/>
      <rect x="105" y="74" width="63" height="8" fill="#e7ddd0"/>
      <path d="M110 72H162" stroke="#69e8db" strokeWidth="3"/>
      {projection && <><path d="M112 23H151L142 47H121Z"/><rect x="121" y="47" width="21" height="11" fill="#55718b"/></>}
      <path d={projection?'M126 59H137L151 70H112Z':'M114 25H150L156 66H108Z'} fill={modern?'#9b93ff':'#ffd893'} opacity=".65" stroke="none"/>
      {!projection && <rect x="106" y="66" width="56" height="4"/>}
      <rect x="192" y="42" width="38" height="51" fill="#65839a"/>
      <rect x="197" y="47" width="27" height="16" fill="#0b2833"/>
      <path d="M200 52h18m-18 5h10" stroke="#4bdabc"/>
      {modern && <><rect x="9" y="20" width="62" height="73"/><rect x="15" y="28" width="48" height="28" fill="#273c51"/>
        <path d="M19 48l14-10 15 7 11-13" stroke="#aea8ff" fill="none"/>
        <path d="M71 30H90V19" stroke="#d3e2e8" strokeWidth="5" fill="none"/></>}
      {Array.from({length:5},(_,i)=><path key={i} d={'M17 '+(68+i*4)+'h42'} stroke="#394a5a"/>)}
    </g>
  </svg>;
}

export function ToolBay() {
  const {sh,bump} = useShell();
  const S=sh.S!, fab=S.fab, lot=fab.refit;
  const [open,toggle]=useState(false);
  const [amount,quantity]=useState('1');
  const [node,choose]=useState(lot?.node ?? bestNode(S).id);
  const tool=NODES.find(x=>x.id===node) ?? bestNode(S);
  const offline=offlineLines(S), free=effectiveFoundryLines(S), used=Math.min(free,fab.used ?? 0);
  const parts:[string,number,string][]=[['toolRun',used,'bg-accent'],['toolIdle',free-used,'bg-line'],['toolLease',S.foundry?.leasedOutLines ?? 0,'bg-blue'],['toolWork',offline,'bg-warn']];
  const q=open && !offline ? quoteRefit(S,node,+amount) : undefined;
  const loss=q ? Math.max(0,contribution(S)-contribution({...S,fab:{...fab,lines:fab.lines-q.n}}))*q.days/30 : 0;
  const info=q ? t('toolCost',{days:q.days,date:fmtDate(q.ready),loss:fmtMoney(loss)}) : '';
  const saving=q ? q.saving - (fab.lines*lineOpex(S)-plantOpex(S)) : 0;
  const change=lot && condition(S)>0 ? t('toolReplace') : '';
  function start() {
    if (!q) return;
    const message=t('toolConfirm',{n:q.n,node:techName('node',node),cost:fmtMoney(q.cost),cash:fmtMoney(S.company.cash-q.cost)});
    ask(sh,[message,info,change].join(' '),()=>fail(sh,dispatch(S,{t:'refit',node,n:q.n,revision:q.revision}),bump),bump);
  }
  return <details className="my-2 text-xs px-3" data-testid="tool-bay" onToggle={e=>toggle(e.currentTarget.open)}>
    <summary className="cursor-pointer text-accent">{t('toolTitle')} · {lot ? techName('node',lot.node) + ' · ' : ''}
      {offline && lot ? t('toolDown',{n:offline,date:fmtDate(lot.ready)}) : lot ? t('toolRemaining')+' '+fmtPct(condition(S)) : t('toolRefit')}
    </summary>
    {open && <div className="grid md:grid-cols-[230px_minmax(0,1fr)] items-center gap-4 py-3">
      <div><Equipment nm={tool.nm}/><div className="text-center text-muted mt-1">{toolNames()[lithography(tool.nm)]} · {tool.wafer} mm</div></div>
      <div>
        <div className="flex h-2 mb-1">{parts.map(([k,n,c])=><i key={k} className={c} style={{width:100*n/fab.lines+'%'}}/>)}</div>
        <div className="flex gap-4 flex-wrap num mb-2">{parts.map(([k,n,c])=><span key={k}><i className={'inline-block w-2 h-2 mr-1 '+c}/>{t(k)} {n.toFixed(1)}</span>)}</div>
        {!offline && <div className="flex gap-2 items-center flex-wrap">
          <select className="field" data-testid="tool-node" aria-label={t('toolTitle')} value={node} onChange={e=>choose(e.target.value)}>
            {NODES.filter(x=>S.researched.node[x.id]).map(x=><option key={x.id} value={x.id}>{techName('node',x.id)}</option>)}
          </select>
          <label>{t('fabLines')} <input type="number" className="field w-16" min={1} max={free} data-testid="tool-count" value={amount} onChange={e=>quantity(e.target.value)}/></label>
          <button className="btn sm" data-testid="tool-start" disabled={!q || q.cost>S.company.cash} onClick={start}>{t('toolRefit')} {q && fmtMoney(q.cost)}</button>
        </div>}
        {q && <>
          <p className="mt-2">{info}</p>
          <p className={saving>0?'text-good':'text-warn'}>{t('toolBenefit',{n:q.running.toFixed(1),v:fmtMoney(-saving*30)})}</p>
          <p className="text-warn">{change} {S.contracts?.active.some(c=>c.status==='active') && t('toolRisk')}</p>
        </>}
        <p className="text-muted mt-1">{t('toolLife')}</p>
      </div>
    </div>}
  </details>;
}
