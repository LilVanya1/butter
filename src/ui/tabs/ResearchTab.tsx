// 0.0.3b research window: staff strip, legend / filters, the tech-tree graph and the detail panel.
import { useMemo, useState } from 'react';
import { techName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { archList, bestTech, fmtMoney, researchInfo, TECH_CATS, waferSize } from '../../sim';
import { dispatch } from '../game/engine';
import type { TechCat } from '../../types/ids';
import { ask, fail, useShell } from '../game/store';
import { cashWarning, previewCash } from '../chrome/CashPreview';
import { computeLayout } from '../research/layout';
import { STATE_STYLE } from '../research/nodeState';
import { StaffBar } from '../research/StaffBar';
import { TechPanel } from '../research/TechPanel';
import { TechTree } from '../research/TechTree';
import { Chronology } from '../research/Chronology';
import { Icon } from '../chrome/Icons';

const LEGEND: [keyof typeof STATE_STYLE, string][] = [
  ['done', 'rw_legend_done'], ['fresh', 'rw_legend_fresh'], ['active', 'rw_legend_active'], ['avail', 'rw_legend_avail'],
  ['ahead', 'rw_legend_ahead'], ['locked', 'rw_legend_locked'],
];

export function ResearchTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const [ppy, setPpy] = useState(72);
  const [view, setView] = useState<'tree' | 'chrono'>('tree');
  const [collapsed, setCollapsed] = useState<Set<TechCat>>(() => new Set());
  const [sel, setSel] = useState<string | null>(() => {
    const j = S.researching[0];
    return j ? j.cat + ':' + j.id : null;
  });
  const L = useMemo(() => computeLayout(ppy, collapsed), [ppy, collapsed]);
  const b = bestTech(S);
  const toggle = (c: TechCat) => setCollapsed((s) => { const n = new Set(s); if (n.has(c)) n.delete(c); else n.add(c); return n; });
  const act = (k: string) => {
    const [cat, id] = k.split(':') as [TechCat, string];
    setSel(k);
    const inf = researchInfo(S, cat, id);
    if (inf.done || inf.active) return;
    if (!inf.can) return fail(sh, dispatch(S, { t: 'rqueue', cat, id }), bump);
    const start = () => fail(sh, dispatch(S, { t: 'research', cat, id }), bump);
    // Double-click skips the side panel. Give risky starts a chance to be cancelled.
    const forecast = previewCash(S, { kind: 'tech', cat, id, quote: inf.quote });
    const warning = cashWarning(forecast);
    if (!warning) return start();
    const prompt = t('cfQuick', { name: techName(cat, id), cash: fmtMoney(forecast.plan.cash90) });
    ask(sh, prompt + ' ' + warning, start, bump);
  };
  return (
    <>
      <StaffBar S={S} onSelect={setSel} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-2 text-[11px]">
        <span className="flex gap-0.5">
          <button data-testid="view-tree" className={'btn text-xs py-0.5 ' + (view === 'tree' ? 'primary' : '')} onClick={() => setView('tree')}><Icon name="research" size={13} /> {t('rw_tree')}</button>
          <button data-testid="view-chrono" className={'btn text-xs py-0.5 ' + (view === 'chrono' ? 'primary' : '')} onClick={() => setView('chrono')}><Icon name="progress" size={13} /> {t('rw_chrono')}</button>
        </span>
        {LEGEND.map(([k, s]) => (
          <span key={k} className="flex items-center gap-1 text-muted">
            <i className="inline-block w-3 h-3 rounded-[3px] border" style={{ background: STATE_STYLE[k].fill, borderColor: STATE_STYLE[k].stroke, borderStyle: STATE_STYLE[k].dash ? 'dashed' : 'solid' }} />{t(s)}
          </span>
        ))}
        <span className="flex items-center gap-1 text-muted"><i className="inline-block w-3 h-3 rounded-[3px] border border-warn text-warn text-[8px] leading-[10px] text-center not-italic">L</i>{t('rw_legend_lic')}</span>
        <span className="ml-auto flex items-center gap-1 text-muted">
          {t('rw_zoom')}
          <input type="range" aria-label={t('rw_zoom')} min={40} max={120} value={ppy} onChange={(e) => setPpy(+e.target.value)} />
        </span>
      </div>
      <div className="flex flex-wrap gap-1 mb-2">
        {TECH_CATS.map((c) => (
          <button key={c} className={'btn sm ' + (collapsed.has(c) ? 'opacity-50' : '')} onClick={() => toggle(c)}>{collapsed.has(c) ? '▸' : '▾'} {t('cat_' + c)}</button>
        ))}
        <span className="num text-muted text-[11px] self-center ml-2 truncate max-w-full">
          {techName('node', b.node.id)} · {techName('trans', b.trans.id)} · {b.pkg.name} · {archList(S).map((id) => techName('arch', id)).join(', ') || t('none')} · {waferSize(S)} mm
        </span>
      </div>
      <div className="grid xl:grid-cols-[1fr_360px] gap-3 items-start">
        {view === 'tree' ? <TechTree S={S} L={L} sel={sel} onSelect={setSel} onToggleLane={toggle} onAct={act} /> : <Chronology S={S} sel={sel} onSelect={setSel} />}
        <TechPanel S={S} L={L} sel={sel} onSelect={setSel} />
      </div>
    </>
  );
}
