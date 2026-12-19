import { useState } from 'react';
import { monogram } from '../chrome/marks';
import { t } from '../../i18n/t';
import { HIST_COMPANIES } from '../../data/history/companies';
import { newGame } from '../../sim';
import { Icon } from '../chrome/Icons';
import { FounderPicker } from './FounderPicker';
import { initialLogo, LogoEditor } from '../chrome/LogoEditor';
import { bootGame, persistSettings, useShell, type Shell } from '../game/store';

export function NewGameScreen() {
  const { sh, bump } = useShell('ui');
  const [name,setName]=useState(sh.settings.lang==='en'?'Silicon Star':'Кремний-Звезда');
  const [mark,setMark]=useState(()=>initialLogo(name));
  const [busy,setBusy]=useState(false);
  return (
    <div className="min-h-full p-6 max-w-[1180px] mx-auto flex flex-col justify-center">
      <div className="flex items-center gap-3 mb-4">
        <button className="btn" data-testid="new-back" onClick={() => { sh.screen = 'menu'; bump(); }}>← {t('back')}</button>
        <h1 className="text-[20px] font-bold m-0">{t('createCompany')}</h1>
        <span className="chip border-accent/60 text-accent num">1971</span>
      </div>
      <div className="grid lg:grid-cols-[1.25fr_1fr] gap-4 items-start">
        <section className="card mb-0">
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label text={t('companyName')} />
              <input id="n-name" aria-label={t('companyName')} className="field w-full" maxLength={28} value={name}
                onChange={e=>{
                  const next=e.target.value;
                  setName(next);
                  setMark({...mark,initials:monogram(next),word:mark.word?next.trim()||'Silicon Star':undefined});
                }}/>
            </div>
            <div><Label text={t('founder')} />
              <input id="n-founder" aria-label={t('founder')} className="field w-full" maxLength={28} defaultValue={sh.settings.lang === 'en' ? 'Lil Van' : 'Лил Ван'} />
            </div>
          </div>
          <LogoEditor value={mark} name={name.trim()||'Silicon Star'} onChange={setMark} onBusy={setBusy}/>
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
        </section>
        <FounderPicker value={sh.trait} onChange={(id) => { sh.trait = id; bump(); }} />
        <button className="btn primary big lg:col-span-2 py-3 text-[15px]" data-testid="new-start" disabled={busy} onClick={() => {sh.logo=mark;start(sh,bump)}}>
          {t('startGame')} →
        </button>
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
