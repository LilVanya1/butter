import type { GameState, Product } from '../../types/state';
import type { Command } from '../../types/commands';
import { boundToContract, discontinue, setPrice } from './actions';
import { news } from '../tick/news';

export function stage(p:Product){
  if(p.status!=='sale') return p.status;
  const u=p.monthlyUnits ?? [];
  if(u.length<2) return 'launch';
  const peak=Math.max(...u);
  const a=u[u.length-2], b=u[u.length-1];
  if(Math.max(a,b)<peak/2) return 'decline';
  if(b>a) return 'growth';
  return peak && b>=peak*.9 ? 'peak' : 'stable';
}

export function schedule(S:GameState,c:Extract<Command,{t:'schedule'}>){
  const p=S.products.find(x=>x.id===c.pid);
  if(!p || p.status!=='sale' || !Number.isSafeInteger(c.day) || (!c.remove && c.day<=S.day)) return {ok:false};
  if(c.price===undefined){
    p.eolPlan=c.remove ? undefined : c.day;
    p.eolWarned=false;
  } else {
    if(!Number.isFinite(c.price)||c.price<.01) return {ok:false};
    p.pricePlan=(p.pricePlan??[]).filter(point=>point.day!==c.day);
    if(!c.remove) p.pricePlan.push({day:c.day,price:c.price});
    p.pricePlan.sort((a,b)=>a.day-b.day);
  }
  return {ok:true};
}

export function executePlans(S:GameState){
  for(const item of S.seriesPlan??[]){
    const days=item.date-S.day;
    if(!item.done && (days===180||days===90)) news(S,'milestone',{name:item.name,days},'warn');
  }
  for(const p of S.products){
    if(p.status!=='sale') continue;
    while(p.pricePlan?.length && p.pricePlan[0].day<=S.day){
      setPrice(S,p.id,p.pricePlan.shift()!.price);
      news(S,'pricePlan',{name:p.name,price:p.price});
    }
    if(p.eolPlan===undefined) continue;
    const remaining=p.eolPlan-S.day;
    if(remaining<=90 && !p.eolWarned){
      p.eolWarned=true;
      news(S,'eolPlan',{name:p.name,days:Math.max(0,remaining),stock:Math.floor(p.stock),
        count:(S.contracts?.active??[]).filter(c=>c.productId===p.id && c.status==='active').length},'warn');
    }
    if(remaining<=0 && !boundToContract(S,p.id)){
      discontinue(S,p.id);
      delete p.eolPlan;
      delete p.eolWarned;
    }
  }
}
