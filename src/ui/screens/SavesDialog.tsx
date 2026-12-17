import { fmtDate,fmtTimestamp } from '../display';
import { nameSlot } from '../../sim/save/storage';
import { AUTO_SLOTS, SAVE_SLOTS } from '../../data/meta';
import { t } from '../../i18n/t';
import { clearAllSlots, deleteSlot, exportSlot, importToSlot, saveSlot, slotInfo } from '../../sim';

import { fmtMoney } from '../../sim/format';
import { ask, bootGame, pushToast, safeLoad, slotLabel, type Shell } from '../game/store';
import { Box } from '../chrome/Modal';
import { Icon } from '../chrome/Icons';

export function Saves({ sh, bump }: { sh: Shell; bump: () => void }) {
  const rows = [];
  for (let i = 1; i <= SAVE_SLOTS; i++) rows.push(<Slot key={i} n={i} sh={sh} bump={bump} />);
  return (
    <Box
      onClose={() => {
        sh.modal = null;
        bump();
      }}
    >
      <h2 className="text-accent" data-testid="saves-dialog">{t('saveLoad')}</h2>
      {rows}
      <div className="caps mt-3" data-testid="auto-slots">{t('autoSlotsHint')}</div>
      {AUTO_SLOTS.map((a) => <Slot key={a} n={a} sh={sh} bump={bump} auto />)}
      <div className="flex gap-2 mt-3 items-center">
        <label className="btn">
          {t('import')}
          <input type="file" accept=".json,application/json" hidden data-testid="saves-import" onChange={(e) => onImport(e, sh, bump)} />
        </label>
        <button
          className="btn danger"
          data-testid="saves-clear"
          onClick={() =>
            ask(
              sh,
              t('confirmClear'),
              () => {
                clearAllSlots();
                if (!sh.S) sh.screen = 'menu';
                bump();
              },
              bump,
            )
          }
        >
          {t('clearAll')}
        </button>
        <span className="flex-1" />
        <button
          className="btn primary"
          data-testid="saves-close"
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

function Slot({ n, sh, bump, auto }: { n: number; sh: Shell; bump: () => void; auto?: boolean }) {
  const s = slotInfo(n);
  const info = !s ? (
    <span className="text-muted">{t('empty')}</span>
  ) : s.future ? <span className="text-warn">{t('futureSave')} {s.version}</span> : s.corrupt ? (
    <span className="text-bad">?</span>
  ) : s.old ? (
    <>
      <b>{s.name}</b> · <span className="text-bad">{t('oldSave', { v: s.version })}</span>
    </>
  ) : (
    <>
      <b>{s.name}</b> · {fmtDate(s.day || 0)} · {fmtMoney(s.cash || 0)} · {t(s.difficulty || 'normal')}
      <div className="text-xs text-muted">{s.version} · {s.models} {t('tab_products')} · {s.families} {t('pv_groups')} · {s.saved && fmtTimestamp(s.saved)}</div>
      {s.over ? ' · ' + t('gameOver') : ''}
    </>
  );
  return (
    <div className="flex justify-between gap-2 py-2 border-b border-line flex-wrap">
      <div>
        <b>
          {slotLabel(n)}
          {!auto && sh.settings.slot === n ? ' ★' : ''}
        </b>
        {s && !auto && <input className="field ml-2" aria-label={t('slotTitle')+' '+n} placeholder={t('slotTitle')} defaultValue={s.title} maxLength={40} onBlur={e=>nameSlot(n,e.target.value)}/>}
        <div>{info}</div>
      </div>
      <div className="flex gap-1 flex-wrap">
        {sh.S && !auto ? (
          <button
            className="btn primary"
            data-testid={'save-here-' + n}
            onClick={() => {
              if (saveSlot(sh.S!, n)) pushToast(sh, t('saved', { n }), 'good');
              bump();
            }}
          >
            {t('saveHere')}
          </button>
        ) : null}
        {s && !s.corrupt && !s.old && !s.future ? (
          <button
            className="btn"
            data-testid={'load-slot-' + n}
            onClick={() => {
              const S = safeLoad(n, sh);
              if (S) bootGame(sh, S, bump);
              else bump();
            }}
          >
            {t('load')}
          </button>
        ) : null}
        {s && !s.corrupt && !s.old && !s.future ? (
          <button className="btn" data-testid={'export-slot-' + n} onClick={() => download(n)}>
            {t('export')}
          </button>
        ) : null}
        {s ? (
          <button
            className="btn danger"
            aria-label={t('dropSlot',{n})}
            data-testid={'delete-slot-' + n}
            onClick={() => {
              ask(sh,t('dropSlot',{n}),()=>{deleteSlot(n);sh.modal='saves';bump();},bump);
            }}
          >
            <Icon name="trash" size={14} />
          </button>
        ) : null}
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
      for (let i = 1; i <= SAVE_SLOTS; i++)
        if (!slotInfo(i)) {
          slot = i;
          break;
        }
      if (!slot) slot = sh.settings.slot;
      importToSlot(slot, String(rd.result));
      pushToast(sh, t('importOk', { n: slot }), 'good');
      bump();
    } catch (err) {
      const er = err as { code?: string; version?: string };
      pushToast(sh, er.code==='futureSave' ? t('futureSave') : er.code === 'oldSave' ? t('oldSave', { v: er.version }) : t('importFail'), 'bad');
      bump();
    }
  };
  rd.readAsText(file);
}
