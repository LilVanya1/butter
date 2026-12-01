import { L1_STEPS, L2_STEPS, L3_STEPS, HEAT } from '../../data/economy';
import { NODES } from '../../data/nodes';
import { PACKAGES } from '../../data/packages';
import { TRANSISTORS } from '../../data/transistors';
import { archById, nodeById, pkgById, transById } from '../../data/lookup';
import { segName, techName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { getLang } from '../../i18n/lang';
import { frontierName } from '../../data/frontier';
import {
  archList,
  clamp,
  defaultSpec,
  evalDesign,
  fmtFreq,
  fmtKB,
  fmtMoney,
  fmtNum,
  fmtPct,
  fmtPerf,
  frontierChip,
  gameYear,
  gameYf,
  maxFreq,
  nodeAllowsCache,
  startDesign,
  toNominal,
  waferSize,
} from '../../sim';
import type { DesignSpec } from '../../types/design';
import type { GameState } from '../../types/state';
import { Card, Kpi, Kpis } from '../chrome/Kit';
import { CostBreakdown } from './CostBreakdown';
import { fail, pushToast, useShell, type Shell } from '../game/store';

export function DesignTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const d = ensure(sh, S);
  const node = nodeById(d.node);
  const tr = transById(d.trans);
  const pk = pkgById(d.pkg);
  const fmax = maxFreq(node, tr);
  const cache = nodeAllowsCache(d.node);
  const arch = archList(S);
  let am = 1;
  arch.forEach((id) => {
    am *= 1 + (archById(id)?.ipc || 0);
  });
  const spec: DesignSpec = { ...d, arch, smt: S.researched.arch.smt ? d.smt : false };
  const e = evalDesign(spec, gameYf(S), waferSize(S));
  const yf = gameYf(S);
  const frChip = frontierChip(yf);
  const fr = frChip.mips;
  const set = (patch: Partial<DesignSpec>) => {
    Object.assign(d, patch);
    bump();
  };
  return (
    <>
      <Card title={t('designNew')}>
        <div className="flex gap-2 flex-wrap items-center">
          <span className="text-muted">{t('productName')}</span>
          <input className="field" maxLength={24} value={d.name || ''} onChange={(ev) => set({ name: ev.target.value })} />
          <span className="text-muted">{t('brandName')}</span>
          <input className="field" maxLength={16} value={d.brand || ''} onChange={(ev) => set({ brand: ev.target.value })} />
        </div>
        <div className="flex gap-2 flex-wrap items-center my-2">
          <span className="text-muted">{t('processNode')}</span>
          <select
            className="field"
            value={d.node}
            onChange={(ev) => {
              retune(d, 'node', ev.target.value);
              bump();
            }}
          >
            {NODES.filter((n) => S.researched.node[n.id]).map((n) => (
              <option key={n.id} value={n.id}>
                {techName('node', n.id)}
              </option>
            ))}
          </select>
          <span className="text-muted">{t('transistor')}</span>
          <select
            className="field"
            value={d.trans}
            onChange={(ev) => {
              retune(d, 'trans', ev.target.value);
              bump();
            }}
          >
            {TRANSISTORS.filter((n) => S.researched.trans[n.id]).map((n) => (
              <option key={n.id} value={n.id}>
                {techName('trans', n.id)}
              </option>
            ))}
          </select>
          <span className="text-muted">{t('package')}</span>
          <select
            className="field"
            value={d.pkg}
            onChange={(ev) => {
              retune(d, 'pkg', ev.target.value);
              bump();
            }}
          >
            {PACKAGES.filter((n) => S.researched.pkg[n.id]).map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
        </div>
        <Slide
          label={t('frequency')}
          min={0}
          max={200}
          value={Math.round(clamp(d.freq / (fmax * 1.3), 0, 1) * 200)}
          out={fmtFreq(d.freq)}
          onChange={(v) => {
            const fm = fmax * 1.3;
            set({ freq: Math.max(fm * 0.01, +((fm * v) / 200).toPrecision(3)) });
          }}
        />
        <Slide label={t('dieArea')} min={2} max={pk.maxArea} value={d.area} out={d.area + ' mm²'} onChange={(v) => set({ area: v })} />
        <Slide label={t('cores')} min={1} max={S.researched.arch.mc ? pk.maxCores : 1} value={d.cores} out={String(d.cores)} onChange={(v) => set({ cores: v })} />
        <Slide
          label={t('l1')}
          min={0}
          max={L1_STEPS.length - 1}
          value={nearest(L1_STEPS, d.l1)}
          out={fmtKB(d.l1)}
          onChange={(v) => set({ l1: L1_STEPS[v] })}
        />
        {cache.l2 ? (
          <Slide
            label={t('l2')}
            min={0}
            max={L2_STEPS.length - 1}
            value={nearest(L2_STEPS, d.l2)}
            out={fmtKB(d.l2)}
            onChange={(v) => set({ l2: L2_STEPS[v] })}
          />
        ) : (
          <p className="text-muted text-[11px]">🔒 {t('l2Locked')}</p>
        )}
        {cache.l3 ? (
          <Slide
            label={t('l3')}
            min={0}
            max={L3_STEPS.length - 1}
            value={nearest(L3_STEPS, d.l3)}
            out={fmtKB(d.l3)}
            onChange={(v) => set({ l3: L3_STEPS[v] })}
          />
        ) : (
          <p className="text-muted text-[11px]">🔒 {t('l3Locked')}</p>
        )}
        {S.researched.arch.smt ? (
          <label className="flex gap-1.5 my-2">
            <input type="checkbox" checked={!!d.smt} onChange={(ev) => set({ smt: ev.target.checked })} /> {t('smt')}
          </label>
        ) : (
          <p className="text-muted text-[11px]">🔒 {t('smtLocked')}</p>
        )}
        <p className="text-muted text-xs bg-bg2 rounded px-2.5 py-1.5">
          {t('archBonus', { list: arch.map((id) => techName('arch', id)).join(', ') || t('none'), m: am.toFixed(2) })}
        </p>
      </Card>
      <Card title={t('estimated')}>
        <Kpis>
          <Kpi label={t('transistors')} value={fmtNum(e.transistors)} />
          <Kpi
            label={t('performance')}
            value={
              <>
                {fmtPerf(e.perf)} <small className="text-muted text-[11px]">({((e.perf / fr) * 100).toFixed(0)}%)</small>
                <small className="block text-muted text-[10px] font-normal">{t('perfHint', { y: frChip.y, name: frontierName(frChip, getLang()), top: fmtPerf(frChip.mips) })}</small>
              </>
            }
          />
          <Kpi label={t('ipc')} value={e.ipc.toFixed(2)} />
          <Kpi label={t('power')} value={e.power.toFixed(e.power < 10 ? 2 : 1) + ' W'} />
          <Kpi label={t('heat')} value={e.temp.toFixed(0) + ' °C'} tone={e.temp >= HEAT.l3 ? 'neg' : e.temp >= HEAT.l1 ? 'warn' : undefined} />
          <Kpi label={t('yield')} value={fmtPct(e.yield)} tone={e.yield < 0.4 ? 'neg' : undefined} />
          <Kpi label={t('unitCost') + ' ($ 2026)'} value={fmtMoney(e.unitCost)} />
          <Kpi label={t('c_full')} value={fmtMoney(e.fullUnitCost)} />
          <Kpi label={t('rdCost') + ' ($ 2026)'} value={fmtMoney(e.rdCost)} />
          <Kpi label={t('rdTime')} value={e.rdDays + ' ' + t('days')} />
          <Kpi label={t('segment')} value={segName(e.segment)} />
          <Kpi
            label={t('sugPrice')}
            value={
              <>
                {fmtMoney(e.suggestedPrice)}{' '}
                <small className="text-muted text-[11px]">
                  {t('nominalHint', { v: fmtMoney(toNominal(e.suggestedPrice, gameYf(S))), y: gameYear(S) })}
                </small>
              </>
            }
          />
        </Kpis>
        <CostBreakdown e={e} yf={gameYf(S)} year={gameYear(S)} />
        <p className="text-muted text-[11px]">{t('usd2026Note')}</p>
        <ul className="list-none p-0">
          {e.warns.map((k) => (
            <li key={k} className={k === 'heat3' || k === 'lowYield' ? 'text-bad' : 'text-warn'}>
              ⚠ {t('w_' + k, { f: fmtFreq(e.fmax), y: fmtPct(e.yield), p: pk.maxPow })}
            </li>
          ))}
          {e.errors.map((k) => (
            <li key={k} className="text-bad">
              ⛔ {t('e_' + k)}
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <div className="flex justify-end gap-2 items-center">
          <span className="text-muted text-[11px]">{t('designTip')}</span>
          <button className="btn primary big" disabled={e.errors.length > 0} onClick={() => launch(sh, S, d, bump)}>
            {t('startDesign')}
          </button>
        </div>
      </Card>
    </>
  );
}

function launch(sh: Shell, S: GameState, d: DesignSpec, bump: () => void) {
  const r = startDesign(S, { ...d });
  if (r.ok) {
    sh.draft = { ...d, name: '' };
    sh.tab = 'progress';
    pushToast(sh, '✓ ' + (r.project?.name || ''), 'good');
  }
  fail(sh, r, bump);
}

function ensure(sh: Shell, S: GameState) {
  let d = sh.draft;
  if (!d || !S.researched.node[d.node] || !S.researched.trans[d.trans] || !S.researched.pkg[d.pkg]) {
    d = defaultSpec(S);
    sh.draft = d;
  }
  if (!d.name) d.name = 'NOVA-' + (S.stats.cpusDeveloped + S.projects.length + 1);
  return d;
}

function retune(d: DesignSpec, key: 'node' | 'trans' | 'pkg', val: string) {
  const ratio = d.freq / maxFreq(nodeById(d.node), transById(d.trans));
  d[key] = val;
  const nn = nodeById(d.node);
  const pk = pkgById(d.pkg);
  d.freq = +(maxFreq(nn, transById(d.trans)) * Math.min(ratio, 1)).toPrecision(3);
  d.area = Math.min(d.area, pk.maxArea);
  d.cores = Math.min(d.cores, pk.maxCores);
  const c = nodeAllowsCache(d.node);
  if (!c.l2) d.l2 = 0;
  if (!c.l3) d.l3 = 0;
}

function nearest(arr: readonly number[], v: number) {
  let b = 0;
  arr.forEach((x, i) => {
    if (Math.abs(x - v) < Math.abs(arr[b] - v)) b = i;
  });
  return b;
}

function Slide({
  label,
  min,
  max,
  value,
  out,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  value: number;
  out: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="grid md:grid-cols-[190px_1fr_140px] gap-2 items-center my-1.5">
      <span className="text-muted">{label}</span>
      <input type="range" min={min} max={max} step={1} value={value} onChange={(e) => onChange(+e.target.value)} />
      <span className="text-accent text-right text-xs font-mono">{out}</span>
    </div>
  );
}
