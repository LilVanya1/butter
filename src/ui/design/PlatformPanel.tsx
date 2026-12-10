import { t } from '../../i18n/t';
import { chipsetCost, fmtMoney, gameYear, gameYf, initPlatform, toolchainMult } from '../../sim';
import { busLabel } from '../../data/sockets';
import { dispatch } from '../game/engine';
import { fail } from '../game/store';
import { Card } from '../chrome/Kit';
import type { DesignCtx } from './context';

/** Unified platform ecosystem controls on Design: sockets, chipsets, SDK/compiler budget & OEM MDF. */
export function PlatformPanel({ c }: { c: DesignCtx }) {
  const { S, sh, bump, d, set } = c;
  const pf = initPlatform(S);
  const y = gameYear(S);
  const cur = pf.sockets.find((x) => x.id === (d.socketId || pf.defaultSocketId));
  return (
    <Card title={t('plt_cardTitle')} className="mb-0">
      <div className="flex gap-2 flex-wrap items-center text-xs">
        <span className="text-muted">{t('socketLabel')}</span>
        <select
          className="field"
          data-testid="design-socket"
          aria-label={t('socketLabel')}
          value={d.socketId || pf.defaultSocketId}
          onChange={(ev) => set({ socketId: +ev.target.value })}
        >
          {pf.sockets.map((sk) => (
            <option key={sk.id} value={sk.id}>
              {sk.name} ({busLabel(sk.bus, gameYf(S))}{sk.hasChipset ? ' · ★' : ''})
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
        {cur ? (
          cur.hasChipset ? (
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
          )
        ) : null}
      </div>
      <div className="flex flex-col gap-2 text-xs mt-2 pt-2 border-t border-line">
        <label className="flex items-center justify-between gap-2 flex-wrap">
          <span>
            {t('sdkBudgetLbl')}: <b className="num">{fmtMoney(pf.sdkBudget)}</b>{' '}
            <span className="chip border-accent/50 text-accent num ml-1" data-tip={t('toolchainMult', { m: toolchainMult(S).toFixed(2) })}>×{toolchainMult(S).toFixed(2)}</span>
          </span>
          <input
            type="range"
            data-testid="sdk-budget-slider"
            min={0}
            max={10_000_000}
            step={250_000}
            value={pf.sdkBudget}
            onChange={(e) => fail(sh, dispatch(S, { t: 'sdkBudget', v: +e.target.value }), bump)}
            className="w-56 accent-[#22c3a6]"
          />
        </label>
        <label className="flex gap-2 items-center">
          <input
            type="checkbox"
            data-testid="coop-mdf-check"
            disabled={y < 1991}
            checked={pf.coopMdf}
            onChange={(e) => fail(sh, dispatch(S, { t: 'coopMdf', on: e.target.checked }), bump)}
          />
          <span>{t('coopMdfBtn')}</span>
        </label>
      </div>
    </Card>
  );
}
