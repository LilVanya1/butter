import { describe, expect, it } from 'vitest';
import { newGame, dispatch, deserialize, serialize, replay, step } from '../../src/sim';
import type { Logo } from '../../src/types/state';

const logo: Logo = { shape:'oval', h:205,s:75,l:55,mode:'type',initials:'КЗ',style:0,primary:'#44aaff' };
const start = () => newGame({name:'Кремний Звезда',founder:'А',difficulty:'normal',seed:25,histRivals:true,logo:{...logo},trait:'physicist'});
describe('company identity',()=>{
  it('keeps the original mark in setup and replays the rebrand across a load',()=>{
    const s = start();
    step(s,30);
    const updated:Logo={...logo,mode:'geometry',symbol:23,angle:90,outline:true};
    expect(dispatch(s,{t:'brand.logo',logo:updated}).ok).toBe(true);
    expect(s.setup?.logo).toEqual(logo);
    const copy=deserialize(serialize(s));
    const rebuilt=replay(copy.setup!,copy.log!,copy.day);
    expect(copy.company.logo).toEqual(updated);
    expect(rebuilt.company).toEqual(s.company);
    // Load both sides at the same precision (the codec rounds to six significant digits).
    const loadedReplay=deserialize(serialize(rebuilt));
    step(copy,2);
    step(loadedReplay,2);
    expect(copy.company).toEqual(loadedReplay.company);
    expect(rebuilt.company.trait).toBe('physicist');
  });
  it('rejects external images before changing state or log',()=>{
    const s=start();
    const before=JSON.stringify(s);
    for(const png of ['https://example.org/a.png','data:image/svg+xml,<svg/>','data:image/png;base64,iVBORw0KGgo'+'A'.repeat(33000)])
      expect(dispatch(s,{t:'brand.logo',logo:{...logo,mode:'image',png}}).ok).toBe(false);
    expect(JSON.stringify(s)).toBe(before);
  });
});
