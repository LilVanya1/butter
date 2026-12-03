// Design tab, left column: the spec form grouped as identity · silicon · core & cache · cooling & options.
import type { ReactNode } from 'react';
import { L1_STEPS, L2_STEPS, L3_STEPS, DERIV_DAYS, L2_ONDIE_NODE } from '../../data/economy';
import { NODES } from '../../data/nodes';
import { PACKAGES } from '../../data/packages';
import { COOLER_LIST } from '../../data/sockets';
import { TRANSISTORS } from '../../data/transistors';
import { getLang } from '../../i18n/lang';
import { techName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { derivLimit, nodeAvailable, clamp, fmtFreq, fmtKB, fmtMoney, fmtNum, gameYf } from '../../sim';
import type { CoolingId } from '../../types/platform';
import { Card } from '../chrome/Kit';
import { Icon } from '../chrome/Icons';
import { nearest, retune, Slide } from './draft';
import type { DesignCtx } from './context';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-0.5 min-w-0">
      <span className="caps">{label}</span>
      {children}
    </label>
  );
}
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-3 pt-2.5 border-t border-line/70 first:mt-0 first:pt-0 first:border-0">
      <div className="text-[12px] font-semibold text-accent mb-1.5">{title}</div>
      {children}
    </div>
  );
}

export function DesignSpecForm({ c }: { c: DesignCtx }) {
  const { S, bump, d, spec, node, pk, fmax, cache, arch, am, F, parents, parent, mem, waitNode, set, e } = c;
  const locks: [string, string][] = [];
  if (!F.cache) locks.push(['L1', t('l1Locked')]);
  if (!F.cachectl) locks.push(['L2', t('l2Locked')]);
  if (!cache.l3) locks.push(['L3', t('l3Locked')]);
  if (!S.researched.arch.smt) locks.push(['SMT', t('smtLocked')]);
  const sel = 'field w-full';
  return (
    <Card title={t('designNew')} className="mb-0">
      <Group title={t('d_specTitle')}>
        <div className="grid grid-cols-[1.3fr_1fr_1.4fr] gap-2">
          <Field label={t('productName')}>
            <input className="field" maxLength={24} value={d.name || ''} onChange={(ev) => set({ name: ev.target.value })} />
          </Field>
          <Field label={t('brandName')}>
            <input className="field" maxLength={16} value={d.brand || ''} onChange={(ev) => set({ brand: ev.target.value })} />
          </Field>
          <Field label={t('baseCore')}>
            <select
              className={sel}
              value={d.base === undefined ? '' : String(d.base)}
              onChange={(ev) => {
                const pid = ev.target.value === '' ? undefined : +ev.target.value;
                const par = pid === undefined ? undefined : S.products.find((p) => p.id === pid);
                if (par) {
                  const { name, brand } = d;
                  Object.assign(d, JSON.parse(JSON.stringify(par.spec)), { name, brand, base: pid });
                } else d.base = undefined;
                bump();
              }}
            >
              <option value="">{t('newCore')}</option>
              {parents.map((p) => (
                <option key={p.id} value={p.id}>{t('derivOf', { n: p.name })}</option>
              ))}
            </select>
          </Field>
        </div>
        {parent ? (
          <p className="text-good text-[11px] mt-1 mb-0" data-tip={t('derivHint', { n: parent.name, k: Math.round(DERIV_DAYS * 100), t: fmtNum(derivLimit(parent)) })}>
            ✓ {t('derivOf', { n: parent.name })} · ≤ {fmtNum(derivLimit(parent))}
          </p>
        ) : null}
      </Group>

      <Group title={t('processNode') + ' · ' + t('transistor') + ' · ' + t('package')}>
        <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))' }}>
          <Field label={t('processNode')}>
            <select className={sel} data-testid="design-node" value={d.node} onChange={(ev) => { retune(d, 'node', ev.target.value); bump(); }}>
              {NODES.filter((n) => nodeAvailable(S, n.id)).map((n) => (
                <option key={n.id} value={n.id}>
                  {techName('node', n.id)}
                  {S.researched.node[n.id] ? '' : ' · ' + t('coDev')}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('transistor')}>
            <select className={sel} data-testid="design-trans" value={d.trans} onChange={(ev) => { retune(d, 'trans', ev.target.value); bump(); }}>
              {TRANSISTORS.filter((n) => S.researched.trans[n.id]).map((n) => (
                <option key={n.id} value={n.id}>{techName('trans', n.id)}</option>
              ))}
            </select>
          </Field>
          <Field label={t('package')}>
            <select className={sel} data-testid="design-pkg" value={d.pkg} onChange={(ev) => { retune(d, 'pkg', ev.target.value); bump(); }}>
              {PACKAGES.filter((n) => S.researched.pkg[n.id]).map((n) => (
                <option key={n.id} value={n.id}>{n.name}</option>
              ))}
            </select>
          </Field>
          {F.risc || (!!d.feat && node.idx >= 2) ? (
            <Field label={t('isa')}>
              <select
                className={sel}
                data-testid="design-isa"
                disabled={!!parent}
                value={spec.isa || 'cisc'}
                onChange={(ev) => {
                  const v = ev.target.value;
                  set({ isa: v === 'risc' || v === 'cisc32' ? v : undefined });
                }}
              >
                <option value="cisc">{t('isaCisc')}</option>
                <option value="cisc32">{t('isaCisc32')}</option>
                {F.risc ? <option value="risc">RISC</option> : null}
              </select>
            </Field>
          ) : null}
          {F.deeppipe ? (
            <Field label={t('pipeline')}>
              <select className={sel} disabled={!!parent} value={spec.pipe || 'std'} onChange={(ev) => set({ pipe: ev.target.value === 'deep' ? 'deep' : undefined })}>
                <option value="std">{t('pipeStd')}</option>
                <option value="deep">{t('pipeDeep')}</option>
              </select>
            </Field>
          ) : null}
        </div>
        {waitNode ? <p className="text-warn text-[11px] mt-1 mb-0">⏳ {t('coDevHint', { n: techName('node', d.node) })}</p> : null}
      </Group>

      <Group title={t('frequency') + ' · ' + t('cores') + ' · ' + t('l1').split(' ')[0]}>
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
        {F.cache ? <Slide label={t('l1')} min={0} max={L1_STEPS.length - 1} value={nearest(L1_STEPS, d.l1)} out={fmtKB(d.l1)} onChange={(v) => set({ l1: L1_STEPS[v] })} /> : null}
        {F.cachectl ? (
          <Slide
            label={t('l2') + (node.idx < L2_ONDIE_NODE ? ' · ' + t('l2Ext') : '')}
            min={0}
            max={L2_STEPS.length - 1}
            value={nearest(L2_STEPS, d.l2)}
            out={fmtKB(d.l2)}
            onChange={(v) => set({ l2: L2_STEPS[v] })}
          />
        ) : null}
        {cache.l3 ? <Slide label={t('l3')} min={0} max={L3_STEPS.length - 1} value={nearest(L3_STEPS, d.l3)} out={fmtKB(d.l3)} onChange={(v) => set({ l3: L3_STEPS[v] })} /> : null}
        {locks.length ? (
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {locks.map(([k, tip]) => (
              <span key={k} className="chip border-line text-muted" data-tip={tip}>
                <Icon name="lock" size={11} /> {k}
              </span>
            ))}
          </div>
        ) : null}
      </Group>

      <Group title={t('coolingLabel')}>
        <div className="flex gap-x-4 gap-y-1.5 flex-wrap items-center text-[12px]">
          <select
            className="field"
            data-testid="design-cooling"
            aria-label={t('coolingLabel')}
            value={d.cooling || (gameYf(S) < 1990 ? 'passive' : 'box')}
            onChange={(ev) => set({ cooling: ev.target.value as CoolingId })}
          >
            {COOLER_LIST.map((cl) => (
              <option key={cl.id} value={cl.id}>{getLang() === 'ru' ? cl.nameRu : cl.nameEn}</option>
            ))}
          </select>
          {S.researched.arch.smt ? <Check on={!!d.smt} set={(v) => set({ smt: v })} label={t('smt')} /> : null}
          {F.fpu ? <Check on={!!d.fpu} set={(v) => set({ fpu: v || undefined })} label={t('fpu')} /> : null}
          {F.igpu ? <Check on={!!d.igpu} set={(v) => set({ igpu: v || undefined })} label={t('igpu')} /> : null}
          {F.hbm ? <Check testid="design-hbm" on={!!d.hbm} set={(v) => set({ hbm: v || undefined })} label={t('hbmOpt')} /> : null}
          {F.npu ? <Check testid="design-npu" on={!!d.npu} set={(v) => set({ npu: v || undefined })} label={t('npuOpt')} /> : null}
          {S.researched.arch.ss ? <Check on={!!d.ocUnlocked} set={(v) => set({ ocUnlocked: v || undefined })} label={t('ocShort')} tip={t('ocUnlocked')} /> : null}
          <Check on={!!d.strictVal} set={(v) => set({ strictVal: v || undefined })} label={t('strictShort')} tip={t('strictVal')} />
        </div>
        <div
          className="flex flex-wrap gap-1.5 mt-2 text-[11px]"
          data-tip={t('archBonus', { list: arch.map((id) => techName('arch', id)).join(', ') || t('none'), m: am.toFixed(2) })}
        >
          <span className="chip border-accent/50 text-accent bg-accent-tint num">IPC ×{am.toFixed(2)}</span>
          {arch.map((id) => (
            <span key={id} className="chip border-line text-ink2">{techName('arch', id)}</span>
          ))}
          {mem ? <span className="chip border-line text-muted">{t('memIface', { m: mem.name, c: mem.cores })}</span> : null}
          {e.l2Ext ? <span className="chip border-warn/50 text-warn">{t('l2ExtNote', { c: fmtMoney(e.extCacheCost || 0) })}</span> : null}
        </div>
      </Group>
    </Card>
  );
}

function Check({ on, set, label, testid, tip }: { on: boolean; set: (v: boolean) => void; label: string; testid?: string; tip?: string }) {
  return (
    <label className="flex gap-1.5 items-center cursor-pointer" data-tip={tip}>
      <input type="checkbox" className="accent-[#22c3a6]" data-testid={testid} checked={on} onChange={(ev) => set(ev.target.checked)} /> {label}
    </label>
  );
}
