// Design tab, part 1: the spec form (node, transistor, package, base core, sliders, toggles).
import { L1_STEPS, L2_STEPS, L3_STEPS, DERIV_DAYS, L2_ONDIE_NODE } from '../../data/economy';
import { NODES } from '../../data/nodes';
import { PACKAGES } from '../../data/packages';
import { COOLER_LIST } from '../../data/sockets';
import { TRANSISTORS } from '../../data/transistors';
import { getLang } from '../../i18n/lang';
import { techName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { chipsetCost, derivLimit, gameYf, initPlatform, nodeAvailable, clamp, fmtFreq, fmtKB, fmtMoney, fmtNum } from '../../sim';
import { dispatch } from '../game/engine';
import { fail } from '../game/store';
import type { CoolingId } from '../../types/platform';
import { Card } from '../chrome/Kit';
import { nearest, retune, Slide } from './draft';
import type { DesignCtx } from './context';

export function DesignSpecForm({ c }: { c: DesignCtx }) {
  const { S, sh, bump, d, spec, node, pk, fmax, cache, arch, am, F, parents, parent, mem, waitNode, set, e } = c;
  return (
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
            data-testid="design-node"
            value={d.node}
            onChange={(ev) => {
              retune(d, 'node', ev.target.value);
              bump();
            }}
          >
            {NODES.filter((n) => nodeAvailable(S, n.id)).map((n) => (
              <option key={n.id} value={n.id}>
                {techName('node', n.id)}
                {S.researched.node[n.id] ? '' : ' · ' + t('coDev')}
              </option>
            ))}
          </select>
          <span className="text-muted">{t('transistor')}</span>
          <select
            className="field"
            data-testid="design-trans"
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
            data-testid="design-pkg"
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
        <div className="flex gap-2 flex-wrap items-center my-2">
          <span className="text-muted">{t('baseCore')}</span>
          <select
            className="field"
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
              <option key={p.id} value={p.id}>
                {t('derivOf', { n: p.name })}
              </option>
            ))}
          </select>
          {F.risc || (!!d.feat && node.idx >= 2) ? (
            <>
              <span className="text-muted">{t('isa')}</span>
              <select
                className="field"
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
            </>
          ) : null}
          {F.deeppipe ? (
            <>
              <span className="text-muted">{t('pipeline')}</span>
              <select className="field" disabled={!!parent} value={spec.pipe || 'std'} onChange={(ev) => set({ pipe: ev.target.value === 'deep' ? 'deep' : undefined })}>
                <option value="std">{t('pipeStd')}</option>
                <option value="deep">{t('pipeDeep')}</option>
              </select>
            </>
          ) : null}
          {F.fpu ? (
            <label className="flex gap-1.5">
              <input type="checkbox" checked={!!d.fpu} onChange={(ev) => set({ fpu: ev.target.checked || undefined })} /> {t('fpu')}
            </label>
          ) : null}
          {F.igpu ? (
            <label className="flex gap-1.5">
              <input type="checkbox" checked={!!d.igpu} onChange={(ev) => set({ igpu: ev.target.checked || undefined })} /> {t('igpu')}
            </label>
          ) : null}
          {F.hbm ? (
            <label className="flex gap-1.5">
              <input type="checkbox" data-testid="design-hbm" checked={!!d.hbm} onChange={(ev) => set({ hbm: ev.target.checked || undefined })} /> {t('hbmOpt')}
            </label>
          ) : null}
          {F.npu ? (
            <label className="flex gap-1.5">
              <input type="checkbox" data-testid="design-npu" checked={!!d.npu} onChange={(ev) => set({ npu: ev.target.checked || undefined })} /> {t('npuOpt')}
            </label>
          ) : null}
        </div>
        {parent ? (
          <p className="text-muted text-[11px]">
            {t('derivHint', { n: parent.name, k: Math.round(DERIV_DAYS * 100), t: fmtNum(derivLimit(parent)) })}
          </p>
        ) : null}
        {waitNode ? <p className="text-warn text-[11px]">⏳ {t('coDevHint', { n: techName('node', d.node) })}</p> : null}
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
        {F.cache ? (
          <Slide
            label={t('l1')}
            min={0}
            max={L1_STEPS.length - 1}
            value={nearest(L1_STEPS, d.l1)}
            out={fmtKB(d.l1)}
            onChange={(v) => set({ l1: L1_STEPS[v] })}
          />
        ) : (
          <p className="text-muted text-[11px]">🔒 {t('l1Locked')}</p>
        )}
        {F.cachectl ? (
          <Slide
            label={t('l2') + (node.idx < L2_ONDIE_NODE ? ' · ' + t('l2Ext') : '')}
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
        <div className="flex gap-2 flex-wrap items-center my-2 text-xs">
          <span className="text-muted">{t('coolingLabel')}</span>
          <select
            className="field"
            data-testid="design-cooling"
            value={d.cooling || 'box'}
            onChange={(ev) => set({ cooling: ev.target.value as CoolingId })}
          >
            {COOLER_LIST.map((cl) => (
              <option key={cl.id} value={cl.id}>{getLang() === 'ru' ? cl.nameRu : cl.nameEn}</option>
            ))}
          </select>
          <span className="text-muted">{t('socketLabel')}</span>
          <select
            className="field"
            data-testid="design-socket"
            value={d.socketId || initPlatform(S).defaultSocketId}
            onChange={(ev) => set({ socketId: +ev.target.value })}
          >
            {initPlatform(S).sockets.map((sk) => (
              <option key={sk.id} value={sk.id}>
                {sk.name} ({sk.bus.toUpperCase()}{sk.hasChipset ? ' · ★' : ''})
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn text-xs py-0.5"
            data-testid="design-new-socket"
            onClick={() => {
              const r = dispatch(S, { t: 'newSocket' }) as { ok: boolean; socket?: { id: number } };
              if (r.ok && r.socket) set({ socketId: r.socket.id });
            }}
          >
            {t('newSocketBtn')}
          </button>
          {(() => {
            const pf = initPlatform(S);
            const cur = pf.sockets.find((x) => x.id === (d.socketId || pf.defaultSocketId));
            if (!cur) return null;
            return cur.hasChipset ? (
              <span className="text-good text-[11px]">{t('chipsetReady')}</span>
            ) : (
              <button
                type="button"
                data-testid="design-build-chipset"
                className="btn text-xs py-0.5"
                onClick={() => fail(sh, dispatch(S, { t: 'buildChipset', sid: cur.id }), bump)}
              >
                {t('chipsetBuild', { cost: fmtMoney(chipsetCost(gameYf(S))) })}
              </button>
            );
          })()}
        </div>
        <div className="flex gap-3 flex-wrap items-center my-1.5 text-xs">
          {S.researched.arch.ss ? (
            <label className="flex gap-1.5 items-center">
              <input type="checkbox" checked={!!d.ocUnlocked} onChange={(ev) => set({ ocUnlocked: ev.target.checked || undefined })} /> {t('ocUnlocked')}
            </label>
          ) : null}
          <label className="flex gap-1.5 items-center">
            <input type="checkbox" checked={!!d.strictVal} onChange={(ev) => set({ strictVal: ev.target.checked || undefined })} /> {t('strictVal')}
          </label>
        </div>
        <p className="text-muted text-xs bg-bg2 rounded px-2.5 py-1.5">
          {t('archBonus', { list: arch.map((id) => techName('arch', id)).join(', ') || t('none'), m: am.toFixed(2) })}
          {mem ? ' · ' + t('memIface', { m: mem.name, c: mem.cores }) : ''}
          {e.l2Ext ? ' · ' + t('l2ExtNote', { c: fmtMoney(e.extCacheCost || 0) }) : ''}
        </p>
      </Card>
  );
}
