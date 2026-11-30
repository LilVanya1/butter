import { LOGO_SHAPES, SAVE_SLOTS, VERSION } from '../../data/meta';
import { t } from '../../i18n/t';
import { HIST_COMPANIES } from '../../data/history/companies';
import {
  clearAllSlots, deleteSlot, exportSlot, importToSlot, newGame, saveSlot, slotInfo,
} from '../../sim';
import { fmtDate } from '../../sim/calendar';
import { fmtMoney } from '../../sim/format';
import { Logo } from '../chrome/Logo';
import { ask, bootGame, latestSlot, persistSettings, pushToast, safeLoad, useShell, type Shell } from '../game/store';

export function MenuScreen() {
  const { sh, bump } = useShell();
  const latest = latestSlot();
  return (
    <div className="min-h-full flex items-center justify-center p-5">
      <div className="text-center max-w-[520px]">
        <Logo logo={{ shape: 'chip', h: 205, s: 80, l: 55 }} size={96} letter="C" />
        <h1 className="text-5xl font-semibold bg-linear-to-r from-accent via-blue to-violet bg-clip-text text-transparent mt-2">{t('title')}</h1>
        <p className="text-muted text-[15px] mb-6">{t('subtitle')}</p>
        <div className="flex flex-col gap-2.5 w-[260px] mx-auto mb-6">
          <button className="btn primary big" onClick={() => { sh.screen = 'new'; bump(); }}>{t('newGame')}</button>
          {latest ? <button className="btn big" onClick={() => { const S = safeLoad(latest, sh); if (S) bootGame(sh, S, bump); else bump(); }}>{t('continueGame')}</button> : null}
          <button className="btn big" onClick={() => { sh.modal = 'saves'; bump(); }}>{t('loadGame')}</button>
          <button className="btn big" onClick={() => { sh.modal = 'settings'; bump(); }}>{t('settings')}</button>
          <button className="btn big" onClick={() => { sh.modal = 'about'; bump(); }}>{t('about')}</button>
        </div>
        <p className="text-muted text-[11px]">v{VERSION} · {t('hotkeys')}</p>
        <Dialogs />
      </div>
    </div>
  );
}

export function NewGameScreen() {
  const { sh, bump } = useShell();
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
                <button key={s} className={'p-1 rounded-lg border bg-bg2 ' + (L.shape === s ? 'border-accent' : 'border-line')} onClick={() => { L.shape = s; bump(); }}>
                  <Logo logo={{ ...L, shape: s }} size={34} />
                </button>
              ))}
            </div>
            <Slider label={t('hue')} min={0} max={359} value={L.h} suffix="" onChange={(v) => { L.h = v; bump(); }} />
            <Slider label={t('sat')} min={0} max={100} value={L.s} suffix="%" onChange={(v) => { L.s = v; bump(); }} />
            <Slider label={t('light')} min={15} max={85} value={L.l} suffix="%" onChange={(v) => { L.l = v; bump(); }} />
          </div>
          <div className="flex items-center justify-center bg-bg2 rounded-xl border border-line">
            <Logo logo={L} size={150} letter={(document.getElementById('n-name') as HTMLInputElement | null)?.value?.[0] || 'C'} />
          </div>
        </div>
        <Label text={t('difficulty')} />
        <div className="grid md:grid-cols-3 gap-2.5">
          {(['easy', 'normal', 'hard'] as const).map((d) => (
            <button key={d} className={'text-left rounded-[10px] border p-3 ' + (sh.difficulty === d ? 'border-accent bg-accent/10' : 'border-line bg-bg2')} onClick={() => { sh.difficulty = d; bump(); }}>
              <b className="block mb-1">{t(d)}</b><span className="text-muted text-xs">{t(d + 'Desc')}</span>
            </button>
          ))}
        </div>
        <label className="flex gap-1.5 items-center my-2"><input type="checkbox" id="n-hist" defaultChecked={sh.settings.histRivals !== false} /> {t('histRivals')}</label>
        <p className="text-muted text-[11px]">{t('histRivalsDesc')}</p>
        <div className="flex justify-end gap-2 mt-3">
          <button className="btn big" onClick={() => { sh.screen = 'menu'; bump(); }}>{t('back')}</button>
          <button className="btn primary big" onClick={() => start(sh, bump)}>{t('startGame')}</button>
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

function Label({ text }: { text: string }) { return <label className="block text-muted mt-3 mb-1">{text}</label>; }

function Slider({ label, min, max, value, suffix, onChange }: { label: string; min: number; max: number; value: number; suffix: string; onChange: (v: number) => void }) {
  return (
    <div className="grid grid-cols-[190px_1fr_70px] gap-2 items-center my-1.5">
      <span className="text-muted">{label}</span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(+e.target.value)} />
      <span className="text-accent text-right text-xs">{value}{suffix}</span>
    </div>
  );
}

export function Dialogs() {
  const { sh, bump } = useShell();
  if (!sh.modal || sh.modal === 'over') return null;
  if (sh.modal === 'about') return <About sh={sh} bump={bump} />;
  if (sh.modal === 'settings') return <Settings sh={sh} bump={bump} />;
  if (sh.modal === 'confirm') return <Confirm sh={sh} bump={bump} />;
  return <Saves sh={sh} bump={bump} />;
}

function Box({ children, onClose }: { children: React.ReactNode; onClose?: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/70 z-40 flex items-center justify-center p-5" onMouseDown={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}>
      <div className="card w-full max-w-[720px] max-h-[90vh] overflow-y-auto mb-0">{children}</div>
    </div>
  );
}

function About({ sh, bump }: { sh: Shell; bump: () => void }) {
  return (
    <Box onClose={() => { sh.modal = null; bump(); }}>
      <h2 className="text-accent">{t('title')}</h2>
      <p>{t('aboutText')}</p>
      <h3 className="mt-3">{t('srcTitle')}</h3>
      <div className="text-xs" dangerouslySetInnerHTML={{ __html: t('srcText') }} />
      <p className="text-muted text-[11px]">{t('hotkeys')}</p>
      <div className="flex justify-end"><button className="btn primary" onClick={() => { sh.modal = null; bump(); }}>OK</button></div>
    </Box>
  );
}

function Settings({ sh, bump }: { sh: Shell; bump: () => void }) {
  const s = sh.settings;
  return (
    <Box onClose={() => { sh.modal = null; bump(); }}>
      <h2 className="text-accent">{t('settings')}</h2>
      <div className="flex gap-2 items-center my-2">
        <span className="text-muted">{t('language')}</span>
        <button className={'btn ' + (s.lang === 'ru' ? 'primary' : '')} onClick={() => { s.lang = 'ru'; persistSettings(sh); bump(); }}>Русский</button>
        <button className={'btn ' + (s.lang === 'en' ? 'primary' : '')} onClick={() => { s.lang = 'en'; persistSettings(sh); bump(); }}>English</button>
      </div>
      <label className="flex gap-2 my-2"><input type="checkbox" defaultChecked={s.autosave} id="set-autosave" onChange={(e) => { s.autosave = e.target.checked; persistSettings(sh); }} /> {t('autosave')}</label>
      <label className="flex gap-2 my-2"><input type="checkbox" defaultChecked={s.histRivals !== false} onChange={(e) => { s.histRivals = e.target.checked; persistSettings(sh); }} /> {t('histRivals')} <span className="text-muted text-[11px]">({t('histRivalsSet')})</span></label>
      <div className="flex gap-2 items-center"><span className="text-muted">{t('saveSlot')}</span>
        <select className="field" value={s.slot} onChange={(e) => { s.slot = +e.target.value; persistSettings(sh); bump(); }}>{[1, 2, 3, 4, 5].map((i) => <option key={i} value={i}>{t('slot', { n: i })}</option>)}</select>
      </div>
      <p className="text-muted text-[11px]">{t('hotkeys')}</p>
      <div className="flex justify-end"><button className="btn primary" onClick={() => { sh.modal = null; bump(); }}>{t('close')}</button></div>
    </Box>
  );
}

function Confirm({ sh, bump }: { sh: Shell; bump: () => void }) {
  return (
    <Box>
      <p>{sh.confirmText}</p>
      <div className="flex justify-end gap-2">
        <button className="btn" onClick={() => { sh.modal = null; sh.block = false; bump(); }}>{t('no')}</button>
        <button className="btn primary" onClick={() => sh.confirmYes?.()}>{t('yes')}</button>
      </div>
    </Box>
  );
}

function Saves({ sh, bump }: { sh: Shell; bump: () => void }) {
  const rows = [];
  for (let i = 1; i <= SAVE_SLOTS; i++) rows.push(<Slot key={i} n={i} sh={sh} bump={bump} />);
  return (
    <Box onClose={() => { sh.modal = null; bump(); }}>
      <h2 className="text-accent">{t('saveLoad')}</h2>
      {rows}
      <div className="flex gap-2 mt-3 items-center">
        <label className="btn">{t('import')}<input type="file" accept=".json,application/json" hidden onChange={(e) => onImport(e, sh, bump)} /></label>
        <button className="btn danger" onClick={() => ask(sh, t('confirmClear'), () => { clearAllSlots(); if (!sh.S) sh.screen = 'menu'; bump(); }, bump)}>{t('clearAll')}</button>
        <span className="flex-1" />
        <button className="btn primary" onClick={() => { sh.modal = null; bump(); }}>{t('close')}</button>
      </div>
    </Box>
  );
}

function Slot({ n, sh, bump }: { n: number; sh: Shell; bump: () => void }) {
  const s = slotInfo(n);
  const info = !s ? <span className="text-muted">{t('empty')}</span> : s.corrupt ? <span className="text-bad">?</span> : s.old
    ? <><b>{s.name}</b> · <span className="text-bad">{t('oldSave', { v: s.version })}</span></>
    : <><b>{s.name}</b> · {fmtDate(s.day || 0)} · {fmtMoney(s.cash || 0)} · {t(s.difficulty || 'normal')}{s.over ? ' · ' + t('gameOver') : ''}</>;
  return (
    <div className="flex justify-between gap-2 py-2 border-b border-line flex-wrap">
      <div><b>{t('slot', { n })}{sh.settings.slot === n ? ' ★' : ''}</b><div>{info}</div></div>
      <div className="flex gap-1 flex-wrap">
        {sh.S ? <button className="btn primary" onClick={() => { if (saveSlot(sh.S!, n)) pushToast(sh, t('saved', { n }), 'good'); bump(); }}>{t('saveHere')}</button> : null}
        {s && !s.corrupt && !s.old ? <button className="btn" onClick={() => { const S = safeLoad(n, sh); if (S) bootGame(sh, S, bump); else bump(); }}>{t('load')}</button> : null}
        {s && !s.corrupt && !s.old ? <button className="btn" onClick={() => download(n)}>{t('export')}</button> : null}
        {s ? <button className="btn danger" onClick={() => { deleteSlot(n); bump(); }}>🗑</button> : null}
      </div>
    </div>
  );
}

function download(n: number) {
  const j = exportSlot(n);
  if (!j) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([j], { type: 'application/json' }));
  a.download = 'chip-tycoon-slot' + n + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}

function onImport(e: React.ChangeEvent<HTMLInputElement>, sh: Shell, bump: () => void) {
  const file = e.target.files?.[0];
  if (!file) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      let slot = 0;
      for (let i = 1; i <= SAVE_SLOTS; i++) if (!slotInfo(i)) { slot = i; break; }
      if (!slot) slot = sh.settings.slot;
      importToSlot(slot, String(rd.result));
      pushToast(sh, t('importOk', { n: slot }), 'good');
      bump();
    } catch (err) {
      const er = err as { code?: string; version?: string };
      pushToast(sh, er.code === 'oldSave' ? t('oldSave', { v: er.version }) : t('importFail'), 'bad');
      bump();
    }
  };
  rd.readAsText(file);
}
