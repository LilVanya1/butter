import { playCue } from '../cues';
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
      <div className="flex flex-wrap gap-2">
        <label>{t('zoomUI')} <select className="field" value={s.scale??100} onChange={e=>{s.scale=+e.target.value;persistSettings(sh);bump();}}>
          {[90,100,110,125].map(n=><option key={n} value={n}>{n}%</option>)}
        </select></label>
        <label>{t('lifeDay')} <select className="field" value={s.dateStyle??''} onChange={e=>{s.dateStyle=e.target.value==='long'?'long':e.target.value?'numeric':undefined;persistSettings(sh);bump();}}>
          <option value="">1971/1/1</option><option value="numeric">01.01.1971</option><option value="long">{t('longDate')}</option>
        </select></label>
        <label>{t('numUI')} <select className="field" value={s.numbers??''} onChange={e=>{s.numbers=e.target.value==='full'?'full':e.target.value?'short':undefined;persistSettings(sh);bump();}}>
          <option value="">1.20M</option><option value="short">{t('shortNum')}</option><option value="full">1 200 000</option>
        </select></label>
        <label><input data-testid="sound-toggle" type="checkbox" checked={!!s.sound} onChange={e=>{
          s.sound=e.target.checked;
          if (s.sound) playCue('launch');
          persistSettings(sh);
          bump();
        }}/> {t('soundCues')}</label>
        <label><input type="checkbox" checked={!!s.reducedMotion} onChange={e=>{s.reducedMotion=e.target.checked;persistSettings(sh);bump();}}/> {t('noMotion')}</label>
      </div>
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
          data-testid="confirm-no"
          onClick={() => {
            sh.modal = null;
            sh.block = false;
            bump();
          }}
        >
          {t('no')}
        </button>
        <button className="btn primary" data-testid="confirm-yes" onClick={() => sh.confirmYes?.()}>
          {t('yes')}
        </button>
      </div>
    </Box>
  );
}
