import { useState } from 'react';
import { dateOf,fmtFreq } from '../../sim';
import { Logo } from '../chrome/Logo';
import type { Logo as Mark, Product } from '../../types/state';
import { t } from '../../i18n/t';

export function packageStyle(pkg:string,year:number){
  if(pkg==='DIP') return year<1980?'ceramic':'plastic';
  if(pkg==='PLCC') return 'leaded';
  if(pkg==='PGA'||pkg==='FC') return 'pins';
  if(pkg==='BGA') return 'balls';
  return 'lands';
}

export function PackageView({p,mark,logo}:{p:Product;mark:string;logo:Mark}){
  const [back,flip]=useState(false);
  const {y,doy}=dateOf(p.launch);
  const style=packageStyle(p.spec.pkg,y);
  const dip=p.spec.pkg==='DIP';
  const leaded=style==='leaded';
  const ceramic=style==='ceramic'||p.spec.pkg==='PGA';
  const shell=ceramic?'#493342':dip||leaded?'#242934':'#0f5a49';
  const code=String(y).slice(-2)+String(Math.floor(doy/7)+1).padStart(2,'0');
  return <div className="rounded-xl bg-[#09121e] text-center p-4">
    <svg viewBox="0 0 480 260" role="img" aria-label={p.spec.pkg} className="w-full max-h-[42vh]">
      <defs>
        <linearGradient id="silver" x2="1" y2=".6">
          {['#72818e','#f3f5ef','#9ba6af','#d8ddd8','#8695a3'].map((c,i)=><stop key={c} offset={i/4} stopColor={c}/>)}
        </linearGradient>
        <linearGradient id="gold">
          {['#97612c','#ffe6a0','#b77a34'].map((c,i)=><stop key={c} offset={i/2} stopColor={c}/>)}
        </linearGradient>
        <pattern id="grid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" stroke="#1b3043" fill="none"/></pattern>
        <pattern id="pads" width="10" height="10" patternUnits="userSpaceOnUse">
          {style==='lands'?<rect x="2" y="2" width="6" height="6" rx="1" fill="url(#gold)"/>:
            <circle cx="5" cy="5" r="3.3" fill={style==='balls'?'url(#silver)':'url(#gold)'}/>}
          {style==='pins'&&<path d="M5 5l2 -4" stroke="#ffedac" strokeWidth="2"/>}
        </pattern>
      </defs>
      <rect width="480" height="260" fill="url(#grid)"/>
      {dip&&Array.from({length:16},(_,i)=><rect key={i} x={99+i*18} y="48" width="11" height="164" fill={ceramic?'url(#gold)':'url(#silver)'}/>)}
      {leaded&&[0,90,180,270].map(a=><g key={a} transform={'rotate('+a+' 240 130)'}>
        {Array.from({length:20},(_,i)=><rect key={i} x={142+i*10} y="8" width="6" height="20" rx="2" fill="url(#silver)"/>)}
      </g>)}
      <rect x={dip?80:130} y={dip?70:20} width={dip?320:220} height={dip?120:220} rx="6" fill={shell} stroke={ceramic?'#89717a':'#478879'} strokeWidth="2"/>
      <circle cx={dip?94:140} cy={dip?83:30} r="3" fill="#edbf60"/>
      {back ? <>
        {!dip&&!leaded&&<rect x="140" y="30" width="200" height="200" fill="url(#pads)"/>}
        <rect x="200" y="90" width="80" height="80" fill={shell}/>
        {!dip&&!leaded&&Array.from({length:12},(_,i)=><rect key={i} x={211+(i%3)*21} y={101+Math.floor(i/3)*16} width="14" height="6" rx="1" fill="#a88a5d" stroke="#d6cebe"/>)}
        {(dip||leaded)&&<text x="240" y="135" textAnchor="middle" fill="#bfb3af">{code}</text>}
      </> : <>
        {!dip&&!leaded&&<rect x="148" y="38" width="184" height="184" rx="8" fill={ceramic?'#332431':'url(#silver)'} stroke={ceramic?'#d8ae6e':'#919b9c'} strokeWidth="2"/>}
        {logo.mode&&<g transform={dip?'translate(109 91)':'translate(169 53)'}>
          <Logo logo={logo} wide size={logo.word?42:dip?68:48} mono={dip||ceramic||leaded?'#e7c480':'#303839'}/>
        </g>}
        <g transform={logo.mode?(dip?'translate(52 4)':'translate(0 26)'):undefined} fill={dip||ceramic||leaded?'#f4dfae':'#233341'} textAnchor="middle" fontFamily="monospace">
          {!logo.mode||dip?<text x="240" y="103" fontSize={Math.min(11,245/mark.length)}>{mark}</text>:
            !logo.word&&<text x="255" y="55" fontSize={Math.min(11,136/mark.length)}>{mark}</text>}
          <text x="240" y="130" fontWeight="bold" fontSize={Math.min(19,(dip?logo.mode?285:420:256)/p.name.length)}>{p.name}</text>
          <text x="240" y="150" fontSize="11">{fmtFreq(p.spec.freq)} {p.rev && ' · Rev.'+p.rev}</text>
          <text x="240" y="170" fontSize="10">{p.spec.pkg} · {code}</text>
        </g>
      </>}
    </svg>
    <button className="btn mt-2" aria-pressed={back} onClick={()=>flip(!back)}>{t(back?'faceTop':'faceBottom')}</button>
  </div>;
}
