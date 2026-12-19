import { frames, symbols } from './marks';
import { useId, type ReactNode } from 'react';
import type { Logo as LogoData } from '../../types/state';

export function logoColor(logo: LogoData): string {
  if (logo.primary && /^#[0-9a-f]{6}$/i.test(logo.primary)) return logo.primary;
  return 'hsl(' + logo.h + ',' + logo.s + '%,' + logo.l + '%)';
}

function LegacyLogo({ logo, size = 40, letter, mono }: Props) {
  const id = useId();
  const c = mono || logoColor(logo);
  const ink = mono ? 'black' : logo.l > 62 ? '#111' : '#fff';
  let shape: ReactNode;
  if (logo.shape === 'circle') shape = <circle cx="50" cy="50" r="44" fill={c} />;
  else if (logo.shape === 'square') shape = <rect x="8" y="8" width="84" height="84" rx="14" fill={c} />;
  else if (logo.shape === 'diamond') shape = <polygon points="50,4 96,50 50,96 4,50" fill={c} />;
  else if (logo.shape === 'triangle') shape = <polygon points="50,6 96,90 4,90" fill={c} />;
  else if (logo.shape === 'chip') {
    const pins = [0, 1, 2, 3].flatMap((i) => {
      const p = 30 + i * 13;
      return [
        <rect key={'t' + i} x={p - 2} y="8" width="5" height="14" fill={c} />,
        <rect key={'b' + i} x={p - 2} y="78" width="5" height="14" fill={c} />,
        <rect key={'l' + i} x="8" y={p - 2} width="14" height="5" fill={c} />,
        <rect key={'r' + i} x="78" y={p - 2} width="14" height="5" fill={c} />,
      ];
    });
    shape = (
      <>
        <rect x="22" y="22" width="56" height="56" rx="6" fill={c} />
        {pins}
      </>
    );
  } else shape = <polygon points="50,4 90,27 90,73 50,96 10,73 10,27" fill={c} />;
  const glyph = letter && <text x="50" y={logo.shape === 'triangle' ? 74 : 63} textAnchor="middle" fontSize="36" fontWeight="700" fill={ink}>{letter}</text>;
  return (
    <svg className="inline-block align-middle" width={size} height={size} viewBox="0 0 100 100">
      {mono ? <>
        <mask id={id}>
          <rect width="100" height="100" fill="white" />
          {glyph}
        </mask>
        <g mask={`url(#${id})`}>{shape}</g>
      </> : <>{shape}{glyph}</>}
    </svg>
  );
}

type Props = { logo: LogoData; size?: number; letter?: string; mono?: string; wide?: boolean };

export function Logo({logo,size=40,letter,mono,wide}:Props){
  const uid=useId().replace(/[^a-zA-Z0-9]/g,'');
  if(!logo.mode) return <LegacyLogo logo={logo} size={size} letter={letter} mono={mono}/>;
  const primary=mono || logoColor(logo);
  const accent=mono || (/^#[0-9a-f]{6}$/i.test(logo.secondary||'') ? logo.secondary : primary);
  const word=wide && logo.mode==='type' && logo.word;
  const w=word?240:100;
  const text=word || logo.initials || letter || 'CT';
  const geom=logo.mode==='geometry';
  const emblem=geom && symbols[logo.symbol || 0];
  const frame=Object.hasOwn(frames,logo.shape) ? frames[logo.shape] : '';
  const paint=!frame&&logo.secondary&&!mono?'url(#split'+uid+')':primary;
  const shape=logo.shape;
  const style=logo.style??0;
  const limit=frame ? (shape==='diamond'?51:shape==='chip'?61:72) : 94;
  const scale=frame ? (shape==='diamond' ? .55 : shape==='chip' ? .66 : .74) : .94;
  const sizeY=Math.min(frame?37:56, (limit*w/100)/(Array.from(text).length*.65));
  const maskId='etch'+uid;
  const striped='bars'+uid;
  const bars=style===0&&!geom&&size>=32&&sizeY>20;
  const tone=logo.shape==='paper'?'-0.3 -0.59 -0.11 1 0':logo.shape==='black'?'0.3 0.59 0.11 0 0':
    logo.shape==='photo'?'-0.21 -0.42 -0.07 1 0':'0 0 0 1 0';
  const image=typeof logo.png==='string' && logo.png.length<=33000 && /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(logo.png);
  return <svg xmlns="http://www.w3.org/2000/svg" className="inline-block align-middle shrink-0" width={size*w/100} height={size}
    viewBox={'0 0 '+w+' 100'} aria-hidden="true" data-brand={logo.mode}>
    {logo.mode==='image' && image ? (mono ? <>
        <defs>
          <filter id={'lum'+uid}><feColorMatrix type="matrix" values={'1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 '+tone}/></filter>
          <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100" style={{maskType:'alpha'}}>
          <image href={logo.png} width="100" height="100" filter={'url(#lum'+uid+')'}/>
        </mask></defs>
        <rect width="100" height="100" fill={mono} mask={'url(#'+maskId+')'}/>
      </> : <image href={logo.png} width="100" height="100"/>) : <>
      {!frame&&logo.secondary&&!mono&&<defs><linearGradient id={'split'+uid}>
        <stop offset=".62" stopColor={primary}/><stop offset=".62" stopColor={accent}/>
      </linearGradient></defs>}
      {frame && <g transform={'scale('+(w/100)+' 1)'} stroke={accent} fill="none" strokeWidth="4">
        <path d={frame} vectorEffect="non-scaling-stroke" style={{strokeWidth:size*.039}}/>
        {shape==='chip'&&[0,90,180,270].map(a=><path key={a} transform={'rotate('+a+' 50 50)'} d="M25 1V12M42 1V12M58 1V12M75 1V12"/>)}
      </g>}
      {emblem ? <path d={emblem} transform={'translate(50 50) rotate('+(logo.angle||0)+') scale('+scale+') translate(-50 -50)'}
        fillRule="evenodd" strokeLinejoin="round" fill={logo.outline?'none':paint} stroke={paint} strokeWidth={logo.outline?4:1}/> :
        <g transform={'translate('+w/2+' 50) rotate('+(geom?logo.angle||0:0)+')'}>
          {bars&&<defs><clipPath id={striped}>
            {Array.from({length:11},(_,i)=><rect key={i} x={-w/2} y={(i-5)*sizeY/8} width={w} height={sizeY/10.8}/>)}
          </clipPath></defs>}
          <text x="0" y={sizeY*.35} textAnchor="middle" fontFamily={style===1?'Consolas,monospace':style===3?'Georgia,serif':'Arial,sans-serif'}
            fontWeight={style===4?500:900} fontSize={sizeY} letterSpacing={style===4?sizeY*.05:-sizeY*.035}
            transform={style===2&&!geom?'skewX(-15)':undefined}
            textLength={Math.min(w*limit/100,sizeY*Array.from(text).length*.78)} lengthAdjust="spacingAndGlyphs"
            stroke={geom&&logo.outline?primary:undefined} strokeWidth={sizeY*.04}
            fill={geom&&logo.outline?'none':paint} clipPath={bars?'url(#'+striped+')':undefined}>{text}</text>
          {!geom && (style===2||style===5)&&<path fill={accent} d={style===2?'M-33 25H31L37 19Z':'M-34 25H10V30H-34ZM14 25H33V30H14Z'} transform={'scale('+(frame ? .66 : 1)+' '+(sizeY/46)+')'}/>}
        </g>}
    </>}
  </svg>;
}
