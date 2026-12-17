import { fmtDate } from '../display';
import { useState } from 'react';
import type { NewsItem } from '../../types/events';
import { t } from '../../i18n/t';
import { newsText } from '../../i18n/news';
import { commandKey, fmtMoney } from '../../sim';
import { techName } from '../../i18n/names';
import type { Command } from '../../types/commands';
import type { GameState } from '../../types/state';
import { Card, Seg, Tip } from '../chrome/Kit';
import { SYM, toneOf } from '../game/NewsLog';
import { useShell } from '../game/store';

const NEWS_CAT: Record<string, string[]> = {
  company: ['info', 'good', 'warn', 'bad', 'tip'],
  rivals: ['rival', 'chronicle'],
  chronicle: ['chronicle'],
  world: ['world', 'flavour'],
  reports: ['report'],
};

function group(n:NewsItem){
  if(['warn','bad'].includes(n.t)) return 'important';
  if(/contract|deal|tender|bid/i.test(n.k)) return 'deals';
  if(/launch|research|design|milestone|tech/i.test(n.k)) return 'development';
  return ['rival','world','report'].includes(n.t)?'markets':'other';
}
export function NewsTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const keys = ['all', 'company', 'rivals', ...(S.histRivals ? ['chronicle'] : []), 'world', 'reports', 'log'];
  const [filter,setFilter]=useState('');
  const [limit,more]=useState(100);
  const read=sh.readNews??=new Set();
  const unread=S.news.filter(n=>group(n)==='important'&&!read.has(JSON.stringify(n))).length;
  const list = S.news.filter(n=>!filter||group(n)===filter).filter((n) => sh.newsFilter === 'all' || (NEWS_CAT[sh.newsFilter] || []).includes(n.t));
  return (
    <Card
      title={t('tab_news')}
      right={<Seg value={sh.newsFilter} onChange={(k) => { sh.newsFilter = k; bump(); }} options={keys.map((k) => [k, t('n_' + k)] as [string, string])} />}
    >
      {sh.newsFilter!=='log' && <div className="flex flex-wrap gap-2 mb-3">
        <select className="field" aria-label={t('noticeCenter')} value={filter} onChange={e=>{setFilter(e.target.value);more(100);}}>
          <option value="">{t('noticeCenter')}</option>
          {['important','deals','development','markets','other'].map(g=><option key={g} value={g}>{t('notice_'+g)}</option>)}
        </select>
        <button className="btn" onClick={()=>{for(const n of list) read.add(JSON.stringify(n));bump();}}>{t('markRead')}</button>
        <span className="text-warn">{t('notice_important')} · {unread}</span>
      </div>}
      {sh.newsFilter === 'log' ? (
        <ActionLog S={S} />
      ) : (
      <ul className="list-none p-0 m-0 text-[12px]">
        {list.slice(0,limit).map((n, i) => (
          <li key={i} className={'grid grid-cols-[86px_14px_1fr] gap-1.5 items-baseline border-b border-line/40 px-1 py-1.5 hover:bg-panel2/50 ' + toneOf(n.t)}>
            <span className="num text-muted text-[11px]">{fmtDate(n.day)}</span>
            <span>{SYM[n.t] || '·'}</span>
            <button className="text-left" onClick={()=>{read.add(JSON.stringify(n));bump();}}>{!read.has(JSON.stringify(n))?'● ':''}{newsText(S, n)}</button>
          </li>
        ))}
      {limit<list.length && <li><button className="btn" onClick={()=>more(limit+100)}>{t('moreRows')}</button></li>}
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
      <p className="text-muted text-[11px] flex items-center gap-1">
        {(S.log || []).length} <Tip text={S.logFrom ? t('logPartial', { d: fmtDate(S.logFrom) }) : t('logNote', { n: (S.log || []).length })} />
      </p>
      <ul className="list-none p-0 m-0 text-[12px]">
        {log.map((e, i) => (
          <li key={i} className="py-1 border-b border-line/40">
            <span className="num text-muted mr-2">{fmtDate(e.d)}</span>
            <b>{t(commandKey(e.c))}</b> <span className="text-muted">{detail(e.c)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
