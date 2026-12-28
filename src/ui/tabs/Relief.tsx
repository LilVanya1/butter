import { t } from '../../i18n/t';
import { fmtDate, fmtMoney, interestRate } from '../../sim';
import { RELIEF_DAYS, RELIEF_INTERVAL } from '../../sim/finance/actions';
import { dispatch } from '../game/engine';
import { ask, pushToast, useShell } from '../game/store';

export function Relief() {
  const {sh,bump} = useShell();
  const S = sh.S!, c = S.company;
  const start = c.reliefStart;
  const end = start === undefined ? -1 : start + RELIEF_DAYS;
  const next = start === undefined ? -1 : start + RELIEF_INTERVAL;
  const due = c.debt * interestRate(S) / 2;
  const projects = S.projects.filter(p=>p.invest > .5 && !p.waiting);
  const budget = Math.floor(c.rdBudget / 2);
  const savings = (c.rdBudget-budget)/30 + projects.reduce((n,p)=>n+p.baseDaily*(p.invest-.5),0);
  const cut = t('reliefCut',{amount:fmtMoney(savings)});
  const quote = t('reliefLoan')+' '+t('reliefQuote',{save:fmtMoney(due),debt:fmtMoney(due*1.1)});
  const reduce = ()=>ask(sh,cut,()=>{
    if (budget<c.rdBudget) dispatch(S,{t:'rdBudget',v:budget});
    for (const p of projects) dispatch(S,{t:'invest',pid:p.id,v:.5});
  },bump);
  const begin = ()=>ask(sh,quote,()=>{
    if (!dispatch(S,{t:'refinance'}).ok) pushToast(sh,t('batchFail'),'warn');
  },bump);
  return <details data-testid="relief" className="text-xs mt-2">
    <summary className="cursor-pointer text-accent">{t('reliefPlan')}
      {c.debt>0 && end>S.day && ' · '+t('reliefNow',{date:fmtDate(end)})}
    </summary>
    {c.debt>0 && <div className="flex flex-wrap gap-2 items-center my-2">
      {next>S.day ? t('reliefAgain',{date:fmtDate(next)}) : <>
        <span className="max-w-2xl">{quote}</span>
        <button data-testid="refinance" className="btn sm" onClick={begin}>{t('reliefTitle')}</button>
      </>}
    </div>}
    {savings>0 && <div className="flex flex-wrap gap-2 items-center my-2"><span>{cut}</span>
      <button data-testid="cut-spend" className="btn sm" onClick={reduce}>{t('reliefReduce')}</button>
    </div>}
    {S.fab.lines>0 && <button className="btn sm" onClick={()=>{sh.tab='factory';bump();}}>{t('reliefSell')} →</button>}
  </details>;
}
