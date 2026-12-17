// 0.0.5b: left sidebar with four groups instead of eleven flat tabs; collapses to an icon rail on narrow windows.
import { t } from '../../i18n/t';
import { effectiveFoundryLines } from '../../sim';
import { Icon } from '../chrome/Icons';
import { useShell } from './store';

export const NAV: { g: string; tabs: string[] }[] = [
  { g: 'nav_hq', tabs: ['overview', 'news'] },
  { g: 'nav_rnd', tabs: ['research', 'design', 'progress', 'products'] },
  { g: 'nav_deals', tabs: ['contracts', 'market', 'marketing'] },
  { g:'nav_help', tabs:['catalog'] },
  { g: 'nav_ops', tabs: ['factory', 'finance'] },
];
export const NAV_ORDER = NAV.flatMap((x) => x.tabs);

export function TabNav() {
  const { sh, bump } = useShell();
  const S = sh.S;
  if (!S) return null;
  const newAch = Object.keys(S.fun?.ach || {}).length - sh.achSeen;
  const counts: Record<string, number> = {
    progress: S.projects.length,
    research: S.researching.length,
    contracts: S.contracts?.tenders.filter((x) => x.status === 'open').length || 0,
    products: S.products.filter((p) => p.status === 'sale').length,
  };
  const cap = effectiveFoundryLines(S);
  const used = S.fab.used || 0;
  const load = cap > 0 ? used / cap : 0;
  return (
    <nav className="w-[208px] max-[1180px]:w-[56px] shrink-0 flex flex-col border-r border-line bg-bg2 overflow-y-auto overflow-x-hidden" aria-label="sections">
      <div className="flex-1 px-2 py-2">
        {NAV.map((grp) => (
          <div key={grp.g} className="mb-2">
            <div className="caps px-2 pt-1 pb-1 max-[1180px]:hidden">{t(grp.g)}</div>
            <div className="hidden max-[1180px]:block h-px bg-line mx-1 my-1.5" />
            {grp.tabs.map((k) => {
              const on = sh.tab === k;
              const n = counts[k] || 0;
              return (
                <button
                  key={k}
                  data-testid={'tab-' + k}
                  data-tip={t('tab_' + k)}
                  className={
                    'w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 mb-0.5 text-left cursor-pointer border transition-colors max-[1180px]:justify-center max-[1180px]:px-0 ' +
                    (on ? 'bg-accent-tint border-accent/70 text-ink font-semibold' : 'border-transparent text-ink2 hover:bg-panel hover:text-ink')
                  }
                  onClick={() => { sh.tab = k; bump(); }}
                >
                  <span className="relative">
                    <Icon name={k==='catalog'?'news':k} size={17} className={on ? 'text-accent' : 'text-muted'} />
                    {n ? <i className="hidden max-[1180px]:block absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-violet" /> : null}
                  </span>
                  <span className="flex-1 truncate max-[1180px]:hidden">{t('tab_' + k)}</span>
                  {k === 'overview' && newAch > 0 ? <span className="chip border-warn/60 text-warn max-[1180px]:hidden">★{newAch}</span> : null}
                  {n ? <span className="num text-[10px] min-w-5 text-center rounded-full border border-violet/60 text-violet px-1 max-[1180px]:hidden">{n}</span> : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="m-2 rounded-lg border border-line bg-panel px-2.5 py-2 max-[1180px]:hidden" data-tip={t('hud_keys')}>
        <div className="caps">{t('hud_load')}</div>
        <div className={'num font-bold text-[13px] ' + (load > 0.95 ? 'text-warn' : 'text-good')}>
          {Math.round(load * 100)}% · {used.toFixed(1)} / {cap.toFixed(cap % 1 ? 1 : 0)}
        </div>
        <div className="mt-1 h-1.5 rounded-full bg-bg2 overflow-hidden">
          <i className="block h-full bg-good" style={{ width: Math.min(100, load * 100) + '%' }} />
        </div>
        <div className="text-[10px] text-muted mt-1 leading-tight">{t('hud_keys')}</div>
      </div>
    </nav>
  );
}
