import { useShell } from '../game/store';
export function ModelLink({model}:{model:{id:number;name:string}}){
  const {sh,bump}=useShell();
  return <button className="text-accent hover:underline" onClick={()=>{
    sh.prodFilter='all';sh.prodSeriesFilter='all';sh.prodSearch='';
    sh.openProduct=model.id;
    sh.tab='products';
    bump();
  }}>{model.name}</button>;
}
