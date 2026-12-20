import { fmtNum, fmtDate } from '../display';
import { Logo } from '../chrome/Logo';
import { PackageView } from './PackageView';
import { CompareModels } from './CompareModels';
import { histStats, frontier } from '../../sim';
import { HIST_CHIPS } from '../../data/history/chips';
import { evalDesign } from '../../sim/design/eval';
import { Schedule } from './Schedule';
import { LineStepper } from '../chrome/Lines';
import { useEffect, useState, useRef } from 'react';
import { techName } from '../../i18n/names';
import { nodeById } from '../../data/lookup';
import { t } from '../../i18n/t';
import { dateOf, fmtFreq, fmtMoney, fmtPct, fmtPerf, gameYf, maxLinesFor } from '../../sim';
import { dispatch } from '../game/engine';
import type { Product } from '../../types/state';
import { RevBadge } from '../chrome/Kit';
import { useShell } from '../game/store';

async function exportPng(p:Product, rows:string[][], svg:SVGSVGElement|null){
  const canvas=document.createElement('canvas');
  canvas.width=1200;
  canvas.height=250+rows.length*64;
  const ctx=canvas.getContext('2d');
  if(!ctx) return;
  ctx.fillStyle='#0c1522';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  if(svg){
    const img=new Image();
    const xml=new XMLSerializer().serializeToString(svg);
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
    await img.decode();
    const w=104*svg.viewBox.baseVal.width/svg.viewBox.baseVal.height;
    ctx.drawImage(img,1140-w,28,w,104);
  }
  ctx.fillStyle='#63ccff';
  ctx.font='bold 44px sans-serif';
  ctx.fillText(p.name,60,78,svg?805:1080);
  ctx.font='26px monospace';
  ctx.fillText(p.spec.pkg+'   /   '+dateOf(p.launch).y+'   /   '+t('pv_sheet'),60,134);
  rows.forEach(([key,value],i)=>{
    const y=170+i*64;
    ctx.fillStyle=i%2?'#162438':'#1c3046';
    ctx.fillRect(48,y,1104,62);
    ctx.fillStyle='#d5e0f0';
    ctx.textAlign='left';
    ctx.fillText(key,70,y+40,490);
    ctx.textAlign='right';
    ctx.fillText(value,1124,y+40,530);
  });
  const a=document.createElement('a');
  a.download=p.name+'.png';
  a.href=canvas.toDataURL('image/png');
  a.click();
}

export function ProductSheet({p,list,select,revise}: {revise:(model:Product)=>void;p:Product; list:Product[]; select:(id?: number)=>void}) {
  const ref = useRef<HTMLDialogElement>(null);
  const markRef=useRef<HTMLSpanElement>(null);
  const [tab, change] = useState('view');

  useEffect(() => { ref.current?.showModal(); }, []);
  const fields = (x: Product) => [
    [t('pv_freq'), fmtFreq(x.spec.freq)], [t('pv_node'), techName('node',x.spec.node)],
    [t('pv_package'), x.spec.pkg], [t('pv_cores'), String(x.spec.cores)],
    ['L1 / L2 / L3', [x.spec.l1,x.spec.l2,x.spec.l3].join(' / ')+' KB'],
    [t('perf'),fmtPerf(x.perf)], ['IPC',x.ipc.toFixed(2)], [t('pv_power'),x.power.toFixed(2)+' W'],
    [t('cg_trans'),x.spec.trans],['V',String(nodeById(x.spec.node).vdd)],['°C',x.temp.toFixed(1)],
    [t('cg_memory'),x.spec.mem??'—'],['ISA',x.spec.isa === 'risc' ? 'RISC' : x.spec.isa === 'cisc32' ? 'CISC (68k)' : 'CISC'],
    ...(x.spec.compact32 || x.spec.arch?.includes('x64') ? [[t('coreWidth'), t(x.spec.compact32 ? 'bits32' : 'bits64')]] : []),
    [t('lifeDay'),fmtDate(x.launch)],
    [t('pv_area'),x.spec.area+' mm²'], [t('pv_transistors'),fmtNum(x.transistors)],
  ];
  const spec = fields(p);
  const die = tab === 'die';
  const {sh,bump}=useShell();
  const S=sh.S!;
  const blocks:Record<string,number>={};
  if(die) evalDesign(p.spec,dateOf(p.launch).y,undefined,blocks);
  const parts=Object.entries(blocks).filter(([,n])=>n>0);
  const total=parts.reduce((sum,[,n])=>sum+n,0);
  const launch=gameYf({day:p.launch});
  const peers=tab==='history'?HIST_CHIPS.filter(c=>Math.abs(c.yf-launch)<=1 && c.yf<=gameYf(S)):[];
  const years=Array.from({length:Math.floor(gameYf(S)-launch)+1},(_,i)=>launch+i);
  const move = (n:number) => select(list[(list.indexOf(p)+n+list.length)%list.length].id);
  return <dialog ref={ref} aria-label={p.name} onClose={() => select()}
    onKeyDown={e => {
      if(e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
      if(e.key === 'ArrowLeft') move(-1);
      if(e.key === 'ArrowRight') move(1);
    }}
    className="card m-auto w-[min(94vw,900px)] max-h-[92vh] overflow-auto p-5 text-inherit backdrop:bg-black/75">
    <div className="flex items-center gap-3 mb-4">
      <div className="flex-1"><div className="text-muted text-xs">{p.brand || t('ser_none')} · {dateOf(p.launch).y}</div>
        <h2 className="font-bold text-xl">{p.name} <RevBadge rev={p.rev}/></h2></div>
      <button className="btn" aria-label={t('pv_prev')} onClick={() => move(-1)}>←</button>
      <button className="btn" aria-label={t('pv_next')} onClick={() => move(1)}>→</button>
      <button className="btn" aria-label={t('pv_close')} onClick={() => select()}>×</button>
    </div>
    <div className="flex flex-wrap gap-1 mb-4">
      {['view','die','sheet','history','sales','compare'].map(k =>
        <button key={k} className="btn" aria-pressed={tab===k} style={tab===k?{color:'#70cfff',borderColor:'#4ea1ff'}:undefined}
          onClick={() => change(k)}>{t('pv_'+k)}</button>)}
    </div>
    {tab==='view' && <PackageView p={p} logo={S.company.logo} mark={S.brandName||S.company.name}/>}
    {die && <div className="rounded-xl bg-[#09121e] text-center p-4">
      <svg viewBox="0 0 480 260" role="img" aria-label={t('pv_'+tab)} className="w-full max-h-[42vh]">
        <defs>
          <linearGradient id="metalSheet" x2="1" y2="1">
            {['#89949e','#e7edf0','#8898a2','#c6d1d6'].map((color,i)=><stop key={color} offset={i/3} stopColor={color}/>)}
          </linearGradient>
          <pattern id="gridSheet" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" stroke="#1b3043" fill="none"/></pattern>
        </defs>
        <rect width="480" height="260" fill="url(#gridSheet)"/>
        <g transform="translate(134 24)">
          <rect width="212" height="212" fill="#143849" stroke="#71e7d4" strokeWidth="3"/>
          {parts.map(([key,n],i)=>{
            const height=212*n/total;
            const y=parts.slice(0,i).reduce((sum,[,v])=>sum+212*v/total,0);
            return <g key={key} transform={'translate(0 '+y+')'}>
              <title>{key} · {fmtNum(n)}</title>
              <rect width="212" height={height} fill={['#205977','#116958','#6744a2','#964b32','#375392'][i]} stroke="#92d7ed"/>
              {key==='CPU' && Array.from({length:p.spec.cores-1},(_,j)=><path key={j} stroke="#ffffff30" d={'M'+212*(j+1)/p.spec.cores+' 0v'+height}/>)}
              {height>14 && <text x="106" y={height/2+4} fontSize="11" textAnchor="middle" fill="white">{key} · {fmtPct(n/total)}</text>}
            </g>;
          })}
        </g>
      </svg>
      <div className="text-muted">{die ? t('pv_schematic') : p.spec.pkg} · {techName('node',p.spec.node)} · {fmtFreq(p.spec.freq)}</div>
    </div>}
    {tab==='compare' && <CompareModels key={p.id} p={p} S={S}/>}
    {tab==='sheet' && <table className="w-full text-right num">
      <thead><tr><th className="text-left"><span data-testid="sheet-mark"><Logo logo={S.company.logo} letter={S.company.name[0]} size={58} mono="currentColor" wide/></span><span hidden ref={markRef}><Logo logo={S.company.logo} letter={S.company.name[0]} size={58} wide/></span></th><th>{p.name}</th></tr></thead>
      <tbody>{spec.map(([key,value])=><tr className="border-t border-line" key={key}>
        <th className="text-muted text-left py-2">{key}</th><td>{value}</td></tr>)}</tbody>
    </table>}
    {tab==='sheet' && <button className="btn mr-2" data-testid="sheet-png" onClick={()=>exportPng(p,spec,markRef.current?.querySelector('svg')??null)}>PNG ↓</button>}
    {tab==='sheet' && <a className="btn inline-block mt-3" download={p.name+'.txt'} href={'data:text/plain;charset=utf-8,'+encodeURIComponent([p.name,...spec.map(row=>row.join('  '))].join('\n'))}>{t('pv_export')}</a>}
    {tab==='history' && <div className="border-l-2 border-accent pl-4">{dateOf(p.launch).y} · {p.name} <RevBadge rev={p.rev}/>
      {!!p.formerNames?.length && <p>{t('ser_former',{list:p.formerNames.join(', ')})}</p>}</div>}
    {tab==='history' && <div className="my-3">{t('perf')} / {t('cat_frontier')}
      <svg viewBox="0 0 600 90" className="w-full">
        {years.map((year,i)=>{
          const ratio=p.perf/frontier(year);
          const height=80*ratio/Math.max(1,...years.map(y=>p.perf/frontier(y)));
          return <rect key={year} fill="#4ea1ff" x={600*i/years.length} width={590/years.length} y={85-height} height={height}><title>{Math.floor(year)} · {fmtPct(ratio)}</title></rect>;
        })}
      </svg>
    </div>}
    {tab==='history' && peers.map(c=><div key={c.idx} className="num border-b border-line py-2">{c.y} · {c.ref} · {fmtFreq(c.mhz)} · {c.nm} nm · {fmtPerf(histStats(c).perf)} · {fmtMoney(histStats(c).price2026)}</div>)}
    {tab==='sales' && S.contracts?.active.filter(c=>c.productId===p.id).map(c=><p key={c.id}>{c.clientName} · {fmtNum(c.unitsDelivered)} / {fmtNum(c.unitsTotal)}</p>)}
    {tab==='sales' && <Schedule key={p.id} p={p}/>}
    {tab==='sales' && <div className="grid grid-cols-2 gap-3">{[[t('p_sold'),fmtNum(p.sold)],[t('pv_revenue'),fmtMoney(p.revenue)],[t('profit'),fmtMoney(p.profit)],[t('pv_stock'),fmtNum(p.stock)]].map(([label,value])=>
      <div key={label} className="bg-bg2 rounded-lg p-4"><div className="text-muted">{label}</div><b className="text-xl num">{value}</b></div>)}</div>}
    <footer className="flex flex-wrap gap-2 items-center pt-3 mt-4 border-t border-line">
      {p.status==='sale' && <>
        <button className="btn" onClick={()=>change('sales')}>{t('price')} · {fmtMoney(p.price)}</button>
        <LineStepper testid="sheet-lines" value={p.lines} max={maxLinesFor(S,{kind:'product',id:p.id})}
          onSet={v=>{dispatch(S,{t:'lines',pid:p.id,v});bump();}}/>
        <button className="btn" onClick={()=>{
          change('sales');
          requestAnimationFrame(()=>{const panel=ref.current?.querySelector('details');if(panel) panel.open=true;});
        }}>{t('gradeTitle')}</button>
      </>}
      <button className="btn ml-auto" onClick={()=>revise(p)}>{t('prodRevise')} →</button>
      {p.status==='sale' && <button className="btn danger" onClick={()=>{
        dispatch(S,{t:'disc',pid:p.id});select();bump();
      }}>{t('discontinue')}</button>}
    </footer>
  </dialog>;
}
