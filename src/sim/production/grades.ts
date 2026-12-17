import type { GameState, Product } from '../../types/state';
import { maturity } from '../research/model';
import { evalDesign } from '../design/eval';
import { gameYf } from '../calendar';
import { waferSize } from '../economy/fab';
import { buildTemplateCtx, MAX_MODEL_NAME, renderTemplate, uniqueModelName } from '../series/naming';
import { validPrice } from '../products/limits';

export const minGradeFreq = (base: number) => Math.max(0.1, base * 0.25);

export function addGrade(S:GameState,pid:number,freq:number,price:number){
  const p=S.products.find(x=>x.id===pid);
  const siblings=S.products.filter(x=>x.gradeOf===pid);
  if(!p || p.gradeOf!==undefined || p.status!=='sale' || p.contractId!==undefined ||
    !validPrice(price) || !Number.isFinite(freq) || freq<minGradeFreq(p.spec.freq) || freq>=p.spec.freq) return {ok:false};
  freq=Number(freq.toFixed(6));
  if(freq<minGradeFreq(p.spec.freq) || freq>=p.spec.freq ||
    siblings.length>=3 || siblings.some(x=>x.spec.freq===freq)) return {ok:false};
  const spec={...p.spec,base:pid,freq};
  const series=S.series?.find(s=>!s.system && s.id===p.seriesId);
  const suffix='-'+freq;
  const candidate=series?.template.includes('{mhz}') ?
    renderTemplate(series.template,buildTemplateCtx(S,{series,spec,n:p.modelNo})) :
    p.name.slice(0,MAX_MODEL_NAME-suffix.length)+suffix;
  const {name}=uniqueModelName(S,candidate,{rev:p.rev});
  spec.name=name;
  const {perf,power,temp,ipc}=evalDesign(spec,gameYf(S),waferSize(S));
  const grade:Product={
    id:S.nextId++,gradeOf:pid,seriesId:p.seriesId,modelNo:p.modelNo,brand:p.brand,rev:p.rev,
    name,spec,perf,power,temp,ipc,price:Math.round(price*100)/100,launch:S.day,
    transistors:p.transistors,yield:p.yield,unitCost:p.unitCost,dpw:p.dpw,waferCost:p.waferCost,atp:p.atp,
    status:'sale',lines:0,stock:0,sold:0,revenue:0,profit:0,pop:1,rep:p.rep,avgSales:0,
    noSaleDays:0,seg:{},peakShare:0,heatLevel:0,incidents:0,rdCost:0,monthSold:0,invWarn:false,
  };
  S.products.push(grade);
  return {ok:true,id:grade.id};
}

// Relative weights model the shift towards faster bins as a process matures.
export function gradeMix(S:GameState,family:Product[]){
  const phase=maturity(S,'node',family[0].spec.node);
  const fastest=Math.max(...family.map(p=>p.spec.freq));
  const weights=family.map(p=>(p.spec.freq/fastest)**(phase==='proto'?0:phase==='pilot'?1:2));
  const total=weights.reduce((a,b)=>a+b,0);
  return weights.map(w=>w/total);
}

export function productionMix(S:GameState,active:Product[]){
  const result=new Map<number,number>();
  const families = new Map<number, Product[]>();
  for (const p of active) if (p.gradeOf !== undefined && !families.has(p.gradeOf)) families.set(p.gradeOf, []);
  if (!families.size) return result;
  for (const p of active) families.get(p.gradeOf ?? p.id)?.push(p);
  for (const family of families.values()) {
    const mix=gradeMix(S,family);
    family.forEach((p,i)=>result.set(p.id,mix[i]));
  }
  return result;
}
