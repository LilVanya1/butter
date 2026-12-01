import { t } from '../../i18n/t';
import { newsText } from '../../i18n/news';
import { commandKey, fmtDate, fmtMoney } from '../../sim';
import { techName } from '../../i18n/names';
import type { Command } from '../../types/commands';
import type { GameState } from '../../types/state';
import { Card } from '../chrome/Kit';
import { useShell } from '../game/store';

const NEWS_CAT: Record<string, string[]> = {
  company: ['info', 'good', 'warn', 'bad', 'tip'],
  rivals: ['rival', 'chronicle'],
  chronicle: ['chronicle'],
  world: ['world', 'flavour'],
  reports: ['report'],
};

export function NewsTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const keys = ['all', 'company', 'rivals', ...(S.histRivals ? ['chronicle'] : []), 'world', 'reports', 'log'];
  const list = S.news.filter((n) => sh.newsFilter === 'all' || (NEWS_CAT[sh.newsFilter] || []).includes(n.t)).slice(0, 250);
  return (
    <Card title={t('tab_news')}>
      <div className="flex gap-1 flex-wrap mb-2">
        {keys.map((k) => (
          <button
            key={k}
            className={'btn ' + (sh.newsFilter === k ? 'primary' : '')}
            onClick={() => {
              sh.newsFilter = k;
              bump();
            }}
          >
            {t('n_' + k)}
          </button>
        ))}
      </div>
      {sh.newsFilter === 'log' ? (
        <ActionLog S={S} />
      ) : (
      <ul className="list-none p-0 m-0 text-xs">
        {list.map((n, i) => (
          <li key={i} className="py-1.5 border-b border-line/40">
            <span className="text-muted font-mono mr-1.5">{fmtDate(n.day)}</span>
            {newsText(S, n)}
          </li>
        ))}
      </ul>
      )}
    </Card>
  );
}

// 0.0.2b: the command log (S.log). Every player action is recorded; setup + log replays the game exactly.
function ActionLog({ S }: { S: GameState }) {
  const log = (S.log || []).slice(-300).reverse();
  const prod = (pid: number) => [...S.products, ...S.projects].find((p) => p.id === pid)?.name || '#' + pid;
  const detail = (c: Command): string => {
    switch (c.t) {
      case 'research': return techName(c.cat, c.id);
      case 'design': return (c.spec.name || '') + ' · ' + techName('node', c.spec.node) + (c.spec.base !== undefined ? ' · ' + t('derivBadge') : '');
      case 'price': return prod(c.pid) + ' → ' + fmtMoney(c.v);
      case 'invest': case 'lines': return prod(c.pid) + ' → ' + c.v;
      case 'cancel': case 'disc': case 'resume': case 'delete': return prod(c.pid);
      case 'rdBudget': case 'loan': case 'repay': return fmtMoney(c.v);
      case 'expand': case 'sell': return String(c.n);
      case 'campaign': return c.id;
      default: return '';
    }
  };
  return (
    <>
      <p className="text-muted text-[11px]">{S.logFrom ? t('logPartial', { d: fmtDate(S.logFrom) }) : t('logNote', { n: (S.log || []).length })}</p>
      <ul className="list-none p-0 m-0 text-xs">
        {log.map((e, i) => (
          <li key={i} className="py-1 border-b border-line/40">
            <span className="text-muted font-mono mr-1.5">{fmtDate(e.d)}</span>
            <b>{t(commandKey(e.c))}</b> <span className="text-muted">{detail(e.c)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
