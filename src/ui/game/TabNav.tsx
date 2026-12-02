import { t } from '../../i18n/t';
import { TABS, useShell } from './store';

export function TabNav() {
  const { sh, bump } = useShell();
  const S = sh.S;
  if (!S) return null;
  const newAch = Object.keys(S.fun?.ach || {}).length - sh.achSeen;
  const badge = (n: number) => (n ? <em className="not-italic bg-violet text-black rounded-lg px-1 text-[10px] ml-1">{n}</em> : null);
  return (
    <nav className="flex gap-0.5 px-3 border-b border-line overflow-x-auto bg-[#0d121b]/95">
      {TABS.map((k) => (
        <button key={k} data-testid={'tab-' + k} className={'tab ' + (sh.tab === k ? 'active' : '')} onClick={() => { sh.tab = k; bump(); }}>
          {t('tab_' + k)}
          {k === 'progress' ? badge(S.projects.length) : null}
          {k === 'research' ? badge(S.researching.length) : null}
          {k === 'contracts' ? badge(S.contracts?.tenders.filter((x) => x.status === 'open').length || 0) : null}
          {k === 'overview' && newAch > 0 ? <em className="not-italic bg-warn text-black rounded-lg px-1 text-[10px] ml-1">🏆{newAch}</em> : null}
        </button>
      ))}
    </nav>
  );
}
