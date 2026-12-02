// Header: company, key numbers, clock controls. Re-renders on every simulation snapshot (cheap).
import { t } from '../../i18n/t';
import { capacity, fmtDate, fmtMoney, monthlyNet, saveSlot, valuation } from '../../sim';
import { Logo } from '../chrome/Logo';
import { SPEEDS, pushToast, useShell } from './store';
import { moodOf } from './mood';

export function TopBar() {
  const { sh, bump } = useShell();
  const S = sh.S;
  if (!S) return null;
  const net = monthlyNet(S);
  const mood = moodOf(S);
  return (
    <header className="flex justify-between gap-2 items-center flex-wrap px-3 py-1.5 border-b border-line bg-bg/95">
      <div className="flex gap-4 flex-wrap items-center">
        <div className="flex items-center gap-1.5">
          <Logo logo={S.company.logo} size={26} letter={S.company.name[0]} />
          <b>{S.company.name}</b>
          <span className="text-[16px] cursor-help" title={t(mood.k)}>{mood.e}</span>
        </div>
        <Stat k={t('date')} v={fmtDate(S.day)} />
        <Stat k={t('cash')} v={fmtMoney(S.company.cash)} tone={S.company.cash < 0 ? 'neg' : ''} />
        <Stat k={t('monthlyNet')} v={fmtMoney(net)} tone={net < 0 ? 'neg' : 'pos'} />
        <Stat k={t('debt')} v={S.company.debt > 0 ? fmtMoney(S.company.debt) : '—'} />
        <Stat k={t('cpus')} v={String(S.products.filter((p) => p.status === 'sale').length)} />
        <Stat k={t('valuation')} v={fmtMoney(valuation(S))} />
        <Stat k={t('capacity')} v={capacity(S).toLocaleString() + ' ' + t('wafersMo')} />
      </div>
      <div className="flex gap-1 flex-wrap">
        <button className={'btn ' + (sh.paused ? 'primary' : '')} data-testid="btn-pause" onClick={() => { sh.paused = !sh.paused; bump(); }}>⏸</button>
        {SPEEDS.map((s, i) => (
          <button key={s} data-testid={'btn-speed-' + s} className={'btn ' + (!sh.paused && sh.speedIdx === i ? 'primary' : '')} onClick={() => { sh.speedIdx = i; sh.paused = false; bump(); }}>
            {s}x
          </button>
        ))}
        <button className="btn" data-testid="btn-save" onClick={() => { if (saveSlot(S, sh.settings.slot)) { pushToast(sh, t('saved', { n: sh.settings.slot }), 'good'); bump(); } }}>
          💾 {t('save')}
        </button>
        <button className="btn" data-testid="btn-saves" onClick={() => { sh.modal = 'saves'; bump(); }}>📂</button>
        <button className="btn" data-testid="btn-settings" onClick={() => { sh.modal = 'settings'; bump(); }}>⚙</button>
        <button
          className="btn danger"
          data-testid="btn-menu"
          onClick={() => {
            sh.confirmText = t('confirmMenu');
            sh.confirmYes = () => { sh.S = null; sh.screen = 'menu'; sh.modal = null; sh.block = false; bump(); };
            sh.modal = 'confirm';
            sh.block = true;
            bump();
          }}
        >
          {t('menu')}
        </button>
      </div>
    </header>
  );
}

function Stat({ k, v, tone }: { k: string; v: string; tone?: string }) {
  const c = tone === 'neg' ? 'text-bad' : tone === 'pos' ? 'text-good' : 'text-blue';
  return (
    <div>
      <span className="block text-[9px] uppercase tracking-wide text-muted">{k}</span>
      <b className={c}>{v}</b>
    </div>
  );
}
