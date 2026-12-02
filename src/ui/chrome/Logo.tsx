import type { ReactNode } from 'react';
import type { Logo as LogoData } from '../../types/state';

export function logoColor(logo: LogoData): string {
  return 'hsl(' + logo.h + ',' + logo.s + '%,' + logo.l + '%)';
}

export function Logo({ logo, size = 40, letter }: { logo: LogoData; size?: number; letter?: string }) {
  const c = logoColor(logo);
  const ink = logo.l > 62 ? '#111' : '#fff';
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
  return (
    <svg className="inline-block align-middle" width={size} height={size} viewBox="0 0 100 100">
      {shape}
      {letter ? (
        <text x="50" y={logo.shape === 'triangle' ? 74 : 63} textAnchor="middle" fontSize="36" fontWeight="700" fill={ink}>
          {letter}
        </text>
      ) : null}
    </svg>
  );
}
