import { useState } from 'react';
import { activeSegments } from '../../data/segments';
import { segName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { attract, dateOf, fmtDate, fmtMoney, fmtPct, fmtPerf, gameYf, type Offer } from '../../sim';
import { validPrice } from '../../sim/products/limits';
import type { GameState } from '../../types/state';
import { dispatch } from '../game/engine';
import { ask, pushToast, useShell } from '../game/store';
import { PackageView } from './PackageView';

export function Press({S,offers}: {S:GameState;offers:Offer[]}) {
  const [open, toggle] = useState(false);
  if (!offers.some(o=>o.p?.status==='sale')) return null;
  return <details className="card text-xs" data-testid="press" onToggle={e=>toggle(e.currentTarget.open)}>
    <summary className="text-accent cursor-pointer">{t('pressOpen')} · {fmtDate(S.day)}</summary>
    {open && <Issue S={S} offers={offers}/>}
  </details>;
}

function Issue({S,offers}: {S:GameState;offers:Offer[]}) {
  const {sh,bump} = useShell();
  const my = offers.filter(o=>o.p?.status==='sale').reverse();
  const [id,pick] = useState(my[0].p!.id);
  const [section, change] = useState('');
  const me = my.find(o=>o.p!.id===id) ?? my[0];
  const p = me.p!;
  const yf = gameYf(S);
  const date = dateOf(S.day);
  const reviews = activeSegments(yf).map(seg=>{
    const weight = (o:Offer)=>Math.pow(attract(seg,o,yf),2.2);
    const rivals = offers.filter(o=>o.r && o.q);
    const top = rivals.reduce<Offer|undefined>((best,o)=>!best || weight(o)>weight(best) ? o : best, undefined);
    const others = offers.reduce((s,o)=>s+(o === me ? 0 : weight(o)),0);
    const share = (o:Offer) => weight(o) / Math.max(1e-20,others + weight(o));
    const boost = S.events.reduce((x,e)=>x*(e.mult.all || 1)*(e.mult[seg.id] || 1),1);
    return {seg,top,boost,share,appeal:share(me)};
  }).sort((a,b)=>b.appeal-a.appeal);
  const {seg,top,boost,share,appeal} = reviews.find(x=>x.seg.id===section) ?? reviews[0];
  const rival = top?.r;
  const price = Math.round((top?.price || 0)*100)/100;
  const margin = price ? (price-p.unitCost)/price : 0;
  const value = (o:Offer)=>o.perf/o.price < .01 ? (o.perf/o.price*1e6).toFixed(1)+' IPS' : fmtPerf(o.perf/o.price);
  const match = ()=>ask(sh,t('pressAction',{name:p.name,price:fmtMoney(price)}),()=>{
    const r = dispatch(S,{t:'price',pid:p.id,v:price});
    if(!r.ok) pushToast(sh,t('batchFail'),'warn');
  },bump);
  return <div className="grid md:grid-cols-[minmax(200px,28%)_1fr] gap-5 mt-3">
    <article className="relative overflow-hidden px-4 py-3 text-[#101923] border border-black/40" data-testid="press-cover"
      style={{background:date.y<1990?'#ead9b5':date.y<2010?'#a1cfdf':'#cad4dd'}}>
      <div className="flex items-center justify-between border-b border-current pb-1 uppercase font-semibold tracking-widest">
        {t('pressEdit')} <b>{date.m} / {date.y}</b>
      </div>
      <div className="font-black leading-tight text-[clamp(24px,3vw,54px)] tracking-tighter" style={{fontFamily:date.y<1990?'Georgia,serif':'Arial,sans-serif'}}>{t('pressJournal')}</div>
      <div className="my-1 -rotate-6"><PackageView cover p={p} mark={S.brandName || S.company.name} logo={S.company.logo}/></div>
      <strong className="block text-lg leading-tight break-all">{p.name}</strong>
      <div className="text-base text-[#93240d] font-bold break-all">{top ? 'vs '+top.q!.name : t('pressNone')}</div>
    </article>
    <div className="min-w-0">
      <select className="field max-w-full" value={p.id} aria-label={t('pressChip')} onChange={e=>pick(+e.target.value)}>
        {my.map(o=><option key={o.p!.id} value={o.p!.id}>{o.p!.name}</option>)}
      </select>
      <p className="text-muted mt-2">{t('pressFind')} · <b className="text-accent">{segName(reviews[0].seg.id)}</b></p>
      <div className="flex flex-wrap gap-1 my-2">{reviews.map(({seg:s,appeal:a})=>
        <button key={s.id} className={'btn sm '+(s===seg?'primary':'')} onClick={()=>change(s.id)}>{segName(s.id)} · {fmtPct(a)}</button>)}</div>
      {boost!==1 && <p className="text-warn">{t('pressBoost')} ×{boost.toFixed(2)}</p>}
      <table className="w-full num text-right">
        <thead><tr><th className="text-left">{t('pressEdit')}</th><th>{t('performance')}</th><th>W</th><th>{t('price')}</th><th>{t('pressValue')}</th></tr></thead>
        <tbody>{[me,...top ? [top] : []].map(o=><tr key={o.owner} className="border-t border-line">
          <td className="py-2 text-left break-all">{o.p?.name || o.q?.name}</td><td>{fmtPerf(o.perf)}</td><td>{o.power.toFixed(1)}</td><td>{fmtMoney(o.price)}</td><td>{value(o)}/$</td>
        </tr>)}</tbody>
      </table>
      {rival && <p className="my-2">{rival.name} · {t('pressFocus')} — {segName(rival.focus)}
        {rival.response && (rival.responseUntil??0)>S.day && <b className="text-warn"> · {t('response_'+rival.response)} {t('pressUntil',{date:fmtDate(rival.responseUntil!)})}</b>}
      </p>}
      {validPrice(price) && price < p.price && <div className="flex flex-wrap gap-2 items-center my-2">
        <span>{t('pressLine',{price:fmtMoney(price),margin:fmtPct(margin),a:fmtPct(appeal),b:fmtPct(share({...me,price}))})}</span>
        {margin<0 ? <b className="text-warn">{t('pressWarn')}</b> : <button data-testid="price-match" className="btn sm" onClick={match}>{t('pressPrice')}</button>}
      </div>}
      <p className="text-muted">{t('pressInfo')}</p>
    </div>
  </div>;
}
