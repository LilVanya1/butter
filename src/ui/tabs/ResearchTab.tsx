import { NODES } from '../../data/nodes';
import { getLang } from '../../i18n/lang';
import { techName } from '../../i18n/names';
import { t } from '../../i18n/t';
import type { TechCat } from '../../types/ids';
import { dispatch, TECH_CATS, TECH_LISTS, techPrereq, archList, bestTech, fmtFreq, fmtMoney, fmtNum, equipMult, jobSpeed, allocate, researchInfo, waferSize } from '../../sim';
import { Bar, Card } from '../chrome/Kit';
import { fail, useShell } from '../game/store';

type Item = { id: string; year: number; ship?: number; minNode?: number; req?: string; reqProc?: string };
const CATS: [TechCat, Item[]][] = TECH_CATS.map((c) => [c, TECH_LISTS[c] as unknown as Item[]]);

export function ResearchTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const lm = equipMult(S);
  const al = allocate(S);
  const b = bestTech(S);
  return (
    <>
      <Card title={t('rdDept')}>
        <div className="flex gap-2 items-center flex-wrap">
          <label className="text-muted">{t('rdBudget')}</label>
          <input
            id="rd-budget"
            type="number"
            min={0}
            step={10000}
            className="field w-[140px]"
            defaultValue={S.company.rdBudget}
            key={S.company.rdBudget}
          />
          <button
            className="btn primary"
            onClick={() => {
              dispatch(S, { t: 'rdBudget', v: +(document.getElementById('rd-budget') as HTMLInputElement).value });
              bump();
            }}
          >
            {t('update')}
          </button>
          <span className="text-muted">{t('rdHint', { m: lm.toFixed(2) })}</span>
        </div>
        {S.researching.length ? (
          <h3 className="mt-3">
            {t('activeResearch')} · {t('rw_staff')}: {Math.round(S.rnd?.staff || 0)}
          </h3>
        ) : null}
        {S.researching.map((r, i) => (
          <div key={r.cat + r.id} className="flex items-center gap-2 my-1">
            <b>{techName(r.cat, r.id)}</b>
            <Bar frac={r.progress / r.days} tone="violet" />
            <span>
              {Math.ceil(Math.max(0, r.days - r.progress) / Math.max(0.01, jobSpeed(S, r, al[i])))} {t('days')}
            </span>
          </div>
        ))}
      </Card>
      <Card title={t('capSummary')}>
        <p>
          {t('cat_node')}: <b>{techName('node', b.node.id)}</b> · {t('cat_trans')}: <b>{techName('trans', b.trans.id)}</b> · {t('cat_pkg')}:{' '}
          <b>{b.pkg.name}</b> · {t('cat_arch')}:{' '}
          <b>
            {archList(S)
              .map((id) => techName('arch', id))
              .join(', ') || t('none')}
          </b>{' '}
          · {t('waferSize')}: <b>{waferSize(S)} mm</b>
        </p>
      </Card>
      {CATS.map(([cat, list]) => (
        <Card key={cat} title={t('cat_' + cat)}>
          {list.map((it) => {
            const inf = researchInfo(S, cat, it.id);
            const raw = it as unknown as Record<string, number | string>;
            const info =
              cat === 'node'
                ? t('nodeInfo', {
                    d: fmtNum(Number(raw.density)),
                    f: fmtFreq(Number(raw.fmax)),
                    w: Number(raw.wafer),
                    v: Number(raw.vdd),
                    c: fmtMoney(Number(raw.waferPrice)),
                  })
                : cat === 'trans'
                  ? t('transInfo', { f: Number(raw.fm), p: Number(raw.pm) })
                  : cat === 'pkg'
                    ? t('pkgInfo', { a: Number(raw.maxArea), p: Number(raw.maxPow), c: Number(raw.maxCores) })
                    : cat === 'arch'
                      ? archInfo(raw)
                      : getLang() === 'en' ? String(raw.descEn || '') : String(raw.desc || '');
            let reason = '';
            if (!inf.done && !inf.active && inf.reason && inf.reason !== 'done' && inf.reason !== 'active') {
              const idx = list.indexOf(it);
              reason =
                inf.reason === 'node'
                  ? t('r_node', { n: techName('node', NODES[it.minNode || 0].id) })
                  : inf.reason === 'prereq'
                    ? t('r_req', { n: techPrereq(cat, idx).map((id) => techName(cat, id)).join(' / ') })
                    : inf.reason === 'proc'
                      ? t('r_req', { n: techName('proc', it.reqProc || '') })
                      : t('r_' + inf.reason);
            }
            const shipNote = it.ship && !inf.done ? t('firstShip', { y: it.ship }) : '';
            const active = S.researching.find((x) => x.cat === cat && x.id === it.id);
            return (
              <div
                key={it.id}
                className={'flex justify-between gap-2 items-center py-1.5 border-b border-line/40 ' + (inf.done || inf.can ? '' : 'opacity-55')}
              >
                <div>
                  <b>{techName(cat, it.id)}</b>{' '}
                  {inf.done ? (
                    <span className="text-[10px] text-good border border-[#23593f] rounded px-1">{t('unlocked')}</span>
                  ) : active ? (
                    <span className="text-[10px] text-violet border border-[#4b3d7a] rounded px-1">
                      {t('researching')} {Math.floor((active.progress / active.days) * 100)}%
                    </span>
                  ) : (
                    <span className="text-[10px] text-warn border border-[#5c4a1f] rounded px-1">{t('unlocksIn', { y: it.year })}</span>
                  )}{' '}
                  <span className="text-muted text-[11px]">{info}</span>{' '}
                  {shipNote ? <span className="text-muted text-[11px]">· {shipNote}</span> : null} {reason ? <span className="text-muted text-[11px]">{reason}</span> : null}
                </div>
                {inf.done || inf.active ? null : (
                  <button
                    className={'btn ' + (inf.can ? 'primary' : '')}
                    disabled={!inf.can}
                    onClick={() => fail(sh, dispatch(S, { t: 'research', cat, id: it.id }), bump)}
                  >
                    {t('research')} {fmtMoney(inf.cost)} · {inf.days} {t('days')}
                  </button>
                )}
              </div>
            );
          })}
        </Card>
      ))}
    </>
  );
}

function archInfo(it: Record<string, number | string>) {
  const ipc = Number(it.ipc || 0);
  const smt = Number(it.smt || 0);
  const text = getLang() === 'en' ? String(it.descEn || '') : String(it.desc || '');
  return (
    text +
    (ipc ? ' · ×' + (1 + ipc).toFixed(2) + ' IPC (≥' + fmtNum(Number(it.reqT || 0)) + ' tr/core)' : '') +
    (smt ? ' · +' + Math.round(smt * 100) + '%' : '')
  );
}
