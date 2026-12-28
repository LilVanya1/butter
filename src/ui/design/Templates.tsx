import { useState } from 'react';
import { t } from '../../i18n/t';
import { fmtFreq, nodeAvailable } from '../../sim';
import type { DesignCtx } from './context';

export function Templates({c}: {c: DesignCtx}) {
  const {S, sh, bump, d} = c;
  const [key, choose] = useState('');
  const [open, toggle] = useState(false);
  const drafts = sh.templates ?? [];
  const item = key.startsWith('d') ? drafts[Number(key.slice(1))] : S.products.find(p=>p.id === Number(key))?.spec;
  const options = drafts.length + S.products.length;
  function apply() {
    if (!item || !nodeAvailable(S,item.node)) return;
    sh.draft = {...structuredClone(item), seriesId:d.seriesId, brand:d.brand, name:d.name, base:undefined,
      rev:undefined, variantSuffix:undefined, arch:undefined, feat:undefined, proc:undefined, mem:undefined};
    bump();
  }
  return <details className="mb-2 text-xs" onToggle={e=>toggle(e.currentTarget.open)} data-testid="templates">
    <summary className="text-accent cursor-pointer">{t('tplLibrary')} · {options}</summary>
    {open && <div className="mt-2">
      <div className="flex items-center flex-wrap gap-2">
        <button className="btn sm" data-testid="template-save" onClick={()=>{
          sh.templates = [...drafts,structuredClone(d)];
          choose('d'+drafts.length); bump();
        }}>{t('tplKeep')}</button>
        {options > 0 && <>
          <select className="field max-w-full" value={key} aria-label={t('tplLibrary')} onChange={e=>choose(e.target.value)}>
            <option value="">—</option>
            {drafts.length > 0 && <optgroup label={t('tplSaved')}>
              {drafts.map((sp,i)=><option key={i} value={'d'+i}>{i+1} · {sp.name} · {fmtFreq(sp.freq)}</option>)}
            </optgroup>}
            <optgroup label={t('tplModels')}>
              {S.products.slice().reverse().map(p=><option key={p.id} value={p.id}>{p.name} · {fmtFreq(p.spec.freq)}</option>)}
            </optgroup>
          </select>
          <button className="btn sm" data-testid="template-apply" disabled={!item || !nodeAvailable(S,item.node)} onClick={apply}>{t('tplUse')}</button>
          {key.startsWith('d') && <button className="btn sm" onClick={()=>{
            sh.templates = drafts.filter(sp=>sp!==item); choose(''); bump();
          }}>{t('tplForget')}</button>}
        </>}
      </div>
      <p className="text-muted mt-2">{t('tplNote')}</p>
    </div>}
  </details>;
}
