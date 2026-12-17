import { fmtDate as standardDate,fmtNum as standardNumber,type Settings } from '../sim';

import { t } from '../i18n/t';

export const daysRemaining = (days:number) => t(days < 0 ? 'daysOverdue' : 'daysLeft', {n:Math.abs(days)});

let options: Settings | undefined;
export function configureDisplay(s:Settings){
  options=s;
  if(typeof document==='undefined') return;
  document.documentElement.style.zoom=String((s.scale??100)/100);
  document.documentElement.classList.toggle('reduce-motion',!!s.reducedMotion);
}
export function fmtNum(n:number){
  if(!options?.numbers) return standardNumber(n);
  return new Intl.NumberFormat(options.lang,{notation:options.numbers==='full'?'standard':'compact',maximumFractionDigits:options.numbers==='full'?0:2}).format(n);
}
export function fmtTimestamp(value:number){
  return new Intl.DateTimeFormat(options?.lang??'ru',{dateStyle:'short',timeStyle:'short'}).format(value);
}
export function fmtDate(day:number){
  if(!options?.dateStyle) return standardDate(day);
  const d=new Date(Date.UTC(1971,0,1+Math.floor(day)));
  return new Intl.DateTimeFormat(options.lang==='ru'?'ru-RU':'en-GB',{timeZone:'UTC',day:'2-digit',month:options.dateStyle==='long'?'long':'2-digit',year:'numeric'}).format(d);
}
