// Illustrative substructures, independent of placement and of the routed nets.
const memory = (id: string) => id.startsWith('L') || id === 'REG';
const matrix = (id: string) => id === 'GPU' || id === 'NPU';
const repeat = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('');

export function SiliconDefs({ prefix, nm }: { prefix: string; nm: number }) {
  const scale = 'scale(' + Math.max(.64, Math.min(1.8, .64 + Math.log10(nm + 1) * .28)) + ')';
  return <defs>
    <pattern id={prefix+'mesh'} patternUnits="userSpaceOnUse" width="38" height="32" patternTransform={scale}>
      <path d="M4 0V32M6 0V32" stroke="#fff0bd" strokeWidth=".65" opacity=".58"/>
      {nm <= 1500 && <path d="M0 10H38M0 12H38" stroke="#cbdeef" strokeWidth=".65" opacity=".68"/>}
      {nm <= 350 && <path d="M3 9h2v2H3zM5 11h2v2H5z" fill="#ffdf94"/>}
    </pattern>
    <linearGradient id={prefix + 'heat'} x2=".2" y2="1">
      <stop stopColor="#ffe8b7" stopOpacity=".09"/>
      <stop offset="1" stopColor="#091122" stopOpacity=".17"/>
    </linearGradient>
    <linearGradient id={prefix + 'metal'} x2=".75" y2="1">
      <stop stopColor="#d7a364"/><stop offset=".18" stopColor="#ffe3a2"/>
      <stop offset=".39" stopColor="#ab7954"/><stop offset=".74" stopColor="#edc484"/>
      <stop offset="1" stopColor="#72513b"/>
    </linearGradient>
    <linearGradient id={prefix + 'light'} x2="1" y2=".65">
      <stop stopColor="#fff5c8" stopOpacity=".18"/><stop offset=".42" stopColor="#ffc28e" stopOpacity=".02"/>
      <stop offset=".7" stopColor="#478bca" stopOpacity=".11"/><stop offset="1" stopColor="#040818" stopOpacity=".34"/>
    </linearGradient>
    <pattern id={prefix + 'sram'} patternUnits="userSpaceOnUse" width="13" height="18" patternTransform={scale}>
      <path d="M0 0H13V18H0Z" fill="#030f22" opacity=".34"/>
      <path d={repeat(6, i => `M${1+i*2} 0v18`)} stroke="#baddf3" strokeWidth=".76" opacity=".54"/>
      <path d="M0 1H13M0 10H13" stroke="#051422" strokeWidth=".85"/>
      <path d="M0 0V18" stroke="#c5a583" strokeWidth=".9"/>
    </pattern>
    <pattern id={prefix + 'array'} patternUnits="userSpaceOnUse" width="23" height="30">
      <rect x="1" y="1" width="21" height="28" fill="#041923" fillOpacity=".42" stroke="#89c4bb" strokeWidth=".65"/>
      <path d="M2 5H21M2 25H21M11.5 2V28" stroke="#c8ac72" strokeWidth="1"/>
      <path d={repeat(6, i => `M3 ${7+i*3}h7m3 0h7`)} stroke="#82ddc8" strokeWidth="1.25" opacity=".64"/>
      <path d="M4 3H8M15 27H19" stroke="#fdd794" strokeWidth="1.4"/>
    </pattern>
    <pattern id={prefix + 'lane'} patternUnits="userSpaceOnUse" width="16" height="35">
      <path d="M0 1H16M0 26H16M1 0V35" stroke="#251a20" strokeWidth="2"/>
      <path d="M3 0V35M13 0V35M0 28H16" stroke="#ffe0a5" strokeWidth=".85"/>
      <path d={repeat(5, i => `M4 ${4+i*4}h8`)} stroke="#130f1d" strokeWidth="2.6" opacity=".78"/>
      <path d="M5 8h4V4h3M5 20V16h5M8 28v4h5" fill="none" stroke="#ffdfa5" strokeWidth="1"/>
      <path d="M5 23H11M5 32H7" stroke="#41252a" strokeWidth="2"/>
    </pattern>
    <pattern id={prefix + 'logic'} patternUnits="userSpaceOnUse" width="67" height="44" patternTransform={scale}>
      {Array.from({ length: 8 }, (_, i) => {
        const a = 3 + (17*i) % 22, b = 33 + (i*11) % 24;
        return <g key={i} transform={`translate(0 ${i*5.5})`}>
          <path d="M0 2.5H67" stroke="#0b1528" strokeWidth="3.6" opacity=".65"/>
          <path d={`M0 2h${a}m3 0H${b}v2H67`} stroke="#e6c690" strokeWidth=".9" fill="none"/>
          <path d={`M${a} 1v3h5M${b-3} 2v3`} stroke="#a9bfe6" strokeWidth=".8" fill="none"/>
          <rect x={b-1} y="1" width="2" height="2" fill="#ffeac1"/>
        </g>;
      })}
    </pattern>
    <pattern id={prefix + 'decoder'} patternUnits="userSpaceOnUse" width="6" height="6">
      <rect width="6" height="6" fill="#0c1a28"/>
      <path d="M1 1h4M1 3h2" stroke="#c9aa76" strokeWidth=".85"/>
      <path d="M4 2v3" stroke="#89acba"/>
    </pattern>
  </defs>;
}

// Each bank has paired arrays, a decoder strip and a shared sense-amplifier row.
function Banks({ prefix, w, h, registers }: { prefix: string; w: number; h: number; registers: boolean }) {
  const cols = Math.max(1, Math.round(w / (registers ? 49 : 68)));
  const rows = Math.max(1, Math.round(h / (registers ? 42 : 62)));
  const cw = w / cols, rh = h / rows;
  const cells = 'url(#' + prefix + 'sram)';
  return <g>
    {Array.from({length:cols*rows}, (_, i) =>
      <g key={i} transform={`translate(${i%cols*cw} ${Math.floor(i/cols)*rh})`}>
        <rect x="1" y="1" width={cw-2} height={rh-2} fill={cells} stroke="#051427" strokeWidth="1.6"/>
        <rect x={cw/2-2} y="1" width="4" height={rh-2} fill={`url(#${prefix}decoder)`}/>
        <rect x="1" y={rh/2-1.6} width={cw-2} height="3.2" fill="#0c1d31"/>
        <path d={`M1 ${rh/2}H${cw-1}M1 1H${cw-1}`} stroke="#b1d3e2" strokeWidth=".65"/>
        <path d={`M${cw/2-2.5} 1V${rh-1}M${cw/2+2.5} 1V${rh-1}`} stroke="#cfac76" strokeWidth=".7"/>
      </g>)}
  </g>;
}

function Logic({ prefix, id, w, h }: { prefix: string; id: string; w: number; h: number }) {
  const array = matrix(id);
  const control = id === 'CTRL' || id === 'OOO';
  const cols = Math.max(1, Math.round(w / (array ? 79 : control ? 84 : 56)));
  const rows = Math.max(1, Math.round(h / (array ? 76 : 64)));
  const slices = [];
  for (let col = 0; col < cols; col++) {
    const cw = w / cols;
    let top = 0;
    for (let row = 0; row < rows; row++) {
      const phase = (col * 5 + row * 7 + id.length) % 9;
      const bottom = (row+1) * h / rows + (array || row === rows-1 ? 0 : (phase-4) * 2);
      const rh = bottom - top;
      const band = rh > 33 ? Math.round(rh * (array ? .16 : control ? .3 : .20 + phase*.019)) : 0;
      const texture = array ? 'array' : control ? 'logic' : 'lane';
      const secondary = array ? 'sram' : control ? 'decoder' : 'logic';
      slices.push(<g key={col+'-'+row} transform={`translate(${col*cw} ${top})`}>
        <rect x="1" y="1" width={cw-2} height={rh-band-2} fill={`url(#${prefix}${texture})`} stroke="#111728" strokeWidth="2"/>
        {band > 0 && <rect x="1" y={rh-band+1} width={cw-2} height={band-2}
          fill={`url(#${prefix}${secondary})`} stroke="#101822" strokeWidth="1.6"/>}
        <path d={`M1 ${rh-1}V1H${cw-1}`} stroke="#ffdb9d" strokeWidth=".9" fill="none"/>
        {cw > 32 && <path d={`M${cw-3} 1V${rh-1}M${cw-5} 1V${rh-1}`} stroke="#f1bf79" strokeWidth=".7"/>}
      </g>);
      top = bottom;
    }
  }
  return <g>{slices}</g>;
}

export function Surface({ prefix, id, w, h }: { prefix: string; id: string; w: number; h: number }) {
  if (w < 7 || h < 7) return null;
  return <g pointerEvents="none">
    {memory(id) ? <Banks prefix={prefix} w={w} h={h} registers={id === 'REG'}/>
      : <Logic prefix={prefix} id={id} w={w} h={h}/>}
    <rect width={w} height={h} fill={`url(#${prefix}mesh)`} opacity=".55"/>
    <rect width={w} height={h} fill={`url(#${prefix}light)`}/>
    <rect x="1.5" y="1.5" width={w-3} height={h-3} stroke={`url(#${prefix}metal)`} strokeWidth=".8" fill="none"/>
  </g>;
}

export function Frame({ prefix, w, h, nm }: { prefix: string; w: number; h: number; nm: number }) {
  const metal = `url(#${prefix}metal)`;
  return <g>
    <rect x="-12" y="-12" width={w+24} height={h+24} fill="#211e20" stroke={metal} strokeWidth="1.6"/>
    <rect x="-3" y="-3" width={w+6} height={h+6} fill="#090f17" stroke={metal} strokeWidth=".8"/>
    {[0,1,2,3].map(i => {
      const length = i % 2 ? h : w;
      const n = Math.floor((length-8) / (nm >= 2000 ? 37 : nm >= 180 ? 18 : 10));
      return <g key={i} transform={`translate(${i===1||i===2?w:0} ${i>=2?h:0}) rotate(${90*i})`}>
        {Array.from({length:n}, (_, j) => <g key={j} transform={`translate(${4+(j+.5)*(length-8)/n} 0)`}>
          <rect x="-3" y="-10" width="6" height="5" fill={metal}/>
          <path d="M-1 -5V0M1 -5V0" stroke="#d7af71" strokeWidth=".7"/>
        </g>)}
        <path d="M-9 -9h6v6h-6Z" fill="none" stroke={metal}/>
      </g>;
    })}
    <path d="M-10 -10h9l-9 9Z" fill="#fff3c9"/>
  </g>;
}
