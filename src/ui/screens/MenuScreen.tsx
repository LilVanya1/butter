import { VERSION } from '../../data/meta';
import { t } from '../../i18n/t';
import { Logo } from '../chrome/Logo';
import { bootGame, latestSlot, safeLoad, useShell } from '../game/store';

import { Dialogs } from './Dialogs';
export function MenuScreen() {
  const { sh, bump } = useShell('ui');
  const latest = latestSlot();
  return (
    <div className="min-h-full flex items-center justify-center p-5">
      <div className="text-center max-w-[520px]">
        <Logo logo={{ shape: 'chip', h: 205, s: 80, l: 55 }} size={96} letter="C" />
        <h1 className="text-5xl font-semibold bg-linear-to-r from-accent via-blue to-violet bg-clip-text text-transparent mt-2">{t('title')}</h1>
        <p className="text-muted text-[15px] mb-6">{t('subtitle')}</p>
        <div className="flex flex-col gap-2.5 w-[260px] mx-auto mb-6">
          <button
            className="btn primary big"
            data-testid="menu-new"
            onClick={() => {
              sh.screen = 'new';
              bump();
            }}
          >
            {t('newGame')}
          </button>
          {latest ? (
            <button
              className="btn big"
              data-testid="menu-continue"
              onClick={() => {
                const S = safeLoad(latest, sh);
                if (S) bootGame(sh, S, bump);
                else bump();
              }}
            >
              {t('continueGame')}
            </button>
          ) : null}
          <button
            className="btn big"
            data-testid="menu-load"
            onClick={() => {
              sh.modal = 'saves';
              bump();
            }}
          >
            {t('loadGame')}
          </button>
          <button
            className="btn big"
            data-testid="menu-settings"
            onClick={() => {
              sh.modal = 'settings';
              bump();
            }}
          >
            {t('settings')}
          </button>
          <button
            className="btn big"
            data-testid="menu-about"
            onClick={() => {
              sh.modal = 'about';
              bump();
            }}
          >
            {t('about')}
          </button>
        </div>
        <p className="text-muted text-[11px]">
          v{VERSION} · {t('hotkeys')}
        </p>
        <Dialogs />
      </div>
    </div>
  );
}
