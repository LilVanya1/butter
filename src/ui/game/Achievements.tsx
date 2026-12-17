import { fmtDate } from '../display';
// 0.0.3b: cosmetic achievements panel (overview tab). Opening it marks everything as seen.
import { useEffect } from 'react';
import { ACHIEVEMENTS } from '../../data/achievements';
import { getLang } from '../../i18n/lang';
import { t } from '../../i18n/t';

import type { GameState } from '../../types/state';
import { Icon } from '../chrome/Icons';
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
      <h2 className="m-0 mb-2 text-[14px] font-semibold flex items-center gap-1.5">
        <Icon name="trophy" size={15} className="text-warn" /> {t('ach_title')} <span className="num text-muted text-xs font-normal">{n} / {ids.length}</span>
      </h2>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
        {ids.map((id) => {
          const a = ACHIEVEMENTS[id];
          const d = got[id];
          return (
            <div
              key={id}
              className={'rounded-md border px-2 py-1 text-[11px] flex items-center gap-1.5 truncate ' + (d !== undefined ? 'border-warn/60 bg-warn-tint text-ink' : 'border-line text-muted opacity-60')}
              data-tip={(d !== undefined ? fmtDate(d) + ' · ' : '') + a[2 + L]}
            >
              {d !== undefined ? <Icon name="trophy" size={13} className="text-warn" /> : <Icon name="lock" size={13} />}
              <b className="font-medium truncate">{d !== undefined ? a[L] : t('ach_locked')}</b>
            </div>
          );
        })}
      </div>
    </div>
  );
}
