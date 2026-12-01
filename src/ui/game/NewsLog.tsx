// Bottom news ticker and toasts.
import { fmtDate } from '../../sim';
import { useShell } from './store';

export function NewsLog() {
  const { sh, bump } = useShell();
  return (
    <aside className={'relative border-t border-line bg-[#090d14]/95 overflow-y-auto ' + (sh.logOpen ? 'h-28' : 'h-6 overflow-hidden')}>
      <button className="btn sticky top-0 float-right m-1 text-[11px] py-0" onClick={() => { sh.logOpen = !sh.logOpen; bump(); }}>
        {sh.logOpen ? '▾' : '▴'}
      </button>
      <ul className="font-mono text-[11px] px-3 py-1 list-none m-0">
        {sh.log.map((n, i) => (
          <li key={i} className={tone(n.t)}>
            [{fmtDate(n.day)}] {n.text}
          </li>
        ))}
      </ul>
    </aside>
  );
}

export function Toasts() {
  const { sh } = useShell();
  return (
    <div className="fixed top-24 right-3 z-50 flex flex-col gap-1.5">
      {sh.toasts.map((x) => (
        <div key={x.id} className={'max-w-[340px] rounded-lg border px-3 py-2 shadow-lg ' + toastCls(x.cls)}>
          {x.text}
        </div>
      ))}
    </div>
  );
}

const TONES: Record<string, string> = {
  good: 'text-[#a6f3c8]', bad: 'text-[#ffb0b0]', warn: 'text-[#ffd98a]', rival: 'text-[#b9c7ff]', world: 'text-[#9fe6ff]',
  chronicle: 'text-[#f3d9a4]', report: 'text-[#e7c6ff]', flavour: 'text-[#8d9ab0] italic', tip: 'text-[#7ff0d8]', fun: 'text-[#ffb3e6]',
};
function tone(t: string) {
  return TONES[t] || '';
}

const TOASTS: Record<string, string> = {
  good: 'bg-[#133a2a] border-good', bad: 'bg-[#3f171b] border-bad', warn: 'bg-[#3a2f13] border-warn',
  muted: 'bg-[#1a2130] border-line text-muted', fun: 'bg-[#3a1736] border-[#ff7eb6]',
};
function toastCls(c: string) {
  return TOASTS[c] || 'bg-[#17324a] border-blue';
}
