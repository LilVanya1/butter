import { fmtDate } from '../display';
// Bottom event ticker (36 px collapsed / 168 px open) and toasts. Every line carries a symbol as well as a colour.
import { t } from '../../i18n/t';

import { Icon } from '../chrome/Icons';
import { dismissToast, logText, useShell } from './store';

export const SYM: Record<string, string> = {
  good: '✓', bad: '!', warn: '!', rival: '◆', world: '●', chronicle: '★', report: '▲', flavour: '·', tip: '›',
};
const TONES: Record<string, string> = {
  good: 'text-good', bad: 'text-bad', warn: 'text-warn', rival: 'text-[#b9c7ff]', world: 'text-[#9fe6ff]',
  chronicle: 'text-[#f3d9a4]', report: 'text-violet', flavour: 'text-muted', tip: 'text-accent',
};
export const toneOf = (k: string) => TONES[k] || 'text-ink2';

export function NewsLog() {
  const { sh, bump } = useShell();
  const last = sh.log[0]; // log is newest-first
  const toggle = () => { sh.logOpen = !sh.logOpen; bump(); };
  return (
    <aside className={'relative shrink-0 border-t border-line bg-bg2 ' + (sh.logOpen ? 'h-[168px]' : 'h-9')} data-testid="ticker">
      <button className="btn sm absolute right-2 top-1.5 z-10" data-testid="log-toggle" onClick={toggle}>
        <Icon name={sh.logOpen ? 'chevDown' : 'chevUp'} size={13} />
        {sh.logOpen ? t('log_close') : t('log_open', { n: sh.log.length })}
      </button>
      {sh.logOpen ? (
        <ul className="font-mono text-[11px] leading-[18px] px-3 py-1.5 pr-36 list-none m-0 h-full overflow-y-auto flex flex-col-reverse">
          {sh.log.map((n, i) => (
            <li key={sh.log.length - i} className={toneOf(n.t)}>
              <span className="text-muted">[{fmtDate(n.day)}]</span> {SYM[n.t] || '·'} {logText(sh, n)}
            </li>
          ))}
        </ul>
      ) : (
        <div className="font-mono text-[11px] h-full flex items-center px-3 pr-36 truncate cursor-pointer" onClick={toggle}>
          {last ? (
            <span className={'truncate ' + toneOf(last.t)}>
              <span className="text-muted">[{fmtDate(last.day)}]</span> {SYM[last.t] || '·'} {logText(sh, last)}
            </span>
          ) : (
            <span className="text-muted">{t('log_empty')}</span>
          )}
        </div>
      )}
    </aside>
  );
}

export function Toasts() {
  const { sh } = useShell('ui');
  return (
    <div data-testid="toasts" hidden={!!sh.modal} className="pointer-events-none fixed bottom-12 left-1/2 -translate-x-1/2 z-40 [body:has(dialog[open])_&]:hidden flex flex-col gap-1.5">
      {sh.toasts.map((x) => (
        <div key={x.id} className={'flex items-start gap-2 max-w-[360px] rounded-lg border px-3 py-2 text-[12px] font-medium shadow-[0_8px_24px_rgba(0,0,0,0.45)] ' + toastCls(x.cls)}>
          <span>{TSYM[x.cls] || '★'} {x.text}</span>
          <button type="button" className="pointer-events-auto cursor-pointer text-base leading-5 w-5 shrink-0" aria-label={t('close')} onClick={() => dismissToast(sh, x.id)}>×</button>
        </div>
      ))}
    </div>
  );
}

const TSYM: Record<string, string> = { good: '✓', bad: '!', warn: '!', muted: '·' };
const TOASTS: Record<string, string> = {
  good: 'bg-good-tint border-good/70 text-good', bad: 'bg-bad-tint border-bad/70 text-[#ffb0b0]', warn: 'bg-warn-tint border-warn/70 text-warn',
  muted: 'bg-panel2 border-line text-muted',
};
function toastCls(c: string) {
  return TOASTS[c] || 'bg-blue-tint border-blue/60 text-blue';
}
