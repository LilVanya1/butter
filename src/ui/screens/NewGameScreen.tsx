import { LOGO_SHAPES } from '../../data/meta';
import { t } from '../../i18n/t';
import { HIST_COMPANIES } from '../../data/history/companies';
import { newGame } from '../../sim';
import { Logo } from '../chrome/Logo';
import { bootGame, persistSettings, useShell, type Shell } from '../game/store';

export function NewGameScreen() {
  const { sh, bump } = useShell('ui');
  const L = sh.logo;
  return (
    <div className="min-h-full flex items-center justify-center p-5">
      <div className="card w-full max-w-[760px]">
        <h1 className="text-xl mb-2">{t('createCompany')}</h1>
        <div className="grid md:grid-cols-[1fr_190px] gap-5">
          <div>
            <Label text={t('companyName')} />
            <input id="n-name" className="field w-full" maxLength={28} defaultValue={sh.settings.lang === 'en' ? 'Silicon Star' : 'Кремний-Звезда'} />
            <Label text={t('founder')} />
            <input id="n-founder" className="field w-full" maxLength={28} defaultValue={sh.settings.lang === 'en' ? 'Lil Van' : 'Лил Ван'} />
            <Label text={t('logo')} />
            <div className="flex gap-1.5 flex-wrap">
              {LOGO_SHAPES.map((s) => (
                <button
                  key={s}
                  className={'p-1 rounded-lg border bg-bg2 ' + (L.shape === s ? 'border-accent' : 'border-line')}
                  onClick={() => {
                    L.shape = s;
                    bump();
                  }}
                >
                  <Logo logo={{ ...L, shape: s }} size={34} />
                </button>
              ))}
            </div>
            <Slider
              label={t('hue')}
              min={0}
              max={359}
              value={L.h}
              suffix=""
              onChange={(v) => {
                L.h = v;
                bump();
              }}
            />
            <Slider
              label={t('sat')}
              min={0}
              max={100}
              value={L.s}
              suffix="%"
              onChange={(v) => {
                L.s = v;
                bump();
              }}
            />
            <Slider
              label={t('light')}
              min={15}
              max={85}
              value={L.l}
              suffix="%"
              onChange={(v) => {
                L.l = v;
                bump();
              }}
            />
          </div>
          <div className="flex items-center justify-center bg-bg2 rounded-xl border border-line">
            <Logo logo={L} size={150} letter={(document.getElementById('n-name') as HTMLInputElement | null)?.value?.[0] || 'C'} />
          </div>
        </div>
        <Label text={t('difficulty')} />
        <div className="grid md:grid-cols-3 gap-2.5">
          {(['easy', 'normal', 'hard'] as const).map((d) => (
            <button
              key={d}
              data-testid={'new-diff-' + d}
              className={'text-left rounded-[10px] border p-3 ' + (sh.difficulty === d ? 'border-accent bg-accent/10' : 'border-line bg-bg2')}
              onClick={() => {
                sh.difficulty = d;
                bump();
              }}
            >
              <b className="block mb-1">{t(d)}</b>
              <span className="text-muted text-xs">{t(d + 'Desc')}</span>
            </button>
          ))}
        </div>
        <label className="flex gap-1.5 items-center my-2">
          <input type="checkbox" id="n-hist" defaultChecked={sh.settings.histRivals !== false} /> {t('histRivals')}
        </label>
        <p className="text-muted text-[11px]">{t('histRivalsDesc')}</p>
        <div className="flex justify-end gap-2 mt-3">
          <button
            className="btn big"
            data-testid="new-back"
            onClick={() => {
              sh.screen = 'menu';
              bump();
            }}
          >
            {t('back')}
          </button>
          <button className="btn primary big" data-testid="new-start" onClick={() => start(sh, bump)}>
            {t('startGame')}
          </button>
        </div>
      </div>
    </div>
  );
}

function start(sh: Shell, bump: () => void) {
  const name = (document.getElementById('n-name') as HTMLInputElement).value.trim() || 'Silicon Star';
  const founder = (document.getElementById('n-founder') as HTMLInputElement).value.trim() || 'Founder';
  const hist = (document.getElementById('n-hist') as HTMLInputElement).checked;
  sh.settings.histRivals = hist;
  persistSettings(sh);
  bootGame(sh, newGame({ name, founder, difficulty: sh.difficulty, logo: { ...sh.logo }, histRivals: hist && !!HIST_COMPANIES }), bump);
}

function Label({ text }: { text: string }) {
  return <label className="block text-muted mt-3 mb-1">{text}</label>;
}

function Slider({
  label,
  min,
  max,
  value,
  suffix,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  value: number;
  suffix: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="grid grid-cols-[190px_1fr_70px] gap-2 items-center my-1.5">
      <span className="text-muted">{label}</span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(+e.target.value)} />
      <span className="text-accent text-right text-xs">
        {value}
        {suffix}
      </span>
    </div>
  );
}
