// Paired experiments. Each policy starts with identical capital, founder and market conditions.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import { newGame, step, gameYear } from '../src/sim/index.ts';
import { makeBot, type Specialization } from './bot.ts';

const policies = ['volume','rusher','fabless_pro','foundry','industrial','premium'] as const;
type Policy = typeof policies[number];
function play(policy:Policy, seed:number) {
  const S = newGame({difficulty:'normal',seed,histRivals:true,dynamicMarket:true,name:'Bench',founder:'Bench'});
  const baseline = policy==='rusher' || policy==='fabless_pro';
  const act = makeBot(S,baseline ? policy : 'bot','current', baseline ? undefined : policy as Specialization);
  let leases=0, external=0;
  while (!S.gameOver && gameYear(S)<2031) {
    if (S.day % 30 === 1) act();
    step(S,1);
    if (S.foundry?.bizModel === 'foundry' && S.foundry.leasedOutLines>0) leases++;
    if (S.foundry?.bizModel === 'fabless') external++;
  }
  if (!S.gameOver || !Number.isFinite(S.gameOver.score)) throw Error('Incomplete campaign');
  return {seed,policy,reason:S.gameOver.reason,score:S.gameOver.score,rank:S.gameOver.pos,year:gameYear(S),
    units:S.stats.cpusSold,revenue:S.stats.totalRevenue,leases,external};
}

const n = Number(process.argv[2] ?? 2);
if (!Number.isInteger(n) || n<1 || n>100) throw Error('Provide 1 to 100 seeds');
if (process.argv[3] === '--child') {
  const index = Number(process.argv[4]);
  const policy = policies[index%policies.length];
  const seed = 1000+7919*Math.floor(index/policies.length);
  console.log(JSON.stringify(play(policy,seed)));
} else {
  const results: ReturnType<typeof play>[] = [];
  let cursor=0;
  const worker = async()=>{
    while (cursor<n*policies.length) {
      const job = cursor++;
      const args = [...process.execArgv,fileURLToPath(import.meta.url),String(n),'--child',String(job)];
      const {stdout} = await promisify(execFile)(process.execPath,args,{windowsHide:true});
      const result = JSON.parse(stdout);
      results[job]=result;
      console.log(job,result.policy,result.seed,result.reason,result.score);
    }
  };
  await Promise.all([worker(),worker(),worker()]);
  const report = new URL('../reports/',import.meta.url);
  mkdirSync(report,{recursive:true});
  writeFileSync(new URL('strategies.json',report),JSON.stringify(results,null,2));
  for (const policy of policies) {
    const rows = results.filter(r=>r.policy===policy);
    const scores = rows.map(r=>r.score).sort((a,b)=>a-b);
    console.log(policy, 'finished',rows.filter(r=>r.reason==='end').length,'of',n,'wins',rows.filter(r=>r.rank===1 && r.reason==='end').length,
      'median',Math.round((scores[Math.floor((n-1)/2)]+scores[Math.floor(n/2)])/2));
  }
}
