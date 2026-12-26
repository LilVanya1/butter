import { useEffect, useState } from 'react';
import { t } from '../../i18n/t';
import {
  TEMPLATE_PRESETS, companyMark, defaultPresetForYear, gameYear, previewTemplate, seriesById, validateTemplate,
} from '../../sim';
import { dispatch } from '../game/engine';
import { fail, useShell } from '../game/store';
import { Box } from '../chrome/Modal';
import { Tip } from '../chrome/Kit';
import { syncDraftName } from './draft';

export function SeriesModal() {
  const { sh, bump } = useShell('ui');
  const S = sh.S;
  const req = sh.seriesModal;
  const editing = req?.mode === 'edit' ? seriesById(S!, req.seriesId) : undefined;
  const year = S ? gameYear(S) : 1971;

  const [name, setName] = useState('');
  const [lineId, setLineId] = useState<string>('');
  const [tpl, setTpl] = useState(TEMPLATE_PRESETS[0].template);
  const [customTpl, setCustomTpl] = useState(false);
  const [startN, setStartN] = useState('1');
  const [step, setStep] = useState('1');
  const [newLineName, setNewLineName] = useState('');
  const [retitle, setRetitle] = useState(false);

  // A fresh request opens a draft. Worker snapshots replace S while the player is typing.
  useEffect(() => {
    if (!S || !req) return;
    if (editing) {
      setName(editing.name);
      setLineId(editing.lineId !== undefined ? String(editing.lineId) : '');
      const preset = TEMPLATE_PRESETS.some((p) => p.template === editing.template);
      setTpl(editing.template);
      setCustomTpl(!preset);
      setStartN(String(editing.nextN));
      setStep(String(editing.step || 1));
      setRetitle(false);
    } else {
      const def = defaultPresetForYear(year).template;
      const basePrefix = companyMark(S).split(/\s+/)[0] || 'Nova';
      setName(`${basePrefix} ${year < 1980 ? 80 : year < 1995 ? 86 : 100}`);
      setLineId('');
      setTpl(def);
      setCustomTpl(false);
      setStartN('1');
      setStep('1');
      setRetitle(false);
    }
    setNewLineName('');
  }, [req]);

  if (!S || !req) return null;
  const close = () => { sh.seriesModal = null; bump(); };
  const lid = lineId === '' ? undefined : +lineId;
  const vCheck = validateTemplate(tpl);
  const preview = previewTemplate(S, {
    seriesName: name.trim(),
    template: tpl,
    nextN: Math.max(0, +startN || 0),
    step: Math.max(1, +step || 1),
    lineId: lid,
    year,
  });

  const addLineup = () => {
    const clean = newLineName.trim();
    if (!clean) return;
    const r = dispatch(S, { t: 'lineup.create', name: clean }) as { ok: boolean; reason?: string; lineup?: { id: number } };
    if (r.ok && r.lineup) {
      setLineId(String(r.lineup.id));
      setNewLineName('');
      bump();
    } else fail(sh, r, bump);
  };

  const submit = () => {
    if (editing) {
      if (name.trim() !== editing.name) {
        const r1 = dispatch(S, { t: 'series.rename', id: editing.id, name: name.trim(), retitleModels: retitle });
        if (!r1.ok) { fail(sh, r1, bump); return; }
      }
      const r2 = dispatch(S, {
        t: 'series.template',
        id: editing.id,
        template: tpl.trim(),
        nextN: Math.max(0, Math.round(+startN || 0)),
        step: Math.max(1, Math.round(+step || 1)),
        lineId: lid ?? null,
      });
      if (!r2.ok) { fail(sh, r2, bump); return; }
      close();
      return;
    }
    const r = dispatch(S, {
      t: 'series.create',
      name: name.trim(),
      lineId: lid,
      template: tpl.trim(),
      startN: Math.max(0, Math.round(+startN || 1)),
      step: Math.max(1, Math.round(+step || 1)),
    }) as { ok: boolean; reason?: string; series?: { id: number; name: string } };
    if (!r.ok || !r.series) { fail(sh, r, bump); return; }
    if (sh.tab === 'design' && sh.draft) {
      sh.draft.seriesId = r.series.id;
      sh.draft.brand = r.series.name;
      sh.draftAutoName = true;
      syncDraftName(sh, S, sh.draft, true);
    }
    close();
  };

  return (
    <Box onClose={close}>
      <div data-testid="series-modal">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="m-0 text-[16px] font-bold">{editing ? t('ser_editTitle') : t('ser_newTitle')}</h2>
          <button type="button" className="btn sm ghost" aria-label={t('close')} onClick={close}>✕</button>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 text-[12px]">
          <label className="flex flex-col gap-1">
            <span className="caps">{t('ser_nameLbl')}</span>
            <input
              className="field"
              data-testid="series-name-input"
              maxLength={24}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="caps">{t('ser_lineup')}</span>
            <select className="field" data-testid="series-lineup-select" value={lineId} onChange={(e) => setLineId(e.target.value)}>
              <option value="">{t('ser_lineupNone')}</option>
              {(S.lineups || []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </label>
        </div>

        <div className="flex gap-1.5 items-center mt-2 text-[12px]">
          <input
            className="field flex-1"
            data-testid="series-new-lineup-input"
            maxLength={24}
            placeholder={t('ser_lineupPh')}
            value={newLineName}
            onChange={(e) => setNewLineName(e.target.value)}
          />
          <button type="button" className="btn sm" data-testid="series-add-lineup" onClick={addLineup}>{t('ser_lineupAdd')}</button>
        </div>

        <div className="mt-3 pt-2.5 border-t border-line/70 text-[12px]">
          <div className="caps flex items-center gap-1.5 mb-1.5">
            {t('ser_template')} <Tip text={t('ser_tokensTip')} />
          </div>
          <div className="flex flex-col gap-1">
            {TEMPLATE_PRESETS.map((p) => (
              <label key={p.id} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="series-tpl"
                  checked={!customTpl && tpl === p.template}
                  onChange={() => { setCustomTpl(false); setTpl(p.template); }}
                />
                <span>{t('ser_tpl_' + p.id)}</span>
              </label>
            ))}
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="series-tpl"
                data-testid="series-tpl-custom-radio"
                checked={customTpl}
                onChange={() => setCustomTpl(true)}
              />
              <span>{t('ser_tpl_custom')}</span>
              <input
                className="field flex-1 font-mono text-[12px]"
                data-testid="series-tpl-custom-input"
                value={tpl}
                onFocus={() => setCustomTpl(true)}
                onChange={(e) => { setCustomTpl(true); setTpl(e.target.value); }}
              />
            </label>
          </div>
          {!vCheck.ok ? <p className="text-bad text-[11px] mt-1 mb-0">{t('e_badTemplate')}</p> : null}
        </div>

        <div className="grid grid-cols-2 gap-3 mt-3 pt-2.5 border-t border-line/70 text-[12px]">
          <label className="flex items-center gap-2">
            <span className="text-muted">{t('ser_startN')}</span>
            <input type="number" className="field w-20 num" min={0} max={9999} value={startN} onChange={(e) => setStartN(e.target.value)} />
          </label>
          <label className="flex items-center gap-2">
            <span className="text-muted">{t('ser_step')}</span>
            <input type="number" className="field w-20 num" min={1} max={100} value={step} onChange={(e) => setStep(e.target.value)} />
          </label>
        </div>

        <div className="mt-3 rounded-lg border border-line bg-bg2 px-3 py-2 text-[12px]">
          <span className="caps block">{t('ser_preview')}</span>
          <b className="num text-accent block mt-0.5" data-testid="series-preview">{preview.samples.join(' · ')}</b>
          {preview.tooLong ? <p className="text-warn text-[11px] m-0 mt-1">{t('ser_tooLongWarn')}</p> : null}
        </div>

        {editing ? (
          <label className="flex items-center gap-2 mt-2.5 text-[12px] cursor-pointer">
            <input type="checkbox" checked={retitle} onChange={(e) => setRetitle(e.target.checked)} />
            <span>{t('ser_retitleOpt')}</span>
          </label>
        ) : null}

        <div className="flex justify-end gap-2 mt-4">
          <button type="button" className="btn" onClick={close}>{t('cancel')}</button>
          <button
            type="button"
            className="btn primary"
            data-testid="series-save-btn"
            disabled={!name.trim() || !vCheck.ok}
            onClick={submit}
          >
            {editing ? t('ser_save') : t('ser_create')}
          </button>
        </div>
      </div>
    </Box>
  );
}
