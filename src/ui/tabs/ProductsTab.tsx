import { LineEconChip, LinePool, LineStepper } from '../chrome/Lines';
import { useEffect, useState } from 'react';
import { HEAT } from '../../data/economy';
import { activeSegments } from '../../data/segments';
import { segName, techName } from '../../i18n/names';
import { nodeById, transById } from '../../data/lookup';
import { t } from '../../i18n/t';
import { bestPrice, boundToContract, canSellRetail, dateOf, exclusiveBound, fmtFreq, fmtMoney, fmtNum, fmtPct, fmtPerf, gameYear, gameYf, lineEconomics, maxFreq, maxLinesFor, nextRev, seriesById, splitLegacyRev } from '../../sim';
import { dispatch } from '../game/engine';
import type { GameState, Product } from '../../types/state';
import { Bar, Card, Empty, RevBadge, Seg, Stack, Tip } from '../chrome/Kit';
import { Icon } from '../chrome/Icons';
import { Badges } from './OverviewTab';
import { SatBadge } from './Satisfaction';
import { ask, fail, useShell } from '../game/store';

const SEG_COLORS = ['#4ea1ff', '#22c3a6', '#a78bfa', '#f5b942', '#3ddc84', '#ff8a65', '#ff5d5d', '#9fe6ff'];

export function ProductsTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const isActiveProd = (p: Product) => p.status === 'sale' || p.status === 'contract';
  const econ = lineEconomics(S);
  const nAct = S.products.filter(isActiveProd).length;
  const [segment, setSegment] = useState('');
  const query = sh.prodSearch.trim().toLowerCase();
  const seriesKey = (p: Product) => String(seriesById(S, p.seriesId)?.id ?? 'none');
  const groups = (S.series ?? []).map(s => ({ key: String(s.id), title: s.system ? t('ser_none') : s.name, series: s as typeof s | undefined }));
  if (S.products.some(p => seriesKey(p) === 'none')) groups.push({ key: 'none', title: t('ser_none'), series: undefined });
  const list = S.products
    .filter(p => !segment || p.seg[segment] > 0)
    .filter(p => sh.prodSeriesFilter === 'all' || seriesKey(p) === sh.prodSeriesFilter)
    .filter(p => [p.name, p.brand, ...p.formerNames ?? []].some(name => name?.toLowerCase().includes(query)))
    .filter((p) => sh.prodFilter === 'all' || (sh.prodFilter === 'sale' ? isActiveProd(p) : !isActiveProd(p)))
    .slice()
    .reverse();

  function startRevision(p: Product) {
    const sp = JSON.parse(JSON.stringify(p.spec));
    const fmax = maxFreq(nodeById(sp.node), transById(sp.trans));
    const clean = splitLegacyRev(p.name).name;
    sp.base = p.id;
    sp.name = clean;
    sp.rev = nextRev(p.rev);
    sp.seriesId = p.seriesId;
    if (!sp.brand && p.brand) sp.brand = p.brand;
    sp.freq = +Math.min(fmax, sp.freq * 1.1).toPrecision(3);
    sh.draft = sp;
    sh.draftAutoName = false;
    sh.tab = 'design';
    bump();
  }

  return (
      <>
      <LinePool S={S} />
      <Card
        title={t('tab_products')}
        tip={t('p_cannibalTip')}
        right={
          <Seg
            testid="prod-filter"
            value={sh.prodFilter}
            onChange={(k) => { sh.prodFilter = k; bump(); }}
            options={[
              ['all', `${t('filterAll')} · ${S.products.length}`],
              ['sale', `${t('filterSale')} · ${nAct}`],
              ['off', `${t('filterOff')} · ${S.products.length - nAct}`],
            ]}
          />
        }
      >
        <div className="flex flex-wrap gap-2 mb-3">
          <Seg value={sh.prodView} options={ [['list', t('pv_list')], ['series', t('pv_groups')]] }
            onChange={k => { sh.prodView = k; bump(); }} />
          <select aria-label={t('pv_groups')} value={sh.prodSeriesFilter} onChange={e => { sh.prodSeriesFilter = e.target.value; bump(); }}>
            <option value="all">{t('pv_all')}</option>
            {groups.map(g => <option key={g.key} value={g.key}>{g.title}</option>)}
          </select>
          <select aria-label={t('pv_segments')} value={segment} onChange={e => setSegment(e.target.value)}>
            <option value="">{t('pv_segments')}</option>
            {[...new Set(S.products.flatMap(p => Object.keys(p.seg).filter(id => p.seg[id] > 0)))].map(id => <option key={id} value={id}>{segName(id)}</option>)}
          </select>
          <input type="search" className="flex-1 min-w-32" aria-label={t('pv_find')} placeholder={t('pv_find')}
            value={sh.prodSearch} onChange={e => { sh.prodSearch = e.target.value; bump(); }} />
        </div>
        {sh.prodView === 'series' ? groups.map(({ key, title, series }) => {
          const models = list.filter(p => seriesKey(p) === key);
          if (!models.length && (query || segment || sh.prodFilter !== 'all' || (sh.prodSeriesFilter !== 'all' && sh.prodSeriesFilter !== key))) return null;
          const all = S.products.filter(p => seriesKey(p) === key);
          const seen = new Set<number>();
          function row(p: Product, depth: number): React.ReactNode {
            if (seen.has(p.id)) return null;
            seen.add(p.id);
            return <div key={p.id}>
              <div className="flex gap-3 flex-wrap items-center border-t border-line py-2 num" style={{paddingLeft: Math.min(depth, 5)*14}}>
                <strong className="text-blue flex-1">{depth ? '↳ ' : ''}{p.name} <RevBadge rev={p.rev}/></strong>
                <span>{fmtFreq(p.spec.freq)} · {techName('node', p.spec.node)} · {p.spec.pkg}</span>
                <span>{isActiveProd(p) ? t('filterSale') : t('filterOff')}</span>
                <span>{t('p_sold')} {fmtNum(p.sold)}</span>
                <span>{t('pv_margin')} {p.price ? fmtPct(1-p.unitCost/p.price) : '—'}</span>
                <button className="btn" onClick={() => startRevision(p)}>{t('pv_revision')}</button>
              </div>
              {models.filter(child => child.spec.base === p.id).map(child => row(child, depth+1))}
            </div>;
          }
          return <details key={key} className="rounded-[10px] border border-line bg-bg2 px-3 mb-2" open>
            <summary className="cursor-pointer py-3"><strong>{title}</strong> · {all.length} · <span className="num text-good">{fmtMoney(all.reduce((sum,p) => sum+p.revenue,0))}</span> {series?.archived && t('pv_archive')}</summary>
            {models.filter(p => !models.some(parent => parent.id === p.spec.base)).map(p => row(p,0))}
            {models.map(p => row(p,0))}
            {series && !series.system && <div className="flex gap-2 py-2">
              <button className="btn" onClick={() => { sh.seriesModal = {mode:'edit',seriesId:series.id}; bump(); }}>{t('cmd_seriesRename')}</button>
              <button className="btn" onClick={() => {
                const result = dispatch(S, {t:'series.archive',id:series.id,archived:!series.archived});
                if (!result.ok) fail(sh,result,bump);
                bump();
              }}>{t(series.archived ? 'pv_restore' : 'pv_archive')}</button>
            </div>}
          </details>;
        }) : !list.length ? <Empty>{t('noProducts')}</Empty> : null}
        <div className="flex flex-col gap-2">
          {sh.prodView === 'list' && list.map((p) => (
            <ProductCard
              econ={econ}
              key={p.id}
              S={S}
              p={p}
              onChange={bump}
              onRevise={() => startRevision(p)}
              ask={(text, yes) => ask(sh, text, yes, bump)}
              onFail={(r) => fail(sh, r, bump)}
            />
          ))}
        </div>
      </Card>
      </>
  );
}

function ProductCard({
  S, p, econ, onChange, onRevise, ask: askFn, onFail,
}: {
  S: GameState;
  econ: ReturnType<typeof lineEconomics>;
  p: Product;
  onChange: () => void;
  onRevise: () => void;
  ask: (text: string, yes: () => void) => void;
  onFail: (r: { ok: boolean; reason?: string }) => void;
}) {
  const [price, setP] = useState(String(Math.round(p.price * 100) / 100));
  useEffect(() => { setP(String(Math.round(p.price * 100) / 100)); }, [p.price]);
  const margin = p.price > 0 ? (p.price - p.unitCost) / p.price : 0;
  const y = gameYear(S);
  const maxLines = maxLinesFor(S, { kind: 'product', id: p.id });
  const active = p.status === 'sale' || p.status === 'contract';
  const segs = activeSegments(gameYf(S));
  const heat = p.temp / HEAT.l3;
  const needsPatch = p.status === 'sale' && S.platform?.secWaveFired && !S.platform.patchedIds.includes(p.id);
  const patched = S.platform?.patchedIds.includes(p.id);
  const applyPrice = () => { dispatch(S, { t: 'price', pid: p.id, v: +price }); onChange(); };
  return (
    <section className={'rounded-[10px] border bg-bg2 px-3 py-2.5 ' + (active ? 'border-line' : 'border-line/60 opacity-75')} data-testid={'product-' + p.id}>
      <div className="flex justify-between gap-2 flex-wrap items-center">
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          <b className="text-blue text-[15px]" data-tip={p.formerNames?.length ? t('ser_former', { list: p.formerNames.join(', ') }) : undefined}>{p.name}</b>
          <RevBadge rev={p.rev} />
          {(() => {
            const ser = seriesById(S, p.seriesId);
            const label = ser && !ser.system ? ser.name : p.brand;
            return label ? <span className="text-muted text-[12px]">{label}</span> : null;
          })()}
          <Badges S={S} p={p} />
          <SatBadge p={p} />
          {patched ? <span className="text-good text-[11px]">{t('patchedBadge')}</span> : null}
          <span className="num text-muted text-[11px]">{dateOf(p.launch).y} · {t('age', { y: y - dateOf(p.launch).y })}</span>
        </div>
        <div className="flex gap-1 items-center">
          {canSellRetail(S, p) ? (
            <>
              <input
                className="field w-[84px] num h-7"
                aria-label={t('price')}
                disabled={p.status === 'recalled'}
                value={price}
                onChange={(e) => setP(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') applyPrice(); }}
              />
              <button className="btn h-7" disabled={p.status === 'recalled'} onClick={applyPrice}>{t('set')}</button>
            </>
          ) : null}
          {p.status === 'sale' ? (
            <button className="btn h-7 w-8 px-0" data-tip={t('optPrice')} aria-label={t('optPrice')} onClick={() => { dispatch(S, { t: 'price', pid: p.id, v: bestPrice(S, p, p.price) }); onChange(); }}>
              <Icon name="bulb" size={15} className="text-warn" />
            </button>
          ) : null}
          <button className="btn h-7" data-testid={'prod-revise-' + p.id} onClick={onRevise}>
            <Icon name="revise" size={14} /> {t('prodRevise')}
          </button>
          {needsPatch ? (
            <button className="btn h-7" data-testid={'prod-patch-' + p.id} onClick={() => onFail(dispatch(S, { t: 'patchMicrocode', pid: p.id }))}>
              {t('patchMicro')}
            </button>
          ) : null}
          {p.status === 'sale' ? (
            <button className="btn h-7 w-8 px-0" data-tip={t('discontinue')} aria-label={t('discontinue')} onClick={() => { dispatch(S, { t: 'disc', pid: p.id }); onChange(); }}>
              <Icon name="stop" size={14} />
            </button>
          ) : p.status === 'disc' || p.retailHold || (p.status === 'contract' && !exclusiveBound(S, p.id)) ? (
            <button className="btn h-7" data-testid={'prod-resume-' + p.id} onClick={() => { dispatch(S, { t: 'resume', pid: p.id }); onChange(); }}>{p.status === 'contract' || p.retailHold ? t('resumeRetail') : t('resume')}</button>
          ) : null}
          {!active ? (
            <button className="btn danger h-7 w-8 px-0" data-tip={t('confirmDelete', { name: p.name })} aria-label={t('confirmDelete', { name: p.name })} onClick={() => askFn(t('confirmDelete', { name: p.name }), () => { dispatch(S, { t: 'delete', pid: p.id }); onChange(); })}>
              <Icon name="trash" size={14} />
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-x-4 gap-y-1 mt-2 text-[12px]" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
        <Cell k={t('perf')} v={fmtPerf(p.perf)} sub={`${fmtFreq(p.spec.freq)} · ${p.spec.cores}C${p.spec.smt ? '+SMT' : ''} · ${techName('node', p.spec.node)} · ${p.spec.pkg}`} />
        <Cell
          k={`${t('price')} / ${t('unitCost')}`}
          v={`${fmtMoney(p.price)} / ${fmtMoney(p.unitCost)}`}
          sub={<span className={margin < 0 ? 'text-bad' : 'text-good'}>{margin < 0 ? '▼' : '▲'} {t('margin')} {fmtPct(margin)}</span>}
        />
        <Cell k={t('salesDay')} v={fmtNum(p.avgSales)} sub={<span className={p.invWarn ? 'text-warn' : ''}>{t('stock')} {fmtNum(p.stock)}{p.invWarn ? ' !' : ''}</span>} tip={p.invWarn ? t('invWarn') : undefined} />
        <Cell k={t('profit')} v={fmtMoney(p.profit)} tone={p.profit < 0 ? 'text-bad' : 'text-good'} sub={`${t('p_sold')} ${fmtNum(p.sold)} · ${fmtMoney(p.revenue)}`} />
        <Cell
          k={`${t('yield')} · ${t('power')}`}
          v={<><span className={p.yield < 0.4 ? 'text-bad' : ''}>{fmtPct(p.yield)}</span> · {p.power.toFixed(1)} W</>}
          sub={
            <span className="flex items-center gap-1.5" data-tip={`${p.temp.toFixed(0)} / ${HEAT.l3}°C`}>
              <span className={'num ' + (p.temp >= HEAT.l1 ? 'text-bad' : '')}>{p.temp.toFixed(0)}°C</span>
              <Bar frac={heat} tone={heat > 0.85 ? 'red' : heat > 0.7 ? 'orange' : 'green'} />
            </span>
          }
        />
        {active ? (
          <div className="min-w-0" style={{ gridColumn: 'span 2' }}>
            <span className="caps flex items-center gap-1">{t('lines')} <Tip text={t('p_linesTip')} /></span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <LineStepper testid={'prod-lines-' + p.id} value={p.lines} max={maxLines} onSet={(v) => { dispatch(S, { t: 'lines', pid: p.id, v }); onChange(); }} />
              <span className="text-muted text-[11px] num">{t('p_linesAuto', { e: (p.prodLines || 0).toFixed(1) })}</span>
              <LineEconChip e={econ.retail[p.id]} />
            </div>
          </div>
        ) : null}
      </div>
      {p.status === 'sale' && p.noSaleDays >= 14 && boundToContract(S, p.id) ? (
        <p className="text-warn text-[11px] m-0 mt-1.5" data-testid={'prod-retail-starved-' + p.id}>! {t('p_retailStarved', { d: p.noSaleDays })}</p>
      ) : null}
      {p.sold > 0 ? (
        <div className="mt-2" data-tip={t('p_segTip')}>
          <Stack parts={segs.map((s, i) => ({ v: (p.seg && p.seg[s.id]) || 0, color: SEG_COLORS[i % SEG_COLORS.length], label: segName(s.id) + ' ' + fmtPct((p.seg && p.seg[s.id]) || 0) }))} />
        </div>
      ) : null}
    </section>
  );
}

function Cell({ k, v, sub, tone = 'text-ink', tip }: { k: string; v: React.ReactNode; sub?: React.ReactNode; tone?: string; tip?: string }) {
  return (
    <div className="min-w-0" data-tip={tip}>
      <span className="caps block truncate">{k}</span>
      <b className={'num text-[13px] block truncate ' + tone}>{v}</b>
      {sub ? <span className="block text-[11px] text-muted truncate">{sub}</span> : null}
    </div>
  );
}
