// Schematic die textures. The placement model owns every outer dimension.
const banks = ['REG', 'L1', 'L2', 'L3'];
function cell(id: string) {
  return banks.includes(id) ? 'ram' : id === 'GPU' || id === 'NPU' ? 'array'
    : id === 'CTRL' || id === 'OOO' ? 'control' : 'lane';
}

export function SiliconDefs({ prefix }: { prefix: string }) {
  return <defs>
    <linearGradient id={prefix + 'heat'} x2=".2" y2="1">
      <stop stopColor="#ffe8b7" stopOpacity=".09"/>
      <stop offset="1" stopColor="#091122" stopOpacity=".17"/>
    </linearGradient>
    <linearGradient id={prefix + 'metal'} x2="0.85" y2="1">
      <stop stopColor="#956437"/><stop offset=".23" stopColor="#ffde99"/>
      <stop offset=".43" stopColor="#b8844c"/><stop offset=".75" stopColor="#ffe6aa"/>
      <stop offset="1" stopColor="#8b673e"/>
    </linearGradient>
    <linearGradient id={prefix + 'light'} x2="1" y2=".6">
      <stop stopColor="#ffe5ae" stopOpacity=".16"/><stop offset=".5" stopColor="#fff" stopOpacity="0"/>
      <stop offset="1" stopColor="#03091a" stopOpacity=".25"/>
    </linearGradient>
    <pattern id={prefix + 'ram'} patternUnits="userSpaceOnUse" width="38" height="23">
      <path d="M0 0H38V23H0Z M2 2V21H18V2Z M20 2V21H36V2Z" fillRule="evenodd" fill="#060f18" opacity=".8"/>
      <path d="M0 0H38 M19 0V23" stroke="#f6c37c" strokeWidth=".8"/>
      {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M2 ${3 + 2*i}h16m2 0h16`} stroke="#bce8dc" opacity=".48" strokeWidth=".7"/>)}
    </pattern>
    <pattern id={prefix + 'lane'} patternUnits="userSpaceOnUse" width="30" height="52">
      <path d="M1 0V52M27 0V52M0 4H30M0 46H30" stroke="#101323" strokeWidth="3"/>
      <path d="M0 2H30M0 48H30M29 0V52M4 0V12L9 17V32L4 37V52" fill="none" stroke="#ffda91" strokeWidth=".9"/>
      {[0, 1, 2, 3].map(i => <g key={i} transform={`translate(11 ${7+i*10})`}>
        <rect width="14" height="8" fill="#081423" opacity=".66"/>
        <path d="M1 2H13M1 4H13M1 6H13M4 0V8M10 0V8" stroke="#ffefcb" opacity=".55" strokeWidth=".8"/>
      </g>)}
    </pattern>
    <pattern id={prefix + 'array'} patternUnits="userSpaceOnUse" width="40" height="40">
      <path d="M0 0H40V40H0Z M3 3V37H37V3Z" fillRule="evenodd" fill="#0c1724"/>
      <path d="M1 0V40M0 1H40M20 3V37M3 20H37" stroke="#ecc589" strokeWidth="1.2"/>
      {[4,22].flatMap(x => [4,22].map(y => <g key={x+'-'+y} transform={`translate(${x} ${y})`}>
        <path d="M0 0H15V15H0Z" fill="#071624" opacity=".5"/>
        <path d="M1 1H14V14H1Z M3 2V12H12V2" stroke="#92cdc1" strokeWidth=".65" fill="none"/>
        <path d="M5 2V10M7 2V10M9 2V10M11 2V10" stroke="#ccede6" strokeWidth=".7" opacity=".64"/>
        <path d="M2 4H5M10 8H14M7 10V15" stroke="#ffce88" strokeWidth=".75"/>
        <circle cx="7" cy="10" r=".9" fill="#ffdb9a"/>
      </g>))}
    </pattern>
    <pattern id={prefix + 'control'} patternUnits="userSpaceOnUse" width="63" height="48">
      {Array.from({ length: 8 }, (_, i) => {
        const x = (i * 17) % 42;
        return <g key={i} transform={`translate(0 ${i*6})`}>
          <path d={`M0 2H${x}l3 3h12l3 -3H63`} stroke="#fac68e" strokeWidth=".9" fill="none"/>
          <path d={`M${x+4} 1h10M${(x+24)%48} 4h9`} stroke="#081123" strokeWidth="2"/>
          <rect x={x} y="1" width="2" height="2" fill="#fff3cd"/>
        </g>;
      })}
    </pattern>
  </defs>;
}

// Bus corridors separate banks. Logic has uneven islands, arrays repeat in lockstep.
function regions(id: string, w: number, h: number) {
  const tiles: { x: number; y: number; w: number; h: number; kind: string }[] = [];
  const kind = cell(id);
  const regular = kind === 'array' || kind === 'ram';
  const unit = regular ? 83 : 56;
  const cols = Math.max(1, Math.round(w / unit));
  const rows = Math.max(1, Math.round(h / unit));
  for (let col = 0; col < cols; col++) {
    let y = 0;
    for (let row = 0; row < rows; row++) {
      const n = (col * 7 + row * 3 + id.length) % 11;
      const bottom = (row + 1) * h / rows + (regular || row === rows-1 ? 0 : (n - 5) * 2);
      const x = col * w / cols;
      const width = w / cols;
      const height = bottom - y;
      const split = !regular && height > 31 && width > 28;
      const band = split ? Math.round(height * (n % 2 ? .29 : .4)) : 0;
      tiles.push({ x, y, w: width, h: height-band, kind });
      if (band) tiles.push({ x, y: bottom-band, w: width, h: band, kind: n % 3 ? 'ram' : kind === 'lane' ? 'control' : 'lane' });
      y = bottom;
    }
  }
  return tiles;
}

export function Surface({ prefix, id, w, h }: { prefix: string; id: string; w: number; h: number }) {
  if (w < 7 || h < 7) return null;
  return <g pointerEvents="none">
    {regions(id, w, h).map((tile, i) => <g key={i} transform={`translate(${tile.x} ${tile.y})`}>
      <rect x="1" y="1" width={tile.w-2} height={tile.h-2} fill={`url(#${prefix}${tile.kind})`} stroke="#10171f" strokeWidth="2"/>
      <path d={`M0 ${tile.h}V0H${tile.w}`} fill="none" stroke="#fdd594" strokeWidth=".8"/>
    </g>)}
    {w > 110 && h > 90 && !banks.includes(id) && <g fill="none" strokeLinejoin="round">
      {[0,1,2].map(i => {
        const d = `M${w*.22+i*3} 0v${h*.21-i*3}l${Math.min(w,h)*.12} ${Math.min(w,h)*.12}V${h*.7-i*3}l${-Math.min(w,h)*.12} ${Math.min(w,h)*.12}V${h}`;
        return <g key={i}>
          <path d={d} stroke="#161616" strokeWidth="2.6"/>
          <path d={d} stroke="#fbd394" strokeWidth="1.2"/>
        </g>;
      })}
    </g>}
    <rect width={w} height={h} fill={`url(#${prefix}light)`}/>
    <rect x="1.5" y="1.5" width={w-3} height={h-3} stroke={`url(#${prefix}metal)`} strokeWidth=".8" fill="none"/>
  </g>;
}

export function Frame({ prefix, w, h }: { prefix: string; w: number; h: number }) {
  const metal = `url(#${prefix}metal)`;
  return <g>
    <rect x="-12" y="-12" width={w+24} height={h+24} fill="#302b28" stroke={metal} strokeWidth="2"/>
    <rect x="-3" y="-3" width={w+6} height={h+6} fill="#080f17" stroke={metal}/>
    {[0,1,2,3].map(i => {
      const length = i % 2 ? h : w;
      const n = Math.round(length / 11);
      return <g key={i} transform={`translate(${i===1||i===2?w:0} ${i>=2?h:0}) rotate(${90*i})`}>
        {Array.from({length:n}, (_, j) => <rect key={j} x={(j+.5)*length/n-3.5} y="-10" width="7" height="5" fill={metal}/>)}
      </g>;
    })}
    <path d="M-11 -11h9l-9 9Z" fill="#fff3c9"/>
  </g>;
}
