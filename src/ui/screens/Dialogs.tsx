import { t } from '../../i18n/t';
import { persistSettings, useShell, type Shell } from '../game/store';
import { Box } from '../chrome/Modal';
import { Saves } from './SavesDialog';

export function Dialogs() {
  const { sh, bump } = useShell('ui');
  if (!sh.modal || sh.modal === 'over') return null;
  if (sh.modal === 'about') return <About sh={sh} bump={bump} />;
  if (sh.modal === 'settings') return <Settings sh={sh} bump={bump} />;
  if (sh.modal === 'confirm') return <Confirm sh={sh} bump={bump} />;
  return <Saves sh={sh} bump={bump} />;
}

function About({ sh, bump }: { sh: Shell; bump: () => void }) {
  return (
    <Box
      onClose={() => {
        sh.modal = null;
        bump();
      }}
    >
      <h2 className="text-accent">{t('title')}</h2>
      <p>{t('aboutText')}</p>
      <h3 className="mt-3">{t('srcTitle')}</h3>
      <ul className="text-xs list-disc pl-4 space-y-1 my-2">
        {(t('srcText').match(/<li>(.*?)<\/li>/g) || []).map((li, i) => (
          <li key={i}>{li.slice(4, -5)}</li>
        ))}
      </ul>
      <p className="text-muted text-[11px]">{t('hotkeys')}</p>
      <div className="flex justify-end">
        <button
          className="btn primary"
          onClick={() => {
            sh.modal = null;
            bump();
          }}
        >
          OK
        </button>
      </div>
    </Box>
  );
}

function Settings({ sh, bump }: { sh: Shell; bump: () => void }) {
  const s = sh.settings;
  return (
    <Box
      onClose={() => {
        sh.modal = null;
        bump();
      }}
    >
      <h2 className="text-accent" data-testid="settings-dialog">{t('settings')}</h2>
      <div className="flex gap-2 items-center my-2">
        <span className="text-muted">{t('language')}</span>
        <button
          className={'btn ' + (s.lang === 'ru' ? 'primary' : '')}
          data-testid="lang-ru"
          onClick={() => {
            s.lang = 'ru';
            persistSettings(sh);
            bump();
          }}
        >
          Русский
        </button>
        <button
          className={'btn ' + (s.lang === 'en' ? 'primary' : '')}
          data-testid="lang-en"
          onClick={() => {
            s.lang = 'en';
            persistSettings(sh);
            bump();
          }}
        >
          English
        </button>
      </div>
      <label className="flex gap-2 my-2">
        <input
          type="checkbox"
          defaultChecked={s.autosave}
          id="set-autosave"
          onChange={(e) => {
            s.autosave = e.target.checked;
            persistSettings(sh);
          }}
        />{' '}
        {t('autosave')}
      </label>
      <label className="flex gap-2 my-2">
        <input
          type="checkbox"
          defaultChecked={s.histRivals !== false}
          onChange={(e) => {
            s.histRivals = e.target.checked;
            persistSettings(sh);
          }}
        />{' '}
        {t('histRivals')} <span className="text-muted text-[11px]">({t('histRivalsSet')})</span>
      </label>
      <label className="flex gap-2 my-2">
        <input
          type="checkbox"
          defaultChecked={s.jokes !== false}
          onChange={(e) => {
            s.jokes = e.target.checked;
            persistSettings(sh);
          }}
        />{' '}
        {t('jokes')} 🤡
      </label>
      <div className="flex gap-2 items-center">
        <span className="text-muted">{t('saveSlot')}</span>
        <select
          className="field"
          value={s.slot}
          onChange={(e) => {
            s.slot = +e.target.value;
            persistSettings(sh);
            bump();
          }}
        >
          {[1, 2, 3, 4, 5].map((i) => (
            <option key={i} value={i}>
              {t('slot', { n: i })}
            </option>
          ))}
        </select>
      </div>
      <p className="text-muted text-[11px]">{t('hotkeys')}</p>
      <div className="flex justify-end">
        <button
          className="btn primary"
          data-testid="settings-close"
          onClick={() => {
            sh.modal = null;
            bump();
          }}
        >
          {t('close')}
        </button>
      </div>
    </Box>
  );
}

function Confirm({ sh, bump }: { sh: Shell; bump: () => void }) {
  return (
    <Box>
      <p>{sh.confirmText}</p>
      <div className="flex justify-end gap-2">
        <button
          className="btn"
          onClick={() => {
            sh.modal = null;
            sh.block = false;
            bump();
          }}
        >
          {t('no')}
        </button>
        <button className="btn primary" onClick={() => sh.confirmYes?.()}>
          {t('yes')}
        </button>
      </div>
    </Box>
  );
}
