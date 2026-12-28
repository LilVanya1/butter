import { t } from '../../i18n/t';
import { fmtDate, fmtMoney, interestRate, lineOpex, quoteSale, reservedLines, effectiveFoundryLines } from '../../sim';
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
  const spare = !S.fab.lines || S.foundry?.bizModel === 'fabless' || S.fab.used === undefined ? 0 : Math.max(0,Math.floor(effectiveFoundryLines(S) -
    Math.max(1,S.fab.used,reservedLines(S))));
  const idle = spare>0 && t('riskStock',{n:spare,cash:fmtMoney(quoteSale(S,spare).proceeds),v:fmtMoney(spare*lineOpex(S)*30)});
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
      {spare>0 && (S.months.at(-1)?.net ?? 0)<0 && <span className="text-warn"> · {t('toolIdle')} {spare} / {S.fab.lines}</span>}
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
    {idle && <p data-testid="spare-sale" className="my-2">{idle}</p>}
    {S.fab.lines>0 && <button className="btn sm" onClick={()=>{sh.tab='factory';bump();}}>{t('reliefSell')} →</button>}
  </details>;
}
