import type { GameState, Product } from '../../types/state';
import type { Command } from '../../types/commands';
import { boundToContract, discontinue, setPrice } from './actions';
import { futureDay } from '../calendar';
import { validPrice } from './limits';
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
  if (!p || p.status !== 'sale' || (c.remove !== undefined && typeof c.remove !== 'boolean')) return {ok:false};
  if (c.remove) {
    // An overdue retirement may still be waiting for contract delivery.
    const exists = c.price === undefined ? p.eolPlan === c.day : p.pricePlan?.some(x => x.day === c.day);
    if (!Number.isSafeInteger(c.day) || !exists) return {ok:false};
  } else if (!futureDay(c.day, S.day)) return {ok:false};
  if(c.price===undefined){
    p.eolPlan=c.remove ? undefined : c.day;
    p.eolWarned=false;
  } else {
    if(!validPrice(c.price)) return {ok:false};
    p.pricePlan=(p.pricePlan??[]).filter(point=>point.day!==c.day);
    if(!c.remove) p.pricePlan.push({day:c.day,price:c.price});
    p.pricePlan.sort((a,b)=>a.day-b.day);
  }
  return {ok:true};
}

type Batch = Extract<Command, {t:'portfolio'}>;
export function targetPrice(p:Product, target:number) {
  return Math.ceil(p.unitCost * 100 / (1 - target / 100) - 1e-8) / 100;
}

export function portfolio(S:GameState, c:Batch) {
  if (!Array.isArray(c.ids) || !c.ids.length || c.ids.length > S.products.length ||
    !['margin','free','retire','watch','clear'].includes(c.action)) return {ok:false};
  const ids = new Set(c.ids);
  const group = S.products.filter(p => ids.has(p.id) && p.status === 'sale');
  if (group.length !== c.ids.length) return {ok:false};
  if (c.action === 'margin' && (c.target === undefined || !Number.isInteger(c.target) ||
      c.target < 0 || c.target > 95 || group.some(p => !validPrice(targetPrice(p,c.target!))))) return {ok:false};
  if (c.action === 'retire' && group.some(p => boundToContract(S,p.id) || stage(p) !== 'decline')) return {ok:false};
  for (const p of group) {
    switch (c.action) {
      case 'margin':
        p.marginTarget = c.target!;
        setPrice(S,p.id,targetPrice(p,c.target!));
        break;
      case 'free': p.lines = 0; break;
      case 'retire': discontinue(S,p.id); break;
      case 'watch': p.retireOnDecline = true; break;
      case 'clear': delete p.retireOnDecline; delete p.marginTarget; break;
    }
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
    if (p.marginTarget !== undefined && Number.isInteger(p.marginTarget) && p.marginTarget >= 0 && p.marginTarget <= 95) {
      const price = targetPrice(p,p.marginTarget);
      if (p.price !== price && validPrice(price)) setPrice(S,p.id,price);
    }
    while(p.pricePlan?.length && p.pricePlan[0].day<=S.day){
      delete p.marginTarget;
      setPrice(S,p.id,p.pricePlan.shift()!.price);
      news(S,'pricePlan',{name:p.name,price:p.price});
    }
    if (p.retireOnDecline === true && p.eolPlan === undefined && stage(p) === 'decline' &&
        !boundToContract(S,p.id) && p.stock <= Math.max(0, p.avgSales * 7)) {
      discontinue(S,p.id);
      delete p.retireOnDecline;
      continue;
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
