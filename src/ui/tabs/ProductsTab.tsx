import { useEffect, useState } from 'react';
import { HEAT } from '../../data/economy';
import { activeSegments } from '../../data/segments';
import { segName } from '../../i18n/names';
import { techName } from '../../i18n/names';
import { nodeById, transById } from '../../data/lookup';
import { t } from '../../i18n/t';
import { bestPrice, dateOf, effectiveFoundryLines, fmtFreq, fmtMoney, fmtNum, fmtPct, fmtPerf, gameYear, gameYf, maxFreq } from '../../sim';
import { dispatch } from '../game/engine';
import type { GameState, Product } from '../../types/state';
import { Bar, Card } from '../chrome/Kit';
import { Badges } from './OverviewTab';
import { ask, fail, useShell } from '../game/store';

export function ProductsTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const isActiveProd = (p: Product) => p.status === 'sale' || p.status === 'contract';
  const list = S.products
    .filter((p) => sh.prodFilter === 'all' || (sh.prodFilter === 'sale' ? isActiveProd(p) : !isActiveProd(p)))
    .slice()
    .reverse();

  function startRevision(p: Product) {
    const sp = { ...p.spec, base: p.id };
    const fmax = maxFreq(nodeById(sp.node), transById(sp.trans));
    const m = p.name.match(/\s+Rev\.(\d+)$/i);
    const rev = m ? +m[1] + 1 : 2;
    const clean = p.name.replace(/\s+Rev\.\d+$/i, '');
    sp.name = (clean + ' Rev.' + rev).slice(0, 24);
    if (!sp.brand && p.brand) sp.brand = p.brand;
    sp.freq = +Math.min(fmax, sp.freq * 1.1).toPrecision(3);
    sh.draft = sp;
    sh.tab = 'design';
    bump();
  }

  return (
    <>
      <Card title={t('tab_products')}>
        <div className="flex gap-2">
          {(['all', 'sale', 'off'] as const).map((k) => (
            <button
              key={k}
              className={'btn ' + (sh.prodFilter === k ? 'primary' : '')}
              onClick={() => {
                sh.prodFilter = k;
                bump();
              }}
            >
              {t(k === 'all' ? 'filterAll' : k === 'sale' ? 'filterSale' : 'filterOff')}
            </button>
          ))}
        </div>
        <p className="text-muted text-[11px]">{t('cannibal')}</p>
        {!S.products.length ? <p className="text-muted">{t('noProducts')}</p> : null}
      </Card>
      {list.map((p) => (
        <ProductCard
          key={p.id}
          S={S}
          p={p}
          onChange={bump}
          onRevise={() => startRevision(p)}
          ask={(text, yes) => ask(sh, text, yes, bump)}
          onFail={(r) => fail(sh, r, bump)}
        />
      ))}
    </>
  );
}

function ProductCard({
  S,
  p,
  onChange,
  onRevise,
  ask: askFn,
  onFail,
}: {
  S: GameState;
  p: Product;
  onChange: () => void;
  onRevise: () => void;
  ask: (text: string, yes: () => void) => void;
  onFail: (r: { ok: boolean; reason?: string }) => void;
}) {
  const [price, setP] = useState(String(Math.round(p.price * 100) / 100));
  useEffect(() => {
    setP(String(Math.round(p.price * 100) / 100));
  }, [p.price]);
  const margin = p.price > 0 ? (p.price - p.unitCost) / p.price : 0;
  const y = gameYear(S);
  const maxLines = Math.max(0, Math.floor(effectiveFoundryLines(S)));
  return (
    <section className={'card ' + (p.status !== 'sale' && p.status !== 'contract' ? 'opacity-80' : '')}>
      <div className="flex justify-between gap-2 flex-wrap">
        <div>
          <b className="text-blue text-[15px]">{p.name}</b> {p.brand ? <span className="text-muted">{p.brand}</span> : null} <Badges S={S} p={p} />{' '}
          <span className="text-muted text-[11px]">
            ({dateOf(p.launch).y}, {t('age', { y: y - dateOf(p.launch).y })})
          </span>
        </div>
        <div className="flex gap-1 items-center">
          <input className="field w-[100px]" disabled={p.status === 'recalled'} value={price} onChange={(e) => setP(e.target.value)} />
          <button
            className="btn"
            disabled={p.status === 'recalled'}
            onClick={() => {
              dispatch(S, { t: 'price', pid: p.id, v: +price });
              onChange();
            }}
          >
            {t('set')}
          </button>
          {p.status === 'sale' ? (
            <button
              className="btn"
              title={t('optPrice')}
              onClick={() => {
                dispatch(S, { t: 'price', pid: p.id, v: bestPrice(S, p, p.price) });
                onChange();
              }}
            >
              💡
            </button>
          ) : null}
          <button
            className="btn"
            data-testid={'prod-revise-' + p.id}
            onClick={onRevise}
          >
            {t('prodRevise')}
          </button>
          {p.status === 'sale' ? (
            <button
              className="btn"
              onClick={() => {
                dispatch(S, { t: 'disc', pid: p.id });
                onChange();
              }}
            >
              {t('discontinue')}
            </button>
          ) : p.status === 'disc' ? (
            <button
              className="btn"
              onClick={() => {
                dispatch(S, { t: 'resume', pid: p.id });
                onChange();
              }}
            >
              {t('resume')}
            </button>
          ) : null}
          {p.status !== 'sale' && p.status !== 'contract' ? (
            <button
              className="btn danger"
              onClick={() =>
                askFn(t('confirmDelete', { name: p.name }), () => {
                  dispatch(S, { t: 'delete', pid: p.id });
                  onChange();
                })
              }
            >
              🗑
            </button>
          ) : null}
        </div>
      </div>
      <p className="text-xs my-1">
        {fmtPerf(p.perf)} · {fmtFreq(p.spec.freq)} · {p.spec.cores} {t('cores').toLowerCase()}
        {p.spec.smt ? ' +SMT' : ''} · {techName('node', p.spec.node)} · {p.spec.pkg} · {t('power')} {p.power.toFixed(1)} W · {t('yield')}{' '}
        <b className={p.yield < 0.4 ? 'text-bad' : ''}>{fmtPct(p.yield)}</b>
      </p>
      <p className="text-xs">
        {t('price')} {fmtMoney(p.price)} · {t('unitCost')} {fmtMoney(p.unitCost)} · {t('margin')}{' '}
        <b className={margin < 0 ? 'text-bad' : 'text-good'}>{fmtPct(margin)}</b> · {t('stock')} {fmtNum(p.stock)} · {t('salesDay')}{' '}
        {fmtNum(p.avgSales)}
      </p>
      <p className="text-xs">
        {t('totalSold')} {fmtNum(p.sold)} · {t('revenue')} {fmtMoney(p.revenue)} · {t('profit')} {fmtMoney(p.profit)} ·{' '}
        {activeSegments(gameYf(S)).map((s) => segName(s.id) + ' ' + fmtPct((p.seg && p.seg[s.id]) || 0)).join(' · ')}
      </p>
      {p.status === 'sale' && ((S.platform?.secWaveFired && !S.platform.patchedIds.includes(p.id)) || S.platform?.patchedIds.includes(p.id)) ? (
        <div className="flex gap-2 items-center text-xs my-1">
          {S.platform?.patchedIds.includes(p.id) ? (
            <span className="text-good text-[11px]">{t('patchedBadge')}</span>
          ) : (
            <button
              className="btn"
              data-testid={'prod-patch-' + p.id}
              onClick={() => onFail(dispatch(S, { t: 'patchMicrocode', pid: p.id }))}
            >
              {t('patchMicro')}
            </button>
          )}
        </div>
      ) : null}
      <div className="flex gap-2 items-center text-xs">
        {t('temp')} <b className={p.temp >= HEAT.l1 ? 'text-bad' : ''}>{p.temp.toFixed(0)}°C</b>{' '}
        <Bar frac={p.temp / HEAT.l3} tone={p.temp / HEAT.l3 > 0.85 ? 'red' : p.temp / HEAT.l3 > 0.7 ? 'orange' : 'green'} />{' '}
        <span className="text-muted">
          {p.temp.toFixed(0)} / {HEAT.l3}°C
        </span>
      </div>
      {p.status === 'sale' || p.status === 'contract' ? (
        <div className="flex gap-2 items-center text-xs mt-1">
          {t('lines')}{' '}
          <input
            type="number"
            min={0}
            max={maxLines}
            className="field w-16"
            value={p.lines}
            onChange={(e) => {
              dispatch(S, { t: 'lines', pid: p.id, v: +e.target.value });
              onChange();
            }}
          />{' '}
          <span className="text-muted">{t('linesHint', { e: (p.prodLines || 0).toFixed(1) })}</span>
        </div>
      ) : null}
      {p.invWarn ? <p className="text-warn">⚠ {t('invWarn')}</p> : null}
    </section>
  );
}
