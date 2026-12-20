import { fmtDate } from '../display';
// 0.0.5b main menu: two-column hub — quick continue card and actions on the left, era roadmap and hotkeys on the right.
import { VERSION_LABEL } from '../../data/meta';
import { t } from '../../i18n/t';
import { fmtMoney, slotInfo } from '../../sim';
import { Icon } from '../chrome/Icons';
import { Logo } from '../chrome/Logo';
import { bootGame, latestSlot, safeLoad, slotLabel, useShell } from '../game/store';
import { Dialogs } from './Dialogs';

const ERAS: [number, string, string][] = [
  [1971, 'era_1971', '#22c3a6'],
  [1981, 'era_1981', '#4ea1ff'],
  [1993, 'era_1993', '#a78bfa'],
  [2005, 'era_2005', '#f5b942'],
  [2015, 'era_2015', '#3ddc84'],
  [2030, 'era_2030', '#ff5d5d'],
];

export function MenuScreen() {
  const { sh, bump } = useShell('ui');
  const latest = latestSlot();
  const info = latest ? slotInfo(latest) : null;
  const open = (m: 'saves' | 'settings' | 'about') => { sh.modal = m; bump(); };
  return (
    <div className="min-h-full flex flex-col p-6 max-w-[1280px] mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Logo logo={{ shape: 'chip', h: 170, s: 70, l: 45 }} size={36} letter="C" />
        <b className="text-[16px]">{t('title')}</b>
        <span className="chip border-accent/60 text-accent num">v{VERSION_LABEL}</span>
        <span className="text-muted text-[12px] max-md:hidden">{t('subtitle')}</span>
      </div>
      <div className="grid lg:grid-cols-[1.05fr_1fr] gap-6 my-auto items-center">
        <div className="flex flex-col gap-3">
          <h1 className="text-[44px] leading-[1.05] font-bold m-0 bg-linear-to-r from-accent via-blue to-violet bg-clip-text text-transparent">{t('title')}</h1>
          <p className="text-ink2 text-[15px] m-0 mb-2">{t('menu_tagline')}</p>
          {latest && info && !('corrupt' in info && info.corrupt) ? (
            <div className="card mb-0 border-accent/60">
              <div className="caps mb-1">{t('menu_lastSave')} · {slotLabel(latest)}</div>
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <b className="text-[18px] block truncate">{info.name}</b>
                  <span className="num text-[12px] text-blue">
                    {info.day !== undefined ? fmtDate(info.day) : ''} · {info.cash !== undefined ? fmtMoney(info.cash) : ''} · {info.difficulty ? t(info.difficulty) : ''}
                  </span>
                </div>
                <button
                  className="btn primary big"
                  data-testid="menu-continue"
                  onClick={() => {
                    const S = safeLoad(latest, sh);
                    if (S) bootGame(sh, S, bump);
                    else bump();
                  }}
                >
                  <Icon name="play" size={14} /> {t('continueGame')}
                </button>
              </div>
            </div>
          ) : latest ? (
            <button className="btn big" data-testid="menu-continue" onClick={() => { const S = safeLoad(latest, sh); if (S) bootGame(sh, S, bump); else bump(); }}>
              {t('continueGame')}
            </button>
          ) : null}
          <button className="btn primary big py-3 text-[15px]" data-testid="menu-new" onClick={() => { sh.screen = 'new'; bump(); }}>
            + {t('newGame')}
          </button>
          <div className="grid grid-cols-3 gap-2">
            <button className="btn big" data-testid="menu-load" onClick={() => open('saves')}><Icon name="folder" size={15} /> {t('loadGame')}</button>
            <button className="btn big" data-testid="menu-settings" onClick={() => open('settings')}><Icon name="gear" size={15} /> {t('settings')}</button>
            <button className="btn big" data-testid="menu-about" onClick={() => open('about')}><Icon name="info" size={15} /> {t('about')}</button>
          </div>
          <div className="card mb-0 mt-1">
            <div className="caps mb-1.5 flex items-center gap-1.5"><Icon name="keyboard" size={14} /> {t('keys_title')}</div>
            <div className="flex flex-wrap gap-1.5 text-[12px]">
              {[['Space', 'hk_pause'], ['1–5', 'hk_speed'], ['S', 'hk_save'], ['[ ]', 'hk_tabs'], ['L', 'hk_log'], ['Esc', 'hk_close']].map(([k, d]) => (
                <span key={k} className="flex items-center gap-1.5 text-muted">
                  <kbd className="num rounded border border-line2 bg-bg2 px-1.5 text-ink text-[11px]">{k}</kbd> {t(d)}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="card mb-0">
          <h2 className="text-[16px] font-semibold m-0 mb-3">{t('era_title')}</h2>
          <ol className="list-none m-0 p-0 relative">
            <i aria-hidden="true" className="absolute left-[21px] top-2 bottom-2 w-px bg-line" />
            {ERAS.map(([y, k, c]) => (
              <li key={y} className="relative flex items-center gap-3 py-2">
                <span className="num z-10 w-11 h-11 rounded-full grid place-items-center text-[11px] font-bold bg-bg2 border-2" style={{ borderColor: c, color: c }}>
                  {y}
                </span>
                <span className="flex-1 rounded-lg border border-line bg-bg2 px-3 py-2 text-[13px] text-ink2">{t(k)}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <footer className="num text-muted text-[11px] mt-6 flex justify-between">
        <span>{t('title')} {VERSION_LABEL}</span>
        <span>file:// · offline</span>
      </footer>
      <Dialogs />
    </div>
  );
}
