import { useState } from 'react';
import { boundToContract, fmtMoney } from '../../sim';
import { stage, targetPrice } from '../../sim/products/lifecycle';
import { validPrice } from '../../sim/products/limits';
import { t } from '../../i18n/t';
import type { Product } from '../../types/state';
import { ask, pushToast, useShell } from '../game/store';
import { dispatch } from '../game/engine';

const actions = {margin:'batchMargin', free:'batchFree', watch:'batchWatch', retire:'batchStop', clear:'batchClear'};
type Choice = keyof typeof actions;
export function Portfolio({list}: {list:Product[]}) {
  const {sh,bump} = useShell();
  const S = sh.S!;
  const [action, choose] = useState<Choice>('margin');
  const [value, change] = useState('40');
  const [open, toggle] = useState(false);
  const target = Number(value);
  const sale = list.filter(p=>p.status === 'sale');
  if (!sale.length) return null;
  const rows = sale.filter(p => {
    if (action === 'retire') return stage(p)==='decline' && !boundToContract(S,p.id);
    if (action === 'clear') return p.marginTarget !== undefined || p.retireOnDecline;
    if (action === 'free') return p.lines > 0;
    return true;
  });
  const n = rows.length;
  const pricing = action === 'margin';
  const invalid = pricing && (!value || !Number.isInteger(target) || target < 0 || target > 95 || rows.some(p => !validPrice(targetPrice(p,target))));
  function apply() {
    const label = t(actions[action]) + (pricing ? ' ' + target + '%' : '');
    ask(sh,t('batchAsk',{action:label,n}),()=>{
      const r = dispatch(S, {t:'portfolio',ids:rows.map(p=>p.id),action,target: pricing ? target : undefined});
      pushToast(sh,t(r.ok ? 'batchOk' : 'batchFail',{n}),r.ok ? 'good' : 'warn');
    },bump);
  }
  return <details data-testid="batch" className="text-xs mb-3" onToggle={e=>toggle(e.currentTarget.open)}>
    <summary className="text-accent cursor-pointer">{t('portfolio')} · {sale.length}</summary>
    {open && <div className="bg-bg2 border border-line p-3 mt-2">
      <div className="flex flex-wrap gap-2 items-center">
        <select className="field" data-testid="batch-action" aria-label={t('portfolio')} value={action} onChange={e=>choose(e.target.value as Choice)}>
          {Object.entries(actions).map(([k,v])=><option key={k} value={k}>{t(v)}</option>)}
        </select>
        {pricing && <label><input type="number" min={0} max={95} aria-label={t('margin')} className="field w-20" value={value}
          onChange={e=>change(e.target.value)} data-testid="batch-target"/> %</label>}
        <button className="btn primary" data-testid="batch-apply" disabled={!n || invalid} onClick={apply}>{t('batchGo',{n})}</button>
      </div>
      <p className="text-muted my-2">{t('batchNote')}</p>
      {(action==='watch'||action==='retire') && <p className="mb-1 text-warn">{t('batchRetire')}</p>}
      <div className="max-h-32 overflow-auto">
        {rows.map(p=><div key={p.id} className="flex gap-3 justify-between py-1 border-t border-line num">
          <span className="truncate">{p.name}</span>
          {p.retireOnDecline && <span>{t('batchWatch')}</span>}
          <span className="ml-auto">{p.marginTarget !== undefined && '◎ '+p.marginTarget+'% · '}{fmtMoney(p.price)}
            {pricing && !invalid && <b className="text-accent"> → {fmtMoney(targetPrice(p,target))}</b>}
          </span>
        </div>)}
      </div>
    </div>}
  </details>;
}
