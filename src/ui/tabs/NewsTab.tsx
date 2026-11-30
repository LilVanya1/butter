import { t } from '../../i18n/t';
import { newsText } from '../../i18n/news';
import { fmtDate } from '../../sim';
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
  const keys = ['all', 'company', 'rivals', ...(S.histRivals ? ['chronicle'] : []), 'world', 'reports'];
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
      <ul className="list-none p-0 m-0 text-xs">
        {list.map((n, i) => (
          <li key={i} className="py-1.5 border-b border-line/40">
            <span className="text-muted font-mono mr-1.5">{fmtDate(n.day)}</span>
            {newsText(S, n)}
          </li>
        ))}
      </ul>
    </Card>
  );
}
