import { useState } from 'react';
import { getLang } from '../../i18n/lang';
import type { Logo as Mark } from '../../types/state';
import { Logo } from './Logo';
import { symbols, monogram } from './marks';
import { brandImage } from './brandImage';

const palette=['#66c7ff','#f2b44c','#e4eee9','#ff785a','#6fe3be','#b99aff'];
const frames={
  none:['Без рамки','None'],oval:['Овал','Oval'],square:['Срез','Bevel'],chip:['Чип','Chip'],
  circle:['Круг','Circle'],hexagon:['Гексагон','Hexagon'],diamond:['Кристалл','Diamond'],wafer:['Пластина','Wafer']
};
export function initialLogo(name:string):Mark{
  return {mode:'type',h:200,s:70,l:55,shape:'none',style:0,primary:palette[0],initials:monogram(name)};
}

type Props={value:Mark;name:string;onChange:(value:Mark)=>void;onBusy:(busy:boolean)=>void};
export function LogoEditor({value:L,name,onChange,onBusy}:Props){
  const en=getLang()==='en';
  const [offset,setOffset]=useState(0);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const styles=en?['70 Stripes','80 Terminal','90 Sprint','00 Serif','10 Minimal','20 Index']:
    ['70 Полосы','80 Терминал','90 Спринт','00 Засечки','10 Минимал','20 Индекс'];
  const type=L.mode==='type',geo=L.mode==='geometry';
  const patch=(v:Partial<Mark>)=>onChange({...L,...v});
  const btn=(selected:boolean)=>'btn sm '+(selected?'text-accent border-accent bg-accent-tint':'');
  function switchMode(mode:'geometry'|'type'){
    setError('');
    if(L.mode===mode)return;
    const base=L.mode==='image'?initialLogo(name):L;
    onChange({...base,mode,shape:mode==='geometry'?'hexagon':'none',symbol:base.symbol??1});
  }
  async function upload(file?:File){
    if(!file)return;
    setError('');setBusy(true);onBusy(true);
    try{
      const data=await brandImage(file);
      onChange({...initialLogo(name),primary:L.primary,mode:'image',...data});
    }catch{
      setError(en?'Choose a PNG or a static SVG up to 2 MB. Convert effects to paths.':'Нужен PNG или статичный SVG до 2 МБ. Преобразуйте эффекты в контуры.');
    }finally{setBusy(false);onBusy(false)}
  }
  const options=Array.from({length:6},(_,i):Mark=>{
    const j=(i+offset)%6;
    const base=geo?L:type?L:initialLogo(name);
    return {...base,mode:geo?'geometry':'type',primary:palette[(i+offset*2)%6],
      secondary:palette[(i+offset+2)%6],style:j,
      shape:geo?['wafer','none','square','circle','hexagon','diamond'][j]:['none','square','none','oval','none','chip'][(j+Math.floor(offset/2))%6],
      symbol:(3+i*5+offset*7)%symbols.length,angle:0};
  });
  return <fieldset disabled={busy} className="min-w-0 mt-3 border-t border-line pt-3" data-testid="logo-editor">
    <div className="flex items-center flex-wrap gap-2">
      <button className={btn(type)} aria-pressed={type} onClick={()=>switchMode('type')}>{en?'Typography':'Типографика'}</button>
      <button data-testid="logo-geometry" className={btn(geo)} aria-pressed={geo} onClick={()=>switchMode('geometry')}>{en?'Geometry':'Геометрия'}</button>
      <label className={btn(L.mode==='image')+' relative overflow-hidden focus-within:ring-2'}>
        {busy?'…':en?'Upload logo':'Загрузить свой логотип'}
        <input data-testid="logo-upload" type="file" accept="image/png,image/svg+xml,.png,.svg" className="absolute inset-0 w-full opacity-0 cursor-pointer"
          onChange={e=>{const file=e.target.files?.[0];e.target.value='';void upload(file)}}/>
      </label>
    </div>
    {error&&<p role="alert" className="text-warn text-sm mt-2">{error}</p>}
    <div className="grid sm:grid-cols-[minmax(170px,0.9fr)_1.2fr] gap-3 mt-3">
      <div className="flex flex-col justify-between bg-[#0a1018] border border-line rounded-md overflow-hidden">
        <div className="flex justify-center items-center min-h-28 py-2" data-testid="logo-preview">
          <Logo logo={L} wide size={type&&L.word?78:104}/>
        </div>
        <div className="flex items-center justify-evenly py-1 bg-[#2b3036]">
          <Logo logo={L} size={24}/><Logo logo={L} mono="#f2d594" wide size={36}/>
          <span className="bg-[#c3c6c4] px-2"><Logo logo={L} size={32} mono="#383c40"/></span>
        </div>
      </div>
      <div className="flex flex-col gap-2 justify-center text-sm">
        {type&&<>
          <div className="flex items-center gap-1">
            <button className={btn(!L.word)} onClick={()=>patch({word:undefined})}>{en?'Initials':'Буквы'}</button>
            <button className={btn(!!L.word)} onClick={()=>patch({word:name})}>{en?'Name':'Название'}</button>
            <input data-testid="logo-letters" className="field w-20 min-w-0" aria-label={en?'Initials':'Инициалы'} maxLength={3}
              value={L.initials||''} onChange={e=>patch({initials:e.target.value.toUpperCase().slice(0,3),word:undefined})}
              onBlur={()=>{if(!L.initials?.trim())patch({initials:monogram(name)})}}/>
          </div>
          <select aria-label={en?'Style':'Стиль'} className="field" value={L.style} onChange={e=>patch({style:+e.target.value})}>
            {styles.map((s,i)=><option key={s} value={i}>{s}</option>)}
          </select>
        </>}
        {geo&&<div className="grid grid-cols-7 gap-1">
          {symbols.map((path,i)=><button key={path} aria-label={(i?'':(L.initials||'CT')+' ')+(en?'Symbol ':'Знак ')+(i+1)} data-testid={'symbol-'+i}
            aria-pressed={L.symbol===i} className={btn(L.symbol===i)+' !p-0.5 justify-center'}
            onClick={()=>patch({symbol:i})}><Logo size={24} logo={{...L,symbol:i,shape:'none',angle:0}}/></button>)}
        </div>}
        {(type||geo)&&<div className="flex flex-wrap gap-2 items-center">
          <select aria-label={en?'Frame':'Рамка'} className="field min-w-0 flex-1" value={L.shape} onChange={e=>patch({shape:e.target.value})}>
            {Object.entries(frames).map(([v,n])=><option key={v} value={v}>{n[en?1:0]}</option>)}
          </select>
          {geo&&<button className={btn(!!L.outline)} aria-pressed={!!L.outline} onClick={()=>patch({outline:!L.outline})}>{en?'Outline':'Контур'}</button>}
        </div>}
        {geo&&<label className="flex items-center gap-2"><input className="min-w-0 flex-1" aria-label={en?'Rotation':'Поворот'} type="range" min="0" max="345" step="15"
          value={L.angle||0} onChange={e=>patch({angle:+e.target.value})}/>{L.angle||0}°</label>}
        {L.mode==='image'&&<div>{en?'Saved as PNG · chart colour below':'Сохранено в PNG · ниже цвет графиков'}</div>}
        <div className="flex gap-2 items-center flex-wrap">
          <input type="color" className="w-10 h-7" aria-label={en?'Primary colour':'Основной цвет'} value={L.primary||palette[0]} onChange={e=>patch({primary:e.target.value})}/>
          {L.mode!=='image'&&<>
            <label className="flex items-center gap-1"><input type="checkbox" checked={!!L.secondary}
              onChange={e=>patch({secondary:e.target.checked?palette[1]:undefined})}/>{en?'Second colour':'Второй цвет'}</label>
            {L.secondary&&<input type="color" className="w-10 h-7" aria-label={en?'Secondary colour':'Второй цвет'} value={L.secondary} onChange={e=>patch({secondary:e.target.value})}/>}
          </>}
        </div>
      </div>
    </div>
    <button className="text-sm text-accent my-2 cursor-pointer" data-testid="logo-random" onClick={()=>setOffset(offset+1)}>
      ↻ {en?'Generate 6 options':'Накидать 6 вариантов'}
    </button>
    <div className="grid grid-cols-6 gap-1.5">
      {options.map((v,i)=><button type="button" className="bg-bg2 border border-line rounded-md py-1 hover:border-accent cursor-pointer" key={v.style}
        data-testid={'variant-'+i} aria-label={(geo&&v.symbol?'':(v.initials||'CT')+' ')+(en?'Variant ':'Вариант ')+(i+1)} onClick={()=>{setError('');onChange(v)}}>
        <Logo logo={v} size={44}/>
      </button>)}
    </div>
  </fieldset>;
}
