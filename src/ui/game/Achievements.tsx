// 0.0.3b: cosmetic achievements panel (overview tab). Opening it marks everything as seen.
import { useEffect } from 'react';
import { ACHIEVEMENTS } from '../../data/achievements';
import { getLang } from '../../i18n/lang';
import { t } from '../../i18n/t';
import { fmtDate } from '../../sim';
import type { GameState } from '../../types/state';
import { useShell } from './store';

export function Achievements({ S }: { S: GameState }) {
  const { sh, bump } = useShell('ui');
  const got = S.fun?.ach || {};
  const n = Object.keys(got).length;
  useEffect(() => {
    if (sh.achSeen !== n) { sh.achSeen = n; bump(); }
  }, [n, sh, bump]);
  const L = getLang() === 'en' ? 1 : 0;
  const ids = Object.keys(ACHIEVEMENTS).sort((a, b) => (got[a] === undefined ? 1 : 0) - (got[b] === undefined ? 1 : 0) || (got[a] ?? 0) - (got[b] ?? 0));
  return (
    <div className="card" data-testid="achievements">
      <h3 className="m-0 mb-2">🏆 {t('ach_title')} <span className="text-muted text-xs font-normal">{t('ach_count', { n, m: ids.length })}</span></h3>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))' }}>
        {ids.map((id) => {
          const a = ACHIEVEMENTS[id];
          const d = got[id];
          return (
            <div key={id} className={'rounded-md border px-2 py-1 text-xs ' + (d !== undefined ? 'border-warn bg-[#2a2310]' : 'border-line opacity-50')} title={a[2 + L]}>
              <span className="mr-1">{d !== undefined ? a[4] : '🔒'}</span>
              <b>{d !== undefined ? a[L] : t('ach_locked')}</b>
              <div className="text-muted text-[10px]">{d !== undefined ? fmtDate(d) + ' · ' + a[2 + L] : a[2 + L]}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
