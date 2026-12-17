import { fmtNum } from '../display';
import { HIST_CHIPS } from '../../data/history/chips';
import { evalDesign } from '../../sim/design/eval';
import { stage } from '../../sim/products/lifecycle';
import { SeriesPlan } from './SeriesPlan';
import { Schedule } from './Schedule';
import { launchInterest } from '../../sim/series/reputation';
import { LineEconChip, LinePool, LineStepper } from '../chrome/Lines';
import { useEffect, useState, useRef } from 'react';
import { HEAT } from '../../data/economy';
import { activeSegments } from '../../data/segments';
import { segName, techName } from '../../i18n/names';
import { nodeById, transById } from '../../data/lookup';
import { t } from '../../i18n/t';
import { bestPrice, boundToContract, canSellRetail, dateOf, exclusiveBound, fmtFreq, fmtMoney, fmtPct, fmtPerf, gameYear, gameYf, lineEconomics, maxFreq, maxLinesFor, nextRev, seriesById, splitLegacyRev } from '../../sim';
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
      {current && <ProductSheet p={current} list={list} select={select} />}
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
            {series && !series.system && !series.archived && <SeriesPlan id={series.id}/>}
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
              ask={(text, yes) => ask(sh, text, yes, bump)}
              onFail={(r) => fail(sh, r, bump)}
            />
          ))}
          {(sh.prodView==='list'?list.length:groups.length)>limit && <button className="btn" onClick={()=>more(limit+100)}>{t('moreRows')}</button>}
        </div>
      </Card>
      </>
  );
}

function ProductCard({
  S, p, econ, open, onChange, onRevise, ask: askFn, onFail,
}: {
  S: GameState;
  econ: ReturnType<typeof lineEconomics>;
  p: Product;
  open: () => void;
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
          <button onClick={open} className="font-bold text-blue text-[15px] hover:underline" data-tip={p.formerNames?.length ? t('ser_former', { list: p.formerNames.join(', ') }) : undefined}>{p.name}</button>
          <RevBadge rev={p.rev} />
          {(() => {
            const ser = seriesById(S, p.seriesId);
            const label = ser && !ser.system ? ser.name : p.brand;
            return label ? <span className="text-muted text-[12px]">{label}</span> : null;
          })()}
          <Badges S={S} p={p} />
          <SatBadge p={p} /><span className="text-muted">{t('life_'+stage(p))}</span>
          {!!launchInterest(p,S.day) && <span className="text-good">{t('familyRep')} +{fmtPct(launchInterest(p,S.day))}</span>}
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
            <button className="btn h-7 w-8 px-0" data-testid="stop-model" data-tip={t('discontinue')} aria-label={t('discontinue')} onClick={() => { dispatch(S, { t: 'disc', pid: p.id }); onChange(); }}>
              <Icon name="stop" size={14} />
            </button>
          ) : p.status === 'disc' || p.retailHold || (p.status === 'contract' && !exclusiveBound(S, p.id)) ? (
            <button className="btn h-7" data-testid={'prod-resume-' + p.id} onClick={() => { dispatch(S, { t: 'resume', pid: p.id }); onChange(); }}>{p.status === 'contract' || p.retailHold ? t('resumeRetail') : t('resume')}</button>
          ) : null}
          {!active ? (
            <button className="btn danger h-7 w-8 px-0" data-testid="delete-model" data-tip={t('confirmDelete', { name: p.name })} aria-label={t('confirmDelete', { name: p.name })} onClick={() => askFn(t('confirmDelete', { name: p.name }), () => { dispatch(S, { t: 'delete', pid: p.id }); onChange(); })}>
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

function ProductSheet({p,list,select}: {p:Product; list:Product[]; select:(id?: number)=>void}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, change] = useState('view');
  const [compare, setCompare] = useState<number>();
  useEffect(() => { ref.current?.showModal(); }, []);
  const other = list.find(x => x.id !== p.id && x.id === compare) ?? list.find(x => x.id !== p.id);
  const fields = (x: Product) => [
    [t('pv_freq'), fmtFreq(x.spec.freq)], [t('pv_node'), techName('node',x.spec.node)],
    [t('pv_package'), x.spec.pkg], [t('pv_cores'), String(x.spec.cores)],
    ['L1 / L2 / L3', [x.spec.l1,x.spec.l2,x.spec.l3].join(' / ')+' KB'],
    [t('perf'),fmtPerf(x.perf)], ['IPC',x.ipc.toFixed(2)], [t('pv_power'),x.power.toFixed(2)+' W'],
    [t('pv_area'),x.spec.area+' mm²'], [t('pv_transistors'),fmtNum(x.transistors)],
  ];
  const spec = fields(p);
  const second = other && fields(other);
  const dip = p.spec.pkg.startsWith('DIP');
  const die = tab === 'die';
  const S=useShell().sh.S!;
  const blocks:Record<string,number>={};
  if(die) evalDesign(p.spec,dateOf(p.launch).y,undefined,blocks);
  const parts=Object.entries(blocks).filter(([,n])=>n>0);
  const total=parts.reduce((sum,[,n])=>sum+n,0);
  const peers=tab==='history'?HIST_CHIPS.filter(c=>c.y===dateOf(p.launch).y && c.yf<=gameYf(S)):[];
  const move = (n:number) => select(list[(list.indexOf(p)+n+list.length)%list.length].id);
  return <dialog ref={ref} aria-label={p.name} onClose={() => select()}
    onKeyDown={e => {
      if(e.target instanceof HTMLSelectElement) return;
      if(e.key === 'ArrowLeft') move(-1);
      if(e.key === 'ArrowRight') move(1);
    }}
    className="card m-auto w-[min(94vw,900px)] max-h-[92vh] overflow-auto p-5 text-inherit backdrop:bg-black/75">
    <div className="flex items-center gap-3 mb-4">
      <div className="flex-1"><div className="text-muted text-xs">{p.brand} · {dateOf(p.launch).y}</div>
        <h2 className="font-bold text-xl">{p.name} <RevBadge rev={p.rev}/></h2></div>
      <button className="btn" aria-label={t('pv_prev')} onClick={() => move(-1)}>←</button>
      <button className="btn" aria-label={t('pv_next')} onClick={() => move(1)}>→</button>
      <button className="btn" aria-label={t('pv_close')} onClick={() => select()}>×</button>
    </div>
    <div className="flex flex-wrap gap-1 mb-4">
      {['view','die','sheet','history','sales','compare'].map(k =>
        <button key={k} className="btn" aria-pressed={tab===k} style={tab===k?{color:'#70cfff',borderColor:'#4ea1ff'}:undefined}
          onClick={() => change(k)}>{t('pv_'+k)}</button>)}
    </div>
    {(tab==='view'||die) && <div className="rounded-xl bg-[#09121e] text-center p-4">
      <svg viewBox="0 0 480 260" role="img" aria-label={t('pv_'+tab)} className="w-full max-h-[42vh]">
        <defs>
          <linearGradient id="metalSheet" x2="1" y2="1">
            {['#89949e','#e7edf0','#8898a2','#c6d1d6'].map((color,i)=><stop key={color} offset={i/3} stopColor={color}/>)}
          </linearGradient>
          <pattern id="gridSheet" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" stroke="#1b3043" fill="none"/></pattern>
        </defs>
        <rect width="480" height="260" fill="url(#gridSheet)"/>
        {die ? <g transform="translate(134 24)">
          <rect width="212" height="212" fill="#143849" stroke="#71e7d4" strokeWidth="3"/>
          {parts.map(([key,n],i)=>{
            const height=212*n/total;
            const y=parts.slice(0,i).reduce((sum,[,v])=>sum+212*v/total,0);
            return <g key={key} transform={'translate(0 '+y+')'}>
              <title>{key} · {fmtNum(n)}</title>
              <rect width="212" height={height} fill={['#205977','#116958','#6744a2','#964b32','#375392'][i]} stroke="#92d7ed"/>
              {key==='CPU' && Array.from({length:p.spec.cores-1},(_,j)=><path key={j} stroke="#ffffff30" d={'M'+212*(j+1)/p.spec.cores+' 0v'+height}/>)}
              {height>14 && <text x="106" y={height/2+4} fontSize="11" textAnchor="middle" fill="white">{key} · {fmtPct(n/total)}</text>}
            </g>;
          })}
        </g> : <>
          {dip && Array.from({length:16},(_,i)=><rect key={i} x={99+i*18} y="50" width="11" height="160" fill="url(#metalSheet)"/>)}
          <rect x={dip?80:130} y={dip?73:20} width={dip?320:220} height={dip?114:220} rx="6" fill={dip?'#272930':'#165e52'} stroke={dip?'#626772':'#48a58c'} strokeWidth="3"/>
          {!dip && ['PGA','PLCC','BGA'].includes(p.spec.pkg) && [0,90,180,270].map(angle=><g key={angle} transform={'rotate('+angle+' 240 130)'}>
            {Array.from({length:20},(_,i)=><rect key={i} x={142+i*10} y={p.spec.pkg==='PLCC'?10:24} width="6" height={p.spec.pkg==='PLCC'?14:6} rx={p.spec.pkg==='BGA'?3:1} fill="#dfb85b"/>)}
          </g>)}
          {!dip && <rect x="148" y="38" width="184" height="184" rx="8" fill="url(#metalSheet)"/>}
          <circle cx={dip?96:141} cy={dip?90:31} r="4" fill="#edbf60"/>
          <g fill={dip?'#e4d7b6':'#283944'} textAnchor="middle" fontFamily="monospace">
            <text x="240" y="128" fontWeight="bold" fontSize={Math.min(19,260/p.name.length)}>{p.name}</text>
            <text x="240" y="151" fontSize="12">{p.spec.pkg} · {dateOf(p.launch).y}</text>
          </g>
        </>}
      </svg>
      <div className="text-muted">{die ? t('pv_schematic') : p.spec.pkg} · {techName('node',p.spec.node)} · {fmtFreq(p.spec.freq)}</div>
    </div>}
    {tab==='compare' && (other ? <select aria-label={t('pv_compare')} value={other.id} onChange={e=>setCompare(+e.target.value)}>
      {list.filter(x=>x.id!==p.id).map(x=><option key={x.id} value={x.id}>{x.name} {x.rev}</option>)}
    </select> : <Empty>{t('pv_missing')}</Empty>)}
    {(tab==='sheet'||(tab==='compare' && other)) && <table className="w-full text-right num">
      <thead><tr><th/><th>{p.name}</th>{tab==='compare' && <th>{other?.name}</th>}</tr></thead>
      <tbody>{spec.map(([key,value],i)=><tr className="border-t border-line" key={key}>
        <th className="text-muted text-left py-2">{key}</th><td>{value}</td>{tab==='compare' && <td>{second?.[i][1]}</td>}</tr>)}</tbody>
    </table>}
    {tab==='sheet' && <a className="btn inline-block mt-3" download={p.name+'.txt'} href={'data:text/plain;charset=utf-8,'+encodeURIComponent([p.name,...spec.map(row=>row.join('  '))].join('\n'))}>{t('pv_export')}</a>}
    {tab==='history' && <div className="border-l-2 border-accent pl-4">{dateOf(p.launch).y} · {p.name} <RevBadge rev={p.rev}/>
      {!!p.formerNames?.length && <p>{t('ser_former',{list:p.formerNames.join(', ')})}</p>}</div>}
    {tab==='history' && peers.map(c=><div key={c.idx} className="num border-b border-line py-2">{c.ref} · {fmtFreq(c.mhz)} · {c.nm} nm · {c.cores}C</div>)}
    {tab==='sales' && S.contracts?.active.filter(c=>c.productId===p.id).map(c=><p key={c.id}>{c.clientName} · {fmtNum(c.unitsDelivered)} / {fmtNum(c.unitsTotal)}</p>)}
    {tab==='sales' && <Schedule key={p.id} p={p}/>}
    {tab==='sales' && <div className="grid grid-cols-2 gap-3">{[[t('p_sold'),fmtNum(p.sold)],[t('pv_revenue'),fmtMoney(p.revenue)],[t('profit'),fmtMoney(p.profit)],[t('pv_stock'),fmtNum(p.stock)]].map(([label,value])=>
      <div key={label} className="bg-bg2 rounded-lg p-4"><div className="text-muted">{label}</div><b className="text-xl num">{value}</b></div>)}</div>}
  </dialog>;
}
