import { LOGO_SHAPES } from '../../data/meta';
import { t } from '../../i18n/t';
import { HIST_COMPANIES } from '../../data/history/companies';
import { newGame } from '../../sim';
import { Icon } from '../chrome/Icons';
import { FounderPicker } from './FounderPicker';
import { Logo } from '../chrome/Logo';
import { bootGame, persistSettings, useShell, type Shell } from '../game/store';

export function NewGameScreen() {
  const { sh, bump } = useShell('ui');
  const L = sh.logo;
  return (
    <div className="min-h-full p-6 max-w-[1180px] mx-auto flex flex-col justify-center">
      <div className="flex items-center gap-3 mb-4">
        <button className="btn" data-testid="new-back" onClick={() => { sh.screen = 'menu'; bump(); }}>← {t('back')}</button>
        <h1 className="text-[20px] font-bold m-0">{t('createCompany')}</h1>
        <span className="chip border-accent/60 text-accent num">1971</span>
      </div>
      <div className="grid lg:grid-cols-[1.25fr_1fr] gap-4 items-start">
        <section className="card mb-0">
          <div className="grid md:grid-cols-[1fr_170px] gap-4">
            <div>
              <Label text={t('companyName')} />
              <input id="n-name" aria-label={t('companyName')} className="field w-full" maxLength={28} defaultValue={sh.settings.lang === 'en' ? 'Silicon Star' : 'Кремний-Звезда'} onChange={() => bump()} />
              <Label text={t('founder')} />
              <input id="n-founder" aria-label={t('founder')} className="field w-full" maxLength={28} defaultValue={sh.settings.lang === 'en' ? 'Lil Van' : 'Лил Ван'} />
            </div>
            <div className="flex flex-col items-center justify-center gap-2 bg-bg2 rounded-xl border border-line p-3">
              <Logo logo={L} size={104} letter={(document.getElementById('n-name') as HTMLInputElement | null)?.value?.[0] || 'C'} />
              <Logo logo={L} size={36} letter={(document.getElementById('n-name') as HTMLInputElement | null)?.value?.[0] || 'C'} />
            </div>
          </div>
          <Label text={t('logo')} />
          <div className="flex gap-1.5 flex-wrap">
            {LOGO_SHAPES.map((s) => (
              <button
                key={s}
                aria-label={t('logo') + ' ' + s}
                aria-pressed={L.shape === s}
                className={'p-1 rounded-lg border bg-bg2 cursor-pointer ' + (L.shape === s ? 'border-accent bg-accent-tint' : 'border-line hover:border-line2')}
                onClick={() => { L.shape = s; bump(); }}
              >
                <Logo logo={{ ...L, shape: s }} size={34} />
              </button>
            ))}
          </div>
          <div className="mt-2">
            <Slider label={t('hue')} min={0} max={359} value={L.h} suffix="°" onChange={(v) => { L.h = v; bump(); }} hue />
            <Slider label={t('sat')} min={0} max={100} value={L.s} suffix="%" onChange={(v) => { L.s = v; bump(); }} />
            <Slider label={t('light')} min={15} max={85} value={L.l} suffix="%" onChange={(v) => { L.l = v; bump(); }} />
          </div>
        </section>
        <section className="card mb-0 flex flex-col gap-2">
          <Label text={t('difficulty')} />
          {(['easy', 'normal', 'hard'] as const).map((d) => (
            <button
              key={d}
              data-testid={'new-diff-' + d}
              className={'text-left rounded-[10px] border px-3 py-2 cursor-pointer ' + (sh.difficulty === d ? 'border-accent bg-accent-tint' : 'border-line bg-bg2 hover:border-line2')}
              onClick={() => { sh.difficulty = d; bump(); }}
            >
              <b className="flex items-center gap-2">{t(d)} {sh.difficulty === d ? <Icon name="check" size={14} className="text-accent" /> : null}</b>
              <span className="text-muted text-[12px]">{t(d + 'Desc')}</span>
            </button>
          ))}
          <label className="flex gap-2 items-center mt-2 cursor-pointer" data-tip={t('histRivalsDesc')}>
            <input type="checkbox" className="accent-[#22c3a6]" id="n-hist" defaultChecked={sh.settings.histRivals !== false} /> {t('histRivals')}
            <Icon name="info" size={14} className="text-muted" />
          </label>
          <label className="flex items-center gap-2 mt-2 cursor-pointer" data-tip={t('dynamicHint')}>
            <input id="n-dynamic" type="checkbox" className="accent-[#22c3a6]" defaultChecked />
            {t('dynamicMarket')} <Icon name="info" size={14} className="text-muted" />
          </label>
          <button className="btn primary big mt-3 py-3 text-[15px]" data-testid="new-start" onClick={() => start(sh, bump)}>
            {t('startGame')} →
          </button>
        </section>
        <FounderPicker value={sh.trait} onChange={(id) => { sh.trait = id; bump(); }} />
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
  bootGame(sh, newGame({ dynamicMarket: (document.getElementById('n-dynamic') as HTMLInputElement).checked, name, founder, difficulty: sh.difficulty, logo: { ...sh.logo }, trait: sh.trait, histRivals: hist && !!HIST_COMPANIES }), bump);
}

function Label({ text }: { text: string }) {
  return <label className="caps block mt-2.5 mb-1 first:mt-0">{text}</label>;
}

function Slider({
  label,
  min,
  max,
  value,
  suffix,
  onChange,
  hue,
}: {
  hue?: boolean;
  label: string;
  min: number;
  max: number;
  value: number;
  suffix: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="grid grid-cols-[120px_1fr_56px] gap-3 items-center my-1">
      <span className="text-ink2 text-[12px]">{label}</span>
      <input
        type="range"
        aria-label={label}
        className="accent-[#22c3a6]"
        style={hue ? { background: 'linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)', height: 6, borderRadius: 4, appearance: 'none' } : undefined}
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
      />
      <span className="text-accent text-right text-xs num">
        {value}
        {suffix}
      </span>
    </div>
  );
}
