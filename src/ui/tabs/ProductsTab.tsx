import { fmtNum } from '../display';
import { SeriesPlan } from './SeriesPlan';
import { LinePool } from '../chrome/Lines';
import { useEffect, useState } from 'react';
import { segName, techName } from '../../i18n/names';
import { nodeById, transById } from '../../data/lookup';
import { t } from '../../i18n/t';
import { fmtFreq, fmtMoney, fmtPct, lineEconomics, maxFreq, nextRev, seriesById, splitLegacyRev } from '../../sim';
import { dispatch } from '../game/engine';
import type { Product } from '../../types/state';
import { Card, Empty, RevBadge, Seg } from '../chrome/Kit';
import { ask, fail, useShell } from '../game/store';
import { ProductCard } from './ProductCard';
import { ProductSheet } from './ProductSheet';
import { Portfolio } from './Portfolio';
import { Museum } from './Museum';

export function ProductsTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const isActiveProd = (p: Product) => p.status === 'sale' || p.status === 'contract';
  const econ = lineEconomics(S);
  const nAct = S.products.filter(isActiveProd).length;
  const [selected, select] = useState<number|undefined>(sh.openProduct);
  useEffect(()=>{if(sh.openProduct!==undefined){select(sh.openProduct);sh.openProduct=undefined;} });
  const [limit,more]=useState(100);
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

  const current = list.find(p => p.id === selected);
  function confirmDelete(p: Product) {
    ask(sh, t('confirmDelete', { name: p.name }), () => {
      const result = dispatch(S, { t: 'delete', pid: p.id });
      // Undo restores a same-day snapshot. Never roll back later simulation days.
      if (result.ok) sh.paused = true;
      else fail(sh, result, bump);
    }, bump);
  }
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
      <Museum S={S} />
      {current && <ProductSheet revise={startRevision} p={current} list={list} select={select} />}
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
        <Portfolio list={list} />
        {sh.prodView === 'series' ? groups.filter(g=>sh.prodSeriesFilter==='all'||g.key===sh.prodSeriesFilter).slice(0,limit).map(({ key, title, series }) => {
          const models = list.filter(p => seriesKey(p) === key);
          if (!models.length && (query || segment || sh.prodFilter !== 'all' || (sh.prodSeriesFilter !== 'all' && sh.prodSeriesFilter !== key))) return null;
          const all = S.products.filter(p => seriesKey(p) === key);
          const seen = new Set<number>();
          function row(p: Product, depth: number): React.ReactNode {
            if (seen.has(p.id)) return null;
            seen.add(p.id);
            return <div key={p.id}>
              <div className="flex gap-3 flex-wrap items-center border-t border-line py-2 num" style={{paddingLeft: Math.min(depth, 5)*14}}>
                <button className="text-blue flex-1 font-bold text-left" onClick={() => select(p.id)}>{depth ? '↳ ' : ''}{p.name} <RevBadge rev={p.rev}/></button>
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
            {series && !series.system && <div className="flex items-center gap-2 text-muted mb-2">{t('familyRep')} <meter min={0} max={100} value={series.rep}/> {Math.round(series.rep)}</div>}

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
            {series && !series.system && <SeriesPlan id={series.id} archived={!!series.archived}/>}
          </details>;
        }) : !list.length ? <Empty>{t('noProducts')}</Empty> : null}
        <div className="flex flex-col gap-2">
          {sh.prodView === 'list' && list.slice(0,limit).map((p) => (
            <ProductCard
              open={() => select(p.id)}
              econ={econ}
              key={p.id}
              S={S}
              p={p}
              onChange={bump}
              onRevise={() => startRevision(p)}
              onDelete={() => confirmDelete(p)}
              onFail={(r) => fail(sh, r, bump)}
            />
          ))}
          {(sh.prodView==='list'?list.length:groups.length)>limit && <button className="btn" onClick={()=>more(limit+100)}>{t('moreRows')}</button>}
        </div>
      </Card>
      </>
  );
}
