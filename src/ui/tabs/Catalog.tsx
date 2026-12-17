import { useMemo,useState } from 'react';
import { HIST_CHIPS } from '../../data/history/chips';
import { HIST_COMPANIES } from '../../data/history/companies';
import { ARCH } from '../../data/arch';
import { MEMGENS } from '../../data/memgen';
import { NODES } from '../../data/nodes';
import { TRANSISTORS } from '../../data/transistors';
import { PACKAGES } from '../../data/packages';
import { SEGMENTS } from '../../data/segments';
import { GLOSSARY } from '../../i18n/glossary';
import { getLang } from '../../i18n/lang';
import { t } from '../../i18n/t';
import { techName,segName } from '../../i18n/names';
import { gameYf,fmtFreq,fmtNum } from '../../sim';
import { useShell } from '../game/store';

interface Article {group:string; title:string; body:string; year?:number; source?:string; tab?:string; product?:number;family?:number}
function catalog(en:boolean):Article[]{
  return [
    ...GLOSSARY.map(g=>({group:'terms',title:en?g.en:g.ru,body:en?g.defEn:g.defRu})),
    ...NODES.map(n=>({group:'nodes',title:techName('node',n.id),year:n.year,body:fmtFreq(n.fmax)+' · '+fmtNum(n.density)+' T/mm² · Ø '+n.wafer+' mm',source:'REALISM.md §2',tab:'research'})),
    ...TRANSISTORS.map(x=>({group:'trans',title:x.name,year:x.year,body:t('pv_freq')+' ×'+x.fm+' · '+t('pv_power')+' ×'+x.pm,source:'REALISM.md §3',tab:'research'})),
    ...PACKAGES.map(x=>({group:'packages',title:x.name,year:x.year,body:x.maxArea+' mm² · '+x.maxPow+' W · '+x.maxCores+'C',source:'REALISM.md §4',tab:'design'})),
    ...ARCH.map(x=>({group:'arch',title:en?x.name:x.nameRu,year:x.year,body:(en?x.descEn:x.desc)+' · IPC ×'+x.ipc+(x.req?' · '+techName('arch',x.req):''),source:'REALISM.md §5',tab:'research'})),
    ...MEMGENS.map(x=>({group:'memory',title:x.name,year:x.year,body:en?x.descEn:x.desc,source:x.src,tab:'research'})),
    ...SEGMENTS.map(x=>({group:'segments',title:segName(x.id),year:x.minYear??1971,body:t('perf')+' ×'+x.perfRel+' · '+x.powHalf+' W',tab:'market'})),
    ...HIST_COMPANIES.map(x=>({group:'companies',title:x.ref,year:x.enter,body:segName(x.focus),source:'data/history/companies'})),
    ...HIST_CHIPS.map(x=>({group:'chips',title:x.ref,year:x.yf,body:x.nm+' nm · '+fmtFreq(x.mhz)+' · '+x.cores+'C · '+fmtNum(x.T)+' T · '+segName(x.seg),source:x.src})),
  ];
}

export function Catalog(){
  const {sh,bump}=useShell();
  const S=sh.S!;
  const [query,search]=useState('');
  const [group,select]=useState('');
  const [year,filter]=useState('');
  const [limit,more]=useState(60);
  const en=getLang()==='en';
  const base=useMemo(()=>catalog(en),[en]);
  const all:Article[]=[...S.products.map(p=>({group:'own',title:p.name,body:(p.brand||t('ser_none'))+' · '+fmtFreq(p.spec.freq),product:p.id,tab:'products'})),...base];
  for(const s of S.series??[]) if(!s.system) all.push({group:'own',title:s.name,body:t('familyRep')+' · '+Math.round(s.rep),tab:'products',family:s.id});
  const now=gameYf(S);
  const available=all.filter(x=>!S.histRivals||!x.year||x.year<=now);
  const rows=available.filter(x=>(!group||x.group===group)&&(!year||Math.floor(x.year??0)===+year)&&
    (x.title+' '+x.body).toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="card p-4">
    <h2 className="text-xl font-bold mb-3">{t('tab_catalog')}</h2>
    <div className="flex flex-wrap gap-2 mb-4">
      <input id="catalog-search" type="search" className="field flex-1" aria-label={t('catalogSearch')} placeholder={t('catalogSearch')+' · Ctrl+K'} value={query} onChange={e=>search(e.target.value)}/>
      <select aria-label={t('catalogGroup')} className="field" value={group} onChange={e=>select(e.target.value)}>
        <option value="">{t('catalogGroup')}</option>
        {[...new Set(all.map(x=>x.group))].map(k=><option key={k} value={k}>{t('cg_'+k)}</option>)}
      </select>
      <input type="number" aria-label={t('catalogYear')} placeholder={t('catalogYear')} className="field" value={year} onChange={e=>filter(e.target.value)}/>
    </div>
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {rows.slice(0,limit).map(x=><article key={x.group+x.title+x.year+x.product+x.family} className="p-3 rounded-lg bg-bg2 border border-line">
        <div className="caps text-muted">{t('cg_'+x.group)} {x.year && ' · '+Math.floor(x.year)}</div>
        <h3 className="text-blue font-semibold mt-1">{x.title}</h3>
        <p className="my-2">{x.body}</p>
        <div className="text-xs text-muted break-words">{x.source}</div>
        {x.tab && <button className="btn mt-2" onClick={()=>{
          if(x.family!==undefined){sh.prodView='series';sh.prodSeriesFilter=String(x.family);sh.prodFilter='all';sh.prodSearch='';}
          if(x.product!==undefined){sh.openProduct=x.product;sh.prodFilter='all';sh.prodSeriesFilter='all';sh.prodSearch='';}
          sh.tab=x.tab!;
          bump();
        }}>{t('tab_'+x.tab)} →</button>}
      </article>)}
    </div>
    {rows.length>limit && <button className="btn" onClick={()=>more(limit+100)}>{t('moreRows')}</button>}
    {!query && S.histRivals && all.some(x=>(!group||x.group===group)&&x.year&&x.year>now) && <p className="text-muted">{t('catalogLater')}</p>}
    {!rows.length && query && <p>{t('catalogEmpty')}</p>}
  </section>;
}
