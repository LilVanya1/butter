import { useEffect, useState } from 'react';

/** One fixed-position tooltip for every element with `data-tip` — never clipped by scroll containers. */
export function TipLayer() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number; below: boolean } | null>(null);
  useEffect(() => {
    const over = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.('[data-tip]') as HTMLElement | null;
      const text = el?.getAttribute('data-tip');
      if (!el || !text) { setTip(null); return; }
      const r = el.getBoundingClientRect();
      const below = r.top < 90;
      setTip({ text, x: Math.min(window.innerWidth - 170, Math.max(170, r.left + r.width / 2)), y: below ? r.bottom + 6 : r.top - 6, below });
    };
    const hide = () => setTip(null);
    document.addEventListener('mouseover', over);
    document.addEventListener('scroll', hide, true);
    document.addEventListener('mousedown', hide);
    return () => {
      document.removeEventListener('mouseover', over);
      document.removeEventListener('scroll', hide, true);
      document.removeEventListener('mousedown', hide);
    };
  }, []);
  if (!tip) return null;
  return (
    <div
      role="tooltip"
      className="fixed z-[70] pointer-events-none max-w-[320px] rounded-md border border-line2 bg-panel2 px-2.5 py-1.5 text-[12px] leading-snug text-ink2 shadow-[0_8px_24px_rgba(0,0,0,0.5)] whitespace-pre-line"
      style={{ left: tip.x, top: tip.y, transform: `translate(-50%, ${tip.below ? '0' : '-100%'})` }}
    >
      {tip.text}
    </div>
  );
}
