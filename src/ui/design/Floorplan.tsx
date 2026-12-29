import { useEffect, useRef, useState } from 'react';
import { degrees, estimateLocal, type OperatingPoint, Telemetry, TemperatureScale, thermalLevel } from './Thermal';
import { nodeById } from '../../data/lookup';
import { t } from '../../i18n/t';
import { techName } from '../../i18n/names';
import { fmtPct } from '../../sim';
import { dieModel, exchange, improveLayout, placeDie, validLayout } from '../../sim/design/floorplan/layout';
import type { DesignSpec } from '../../types/design';
import type { FloorplanProfile } from '../../types/floorplan';
import type { DesignCtx } from './context';
import { blockTitle, blockTone, DieMap, type MapMode } from './DieMap';

const modes = ['blocks', 'links', 'heat'] as const;
const profiles: [FloorplanProfile, string][] = [
  ['balanced', 'balanced'], ['area', 'min'], ['wire', 'short'], ['thermal', 'thermal'],
];

export function FloorplanButton({ c }: { c: DesignCtx }) {
  const [open, show] = useState(false);
  const { spec, sh, e } = c;
  const stale = e.errors.includes('layoutInvalid');
  const inherited = spec.base !== undefined;
  const label = stale ? 'fp_rebuilt' : inherited && spec.layout ? 'fp_inherit' : spec.layout ? 'fp_custom' : 'fp_base';
  useEffect(() => {
    if (!open) return;
    const before = sh.block;
    sh.block = true;
    return () => { if (!sh.modal) sh.block = before; };
  }, [open, sh]);
  return <>
    <button className="btn sm flex gap-2 text-xs" type="button" data-testid="floorplan-open"
      onClick={() => show(true)}>
      <span>{t('fp_title')} · <span className={stale ? 'text-warn' : 'text-muted'}>{t(label)}</span></span>
      <span className="text-accent">→</span>
    </button>
    {open && <Editor c={c} close={() => show(false)} />}
  </>;
}

function Editor({ c, close }: { c: DesignCtx; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const locked = c.spec.base !== undefined;
  return <dialog ref={ref} onCancel={close} aria-label={t('fp_title')} data-testid="floorplan-dialog"
    className="card m-auto w-[min(1080px,96vw)] max-h-[95vh] overflow-auto p-4 text-ink backdrop:bg-black/75">
    <div className="flex items-center justify-between flex-wrap gap-2 border-b border-line pb-3 mb-3">
      <div>
        <h2 className="text-lg font-semibold">{t('fp_title')}</h2>
        <span className="text-sm text-muted">{c.spec.name} · {techName('node', c.spec.node)} · {c.spec.pkg} · {c.spec.area} mm²</span>
      </div>
      <Telemetry point={c.e} freq={c.spec.freq} />
      <button className="btn" aria-label={t('close')} onClick={close}>×</button>
    </div>
    <Floorplan point={c.e} spec={c.spec} auto={!!c.S.researched.arch.ss} close={close}
      apply={locked ? undefined : layout => { c.set({ layout }); close(); }} />
    {locked && <p className="mt-2 text-xs text-muted">{t('fp_newCore')}</p>}
  </dialog>;
}

export function Floorplan({ point, spec, auto, close, apply }: {
  point: OperatingPoint; spec: DesignSpec; auto?: boolean; close?: () => void; apply?: (layout: DesignSpec['layout']) => void;
}) {
  const [model] = useState(() => dieModel(spec));
  const [initial] = useState(() => validLayout(model, spec.layout) ? spec.layout.order : model.order);
  const [history, record] = useState([initial]);
  const [index, go] = useState(0);
  const [tab, view] = useState<MapMode>('blocks');
  const [lens, magnify] = useState(false);
  const [labels, showLabels] = useState(true);
  const [hover, highlight] = useState('');
  const [selected, select] = useState('');
  const [profile, choose] = useState<FloorplanProfile>('balanced');
  const [message, notify] = useState('');
  const order = history[index];
  const layout = placeDie(model, order);
  const base = placeDie(model, model.order).metrics;
  const current = placeDie(model, initial).metrics;
  const hottest = layout.blocks.find(b => layout.metrics.hotspots.get(b.id) === layout.metrics.heat)!;
  const local = (heat: number) => estimateLocal(point.temp, heat, base.heat);
  const temperature = (id: string) => local(layout.metrics.hotspots.get(id)!);
  const relative = (id: string) => thermalLevel(temperature(id));
  const [scope, inspect] = useState(false);
  const mode = scope ? 'blocks' : tab;
  const focused = hover || selected;
  const selectedPart = model.parts.find(p => p.id === focused);
  const expanded = model.parts.length <= 6;
  const totalArea = model.parts.reduce((sum, part) => sum + part.area, 0);
  const neighbors = model.links.flatMap(l => l.from === selected ? [l.to] : l.to === selected ? [l.from] : []);
  const change = (next: string[]) => {
    select('');
    if (next.every((v, i) => v === order[i])) { notify('fp_noChange'); return; }
    notify('');
    const list = [...history.slice(0, index + 1), next].slice(-50);
    record(list);
    go(list.length - 1);
  };
  const swap = (a: string, b: string) => change(exchange(order, a, b));
  const pick = (id: string) => {
    notify('');
    if (selected === id) select('');
    else if (apply && selected) swap(selected, id);
    else select(id);
  };
  const optimise = (p: FloorplanProfile) => {
    choose(p);
    change(improveLayout(model, order, p));
  };
  const panels = [
    ['area', 'fp_area'], ['wire', 'fp_wire'], ['heat', 'fp_peak'],
  ] as const;
  const note = [model.dies > 1 && t('fp_die'), model.externalL2 && t('fp_external'), model.stackedL3 && t('fp_stack')].filter(Boolean).join(' · ');
  return <div className="text-sm text-left" data-testid="floorplan">
    {!close && <div className="mb-3"><Telemetry point={point} freq={spec.freq}/></div>}
    <div className="grid md:grid-cols-[minmax(0,1.18fr)_minmax(310px,1fr)] gap-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1 mb-2">
          {modes.map(m => <button key={m} className={'cursor-pointer px-3 py-1 border-b-2 font-semibold ' + (!scope && mode === m ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink')}
            data-testid={'map-' + m} aria-pressed={!scope && mode === m} onClick={() => {inspect(false);view(m);}}>{t('fp_' + m)}</button>)}
          <button type="button" className={'ml-auto mr-2 btn ' + (lens || scope ? 'primary' : 'ghost')} data-testid="die-lens"
            aria-pressed={lens || scope} onClick={() => {inspect(false);magnify(!(lens || scope));}}>{t('fp_lens')}</button>
          <label className="flex items-center gap-2 text-ink2 cursor-pointer">
            <input type="checkbox" className="accent-accent" data-testid="map-labels" checked={!scope && labels} onChange={e => {inspect(false);showLabels(e.target.checked);}} />
            {t('fp_labels')}
          </label>
        </div>
        <div className="bg-[#080f18] border border-line rounded h-[min(52vh,470px)] relative">
          <DieMap nm={nodeById(spec.node).nm} lens={lens || scope} relative={relative} temperature={temperature} labels={!scope && labels} hover={hover} highlight={highlight} model={model} layout={layout} mode={mode} scope={scope} selected={scope ? '' : selected} pick={scope ? () => {} : pick} swap={apply && !scope ? swap : undefined} />
        </div>
        <div className="mt-2 text-muted min-h-10" aria-live="polite">
          <button type="button" className={'float-right ml-2 btn sm ' + (scope ? 'primary' : '')} data-testid="microscope" aria-pressed={scope} onClick={()=>inspect(!scope)}>{t('fp_scope')}</button>
          {scope ? t('fp_scope')+' ×3' : message ? t(message) : apply ? t(selected ? 'fp_target' : 'fp_swap') : t('fp_read')}
          <div className="flex flex-wrap gap-x-3">
            {selectedPart && <b className="text-ink">{blockTitle(focused)} · {selectedPart.area.toFixed(3)} mm² · ≈ {degrees(temperature(focused))}</b>}
            {note && <span className="text-warn">{note}</span>}
          </div>
        </div>
      </div>
      <div className="min-w-0">
        <table className="tbl text-[13px]! [&_th]:text-[12px]! [&_td]:py-2!" data-testid="layout-metrics">
          <thead><tr><th>{t('fp_logic')}</th>{apply && <th className="text-right!">{t('fp_now')}</th>}
            <th className="text-right!">{t(apply ? 'fp_next' : 'fp_index')}</th>{apply && <th className="text-right!">Δ</th>}</tr></thead>
          <tbody>{panels.map(([key, title]) => {
            const ratio = 100 / (base[key] || 1);
            const value = (v: number) => key === 'heat' ? local(v) : v * ratio;
            const before = value(current[key]), after = value(layout.metrics[key]);
            const delta = Number((Number(after.toFixed(1)) - Number(before.toFixed(1))).toFixed(1));
            return <tr key={key} data-testid={'metric-'+key}><td>{t(title)}</td>
              {apply && <td className="num text-right text-muted">{before.toFixed(1)}</td>}
              <td className="num text-right">{after.toFixed(1)}</td>
              {apply && <td className={'num text-right ' + (delta < 0 ? 'text-good' : delta > 0 ? 'text-warn' : 'text-muted')}>
                {delta > 0 ? '+' : ''}{delta || '—'}</td>}</tr>;
          })}</tbody>
        </table>
        <p className="text-muted text-xs leading-4 my-2">{t('fp_units')}</p>
        <div className="flex justify-between border-t border-line pt-2 mb-2">
          <b>{t(mode === 'heat' ? 'fp_local' : 'fp_blocks')} · {model.parts.length}</b>
          <button className="cursor-pointer text-warn hover:underline" onClick={() => { inspect(false); view('heat'); select(hottest.id); notify(''); }}>
            {t('fp_hot')} · {hottest.id} ≈ {degrees(temperature(hottest.id))}
          </button>
        </div>
        <div className={'grid gap-1 text-[13px] ' + (expanded ? 'grid-cols-1' : 'grid-cols-2')}>
          {model.parts.map(p => <button key={p.id} data-testid={'part-' + p.id} aria-pressed={selected === p.id}
            title={blockTitle(p.id) + ' · ' + p.area.toFixed(3) + ' mm²'}
            onPointerEnter={() => highlight(p.id)} onPointerLeave={() => highlight('')}
            className={'flex items-center gap-2 px-2 py-1 rounded cursor-pointer border ' + (selected === p.id ? 'border-accent text-accent bg-panel2' : hover === p.id ? 'border-line bg-raise' : 'border-transparent bg-panel2')}
            onClick={() => pick(p.id)}>
            <span className="inline-block w-1 h-4 rounded-sm" style={{ background: blockTone(p.id, relative(p.id), mode === 'heat') }} />
            <b>{p.id}</b>{expanded && <span className="text-ink2">{blockTitle(p.id)}</span>}{p.count > 1 && ' ×' + p.count}
            {expanded && mode !== 'heat' && <span className="ml-auto w-1/4 bg-line h-1">
              <span className="block h-full bg-accent" style={{ width: (100 * p.area / totalArea) + '%' }}/>
            </span>}
            <span className="ml-auto text-ink2 num">{mode === 'heat' ? degrees(temperature(p.id)) : p.area.toFixed(2)}</span>
          </button>)}
        </div>
        <div className="text-muted mt-2 text-xs">{mode === 'heat' ? <TemperatureScale/> : t('fp_macroArea') + ' · mm²'}</div>
        <div className="mt-2 border-t border-line pt-2 text-ink2 leading-5 min-h-12">
          {selected ? t('fp_neighbors') + ' · ' + neighbors.join(', ')
            : mode === 'links' ? t('fp_wiring') : mode === 'heat' ? t('fp_thermalHint')
              : t('fp_fill') + ' ' + fmtPct(layout.fill) + '  /  ' + t('fp_gap') + ' ' + fmtPct(1 - layout.fill)}
        </div>
      </div>
    </div>
    {apply && <>
      <div className="mt-2 border-t border-line pt-3 flex flex-wrap items-center gap-2">
        <button className="btn" disabled={!index} onClick={() => { go(index - 1); select(''); notify(''); }}>{t('fp_undo')}</button>
        <button className="btn" disabled={index === history.length - 1} onClick={() => { go(index + 1); select(''); notify(''); }}>{t('fp_redo')}</button>
        <button className="btn" onClick={() => change(model.order)}>{t('fp_reset')}</button>
        <div className="ml-auto flex gap-2 items-center">
          {auto ? <>
            <select className="field" aria-label={t('fp_auto')} value={profile} data-testid="layout-profile"
              onChange={e => optimise(e.target.value as FloorplanProfile)}>
              {profiles.map(([key, label]) => <option value={key} key={key}>{t('fp_' + label)}</option>)}
            </select>
            <button className="btn" onClick={() => optimise(profile)}>{t('fp_auto')}</button>
          </> : <span className="text-muted">{t('fp_autoHint')}</span>}
        </div>
        <div className="flex gap-2 ml-auto">
          <button className="btn" onClick={close}>{t('fp_cancel')}</button>
          <button className="btn primary" data-testid="layout-apply" onClick={() =>
            apply(order.every((id, i) => id === model.order[i]) ? undefined : { version: 1, order })}>{t('fp_apply')}</button>
        </div>
      </div>
    </>}
  </div>;
}
