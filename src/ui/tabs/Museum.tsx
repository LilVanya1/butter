import { useState } from 'react';
import { ACHIEVEMENTS } from '../../data/achievements';
import { getLang } from '../../i18n/lang';
import { t } from '../../i18n/t';
import { dateOf, fmtDate, fmtFreq, fmtMoney, fmtPerf } from '../../sim';
import type { GameState } from '../../types/state';
import { fmtNum } from '../display';
import { PackageView } from './PackageView';

export function Museum({S}: {S:GameState}) {
  const [open, toggle] = useState(false);
  const count = S.products.length + (S.museum?.length || 0);
  if (!count) return null;
  return <details onToggle={e=>toggle(e.currentTarget.open)} data-testid="museum" className="card text-xs">
    <summary className="text-accent cursor-pointer">{t('msTitle')} · {count}</summary>
    {open && <Collection S={S}/>}
  </details>;
}

function Collection({S}:{S:GameState}) {
  const [decade, filter] = useState('');
  const [pid, select] = useState(-1);
  const all = [...S.products,...S.museum ?? []].sort((a,b)=>a.launch-b.launch || a.id-b.id);
  const era = (day:number)=>String(Math.floor(dateOf(day).y/10)*10);
  const rows = all.filter(p=>!decade || era(p.launch) === decade);
  const p = rows.find(p=>p.id === pid) ?? rows[0];
  const milestones = Object.entries(S.fun?.ach ?? {}).filter(([key,day])=>ACHIEVEMENTS[key] && (!decade || era(day)===decade)).sort((a,b)=>a[1]-b[1]);
  return <section className="mt-3">
    <div className="flex flex-wrap gap-1">
      {['',...new Set(all.map(q=>era(q.launch)))].map(d=><button key={d} className={'btn sm '+(d===decade?'primary':'')} onClick={()=>filter(d)}>{d || t('all')}</button>)}
    </div>
    <div className="grid md:grid-cols-[1fr_1.25fr_1fr] gap-4 mt-3">
      <div>
        <b>{t('msReleases')} · {rows.length}</b>
        <div className="max-h-72 overflow-auto mt-2">
          {rows.map(q=><button className={'block w-full text-left py-1.5 px-2 truncate cursor-pointer hover:bg-raise '+(p===q?'bg-accent-tint text-accent':'')} key={q.id}
            onClick={()=>select(q.id)}>{fmtDate(q.launch)}　{q.name}</button>)}
        </div>
      </div>
      {p && <div className="min-w-0">
        <PackageView key={p.id} p={p} mark={p.brand || S.company.name} logo={S.company.logo}/>
        <div className="mt-2 text-center num" data-testid="exhibit"><b>{p.name}</b> · {fmtFreq(p.spec.freq)} · {fmtPerf(p.perf)}
          <div className="text-muted">{fmtDate(p.launch)} · {t('p_sold')} {fmtNum(p.sold)} · {fmtMoney(p.revenue)}</div>
        </div>
      </div>}
      <div><b>{t('msDates')}</b>
        <div className="max-h-72 overflow-auto mt-2">
          {!milestones.length && t('msNoAward')}
          {milestones.map(([k,d])=><div className="border-l border-line pl-3 mb-2" key={k}>
            <span className="text-warn num">{fmtDate(d)}</span>
            <div>{ACHIEVEMENTS[k][getLang()==='en'?1:0]}</div>
          </div>)}
        </div>
      </div>
    </div>
  </section>;
}
