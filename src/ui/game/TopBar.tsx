import { fmtDate, fmtNum } from '../display';
// HUD: company, key numbers, clock controls. Re-renders on every simulation snapshot (cheap).
import { t } from '../../i18n/t';
import { capacity, effectiveFoundryLines, fmtMoney, monthlyNet, saveSlot, valuation } from '../../sim';
import { Icon } from '../chrome/Icons';
import { Logo } from '../chrome/Logo';
import { SPEEDS, pushToast, useShell } from './store';

export function TopBar() {
  const { sh, bump } = useShell();
  const S = sh.S;
  if (!S) return null;
  const net = monthlyNet(S);
  const cap = effectiveFoundryLines(S);
  const onSale = S.products.filter((p) => p.status === 'sale').length;
  return (
    <header className="h-[56px] shrink-0 flex justify-between gap-3 items-center px-3 border-b border-line bg-bg2">
      <div className="flex gap-5 items-center min-w-0">
        <div className="flex items-center gap-2 min-w-0 w-[184px] max-[1180px]:w-auto">
          <Logo logo={S.company.logo} size={30} letter={S.company.name[0]} />
          <div className="min-w-0 max-[1180px]:hidden">
            <b className="block truncate leading-tight">{S.company.name}</b>
            <span className="num text-[11px] text-accent">{fmtDate(S.day)}</span>
            <span className="text-[11px] text-muted"> · {t(S.difficulty)}</span>
          </div>
        </div>
        <span className="num text-[12px] text-accent hidden max-[1180px]:inline">{fmtDate(S.day)}</span>
        <Stat k={t('cash')} v={fmtMoney(S.company.cash)} tone={S.company.cash < 0 ? 'neg' : ''} tip={t('hud_cashTip', { d: S.company.debt > 0 ? fmtMoney(S.company.debt) : '—' })} />
        <Stat k={t('monthlyNet')} v={(net < 0 ? '▼ ' : '▲ ') + fmtMoney(Math.abs(net))} tone={net < 0 ? 'neg' : 'pos'} />
        <Stat k={t('valuation')} v={fmtMoney(valuation(S))} />
        <Stat
          k={t('hud_lines')}
          v={`${(S.fab.used || 0).toFixed(1)} / ${cap.toFixed(cap % 1 ? 1 : 0)}`}
          tip={t('hud_linesTip', { w: fmtNum(capacity(S)) })}
          tone="plain"
        />
        <Stat k={t('hud_onSale')} v={String(onSale)} tone="plain" />
      </div>
      <div className="flex gap-1 items-center shrink-0">
        <button
          className={'btn w-9 h-8 px-0 ' + (sh.paused ? 'primary' : '')}
          data-testid="btn-pause"
          data-tip={t('hud_pause')} aria-label={t('hud_pause')}
          onClick={() => { sh.paused = !sh.paused; bump(); }}
        >
          <Icon name={sh.paused ? 'play' : 'pause'} />
        </button>
        <div className="flex rounded-md border border-line bg-bg p-0.5 gap-0.5">
          {SPEEDS.map((s, i) => (
            <button
              key={s}
              data-testid={'btn-speed-' + s}
              data-tip={t('hud_speed', { s, k: i + 1 })} aria-label={t('hud_speed', { s, k: i + 1 })}
              className={'num text-[12px] h-7 min-w-9 px-1.5 rounded cursor-pointer ' + (!sh.paused && sh.speedIdx === i ? 'bg-accent2 text-white' : 'text-ink2 hover:bg-raise')}
              onClick={() => { sh.speedIdx = i; sh.paused = false; bump(); }}
            >
              {s}×
            </button>
          ))}
        </div>
        <span className="w-px h-6 bg-line mx-1" />
        <button
          className="btn h-8"
          data-testid="btn-save"
          data-tip={t('hud_saveTip', { n: sh.settings.slot })} aria-label={t('hud_saveTip', { n: sh.settings.slot })}
          onClick={() => { if (saveSlot(S, sh.settings.slot)) { pushToast(sh, t('saved', { n: sh.settings.slot }), 'good'); bump(); } }}
        >
          <Icon name="save" />
          <span className="max-[1400px]:hidden">{t('save')}</span>
        </button>
        <button className="btn h-8 w-9 px-0" data-testid="btn-saves" data-tip={t('hud_slots')} aria-label={t('hud_slots')} onClick={() => { sh.modal = 'saves'; bump(); }}>
          <Icon name="folder" />
        </button>
        <button className="btn h-8 w-9 px-0" data-testid="btn-settings" data-tip={t('hud_settings')} aria-label={t('hud_settings')} onClick={() => { sh.modal = 'settings'; bump(); }}>
          <Icon name="gear" />
        </button>
        <button
          className="btn danger h-8"
          data-testid="btn-menu"
          onClick={() => {
            sh.confirmText = t('confirmMenu');
            sh.confirmYes = () => { sh.S = null; sh.screen = 'menu'; sh.modal = null; sh.block = false; bump(); };
            sh.modal = 'confirm';
            sh.block = true;
            bump();
          }}
        >
          <Icon name="exit" />
          <span className="max-[1400px]:hidden">{t('menu')}</span>
        </button>
      </div>
    </header>
  );
}

function Stat({ k, v, tone, tip }: { k: string; v: string; tone?: string; tip?: string }) {
  const c = tone === 'neg' ? 'text-bad' : tone === 'pos' ? 'text-good' : tone === 'plain' ? 'text-ink' : 'text-blue';
  return (
    <div className="min-w-0" data-tip={tip}>
      <span className="caps block leading-tight">{k}</span>
      <b className={'num text-[14px] whitespace-nowrap ' + c}>{v}</b>
    </div>
  );
}
