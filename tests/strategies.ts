// Paired experiments. Each policy starts with identical capital, founder and market conditions.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import { newGame, step, gameYear, rivalActive, rivalValuation, valuation } from '../src/sim/index.ts';
import { makeBot, type DecisionLog, type Specialization } from './bot.ts';
import type { GameState } from '../src/types/state.ts';

const controls = ['volume','rusher','fabless_pro','foundry','industrial','premium'] as const;
const alternatives = ['volume_value','industrial_stock'] as const;
const pricing = ['volume_stock'] as const;
type Policy = typeof controls[number] | typeof alternatives[number] | typeof pricing[number];
const finance = ['industrial_stock','rusher','fabless_pro','volume_stock','foundry','premium'] as const;
const suites = { controls, alternatives, pricing, finance, paired: [...controls,...alternatives] };
const suite = process.argv[3] ?? 'controls';
if (suite !== 'controls' && suite !== 'alternatives' && suite !== 'paired' && suite !== 'pricing' && suite !== 'finance') throw Error('Invalid suite');
const policies: readonly Policy[] = suites[suite];
const offset = Number(process.argv[4] ?? 0);
if (!Number.isSafeInteger(offset) || offset<0 || offset>100000) throw Error('Invalid seed offset');
const report = new URL('../reports/',import.meta.url);
function monitor(S:GameState, policy:string, seed:number) {
  const months:object[] = [], decisions:object[] = [];
  const trace:DecisionLog = (command,reason,accepted)=>{
    decisions.push({day:S.day,reason,accepted,command:structuredClone(command)});
  };
  let last = S.months.at(-1), losses = 0, afterSales = false;
  let firstLoss:string|undefined, firstTradingLoss:string|undefined;
  const close = ()=>{
    const m=S.months.at(-1);
    if (!m || m===last) return;
    last=m;
    const x=m.detail?.expense ?? m.expenseTotals ?? {};
    const purchases=(x.expansion||0)+(x.license||0);
    const contribution=m.income-(x.wafers||0)-(x.contract_qual||0)-(x.royalty||0);
    const date=m.y+'-'+String(m.m).padStart(2,'0');
    months.push({date,day:S.day,income:m.income,direct:m.direct,net:m.net,purchases,
      netExPurchases:m.net+purchases,contribution,expenses:x,cash:S.company.cash,debt:S.company.debt,
      lines:S.fab.lines,used:S.fab.used,stock:S.inventoryValue,decisions:decisions.splice(0)});
    if (m.income>0 && !afterSales) { afterSales=true; losses=0; }
    losses=m.net<0 ? losses+1 : 0;
    if (losses===3) {
      firstLoss??=date;
      if (afterSales) firstTradingLoss??=date;
    }
  };
  const save=()=>{
    mkdirSync(report,{recursive:true});
    writeFileSync(new URL('months-'+policy+'-'+seed+'.json',report),
      JSON.stringify({seed,policy,firstLoss,firstTradingLoss,months,openMonth:S.month,decisions}));
  };
  return {trace,close,save};
}
function play(policy:Policy, seed:number) {
  const S = newGame({difficulty:'normal',seed,histRivals:true,dynamicMarket:true,name:'Bench',founder:'Bench'});
  const baseline = policy==='rusher' || policy==='fabless_pro';
  const history=seed===1000 ? monitor(S,policy,seed) : undefined;
  const act = makeBot(S,baseline ? policy : 'bot','current', baseline ? undefined : policy as Specialization,history?.trace);
  let leases=0, external=0;
  while (!S.gameOver && gameYear(S)<2031) {
    if (S.day % 30 === 1) act();
    step(S,1);
    history?.close();
    if (S.foundry?.bizModel === 'foundry' && S.foundry.leasedOutLines>0) leases++;
    if (S.foundry?.bizModel === 'fabless') external++;
  }
  if (!S.gameOver || !Number.isFinite(S.gameOver.score)) throw Error('Incomplete campaign');
  history?.save();
  const leader = S.rivals.filter(rivalActive).sort((a,b)=>rivalValuation(S,b)-rivalValuation(S,a))[0];
  return {seed,policy,reason:S.gameOver.reason,score:S.gameOver.score,rank:S.gameOver.pos,year:gameYear(S),
    ...(suite === 'finance' ? {
      value:valuation(S), cash:S.company.cash, debt:S.company.debt,
      annualProfit:S.months.slice(-12).reduce((sum,m)=>sum+m.net,0),
      leader:leader && {id:leader.id,value:rivalValuation(S,leader),cash:leader.cash,debt:leader.debt||0,
        annualProfit:leader.profit12?.reduce((a,b)=>a+b,0),sales:leader.rev12.reduce((a,b)=>a+b,0)},
    } : {}),
    units:S.stats.cpusSold,revenue:S.stats.totalRevenue,leases,external,
    ...(suite === 'controls' ? {} : {net:S.months.reduce((sum,m)=>sum+m.net,0),
      direct:S.stats.contractRevenue ?? 0,contractProfit:S.stats.contractProfit ?? 0})};
}

const n = Number(process.argv[2] ?? 2);
if (!Number.isInteger(n) || n<1 || n>100) throw Error('Provide 1 to 100 seeds');
if (process.argv[5] === '--child') {
  const index = Number(process.argv[6]);
  const policy = policies[index%policies.length];
  const seed = 1000+7919*(offset+Math.floor(index/policies.length));
  console.log(JSON.stringify(play(policy,seed)));
} else {
  const results: ReturnType<typeof play>[] = [];
  let cursor=0;
  const worker = async()=>{
    while (cursor<n*policies.length) {
      const job = cursor++;
      const args = [...process.execArgv,fileURLToPath(import.meta.url),String(n),suite,String(offset),'--child',String(job)];
      const {stdout} = await promisify(execFile)(process.execPath,args,{windowsHide:true});
      const result = JSON.parse(stdout);
      results[job]=result;
      console.log(job,result.policy,result.seed,result.reason,result.score);
    }
  };
  await Promise.all([worker(),worker(),worker()]);
  mkdirSync(report,{recursive:true});
  const suffix = suite==='controls' && !offset ? '' : '-'+suite+'-'+offset;
  writeFileSync(new URL('strategies'+suffix+'.json',report),JSON.stringify(results,null,2));
  for (const policy of policies) {
    const rows = results.filter(r=>r.policy===policy);
    const scores = rows.map(r=>r.score).sort((a,b)=>a-b);
    console.log(policy, 'finished',rows.filter(r=>r.reason==='end').length,'of',n,'wins',rows.filter(r=>r.rank===1 && r.reason==='end').length,
      'median',Math.round((scores[Math.floor((n-1)/2)]+scores[Math.floor(n/2)])/2));
  }
}
