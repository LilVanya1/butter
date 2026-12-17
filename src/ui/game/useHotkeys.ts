import { useEffect } from 'react';
import { t } from '../../i18n/t';
import { saveSlot } from '../../sim';
import { NAV_ORDER } from './TabNav';
import { pushToast, type Shell } from './store';

/** Space — pause, 1–5 — speed, S — save, [ / ] — previous / next section, L — event log, Esc — close a dialog. */
export function useHotkeys(sh: Shell, bump: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if(document.querySelector('dialog[open]')) return;
      if(sh.S && !sh.modal && !sh.seriesModal && (e.ctrlKey||e.metaKey) && e.code==='KeyK'){
        e.preventDefault();
        sh.tab='catalog';
        bump();
        requestAnimationFrame(()=>document.getElementById('catalog-search')?.focus());
        return;
      }
      const el = document.activeElement as HTMLInputElement | null;
      const typing = !!el && /INPUT|SELECT|TEXTAREA/.test(el.tagName) && el.type !== 'range' && el.type !== 'checkbox';
      if(sh.showHelp){if(e.key==='Escape'){sh.showHelp=false;bump();}return;}
      if (e.key === 'Escape') {
        if (sh.seriesModal) { sh.seriesModal = null; bump(); return; }
        if (sh.modal && sh.modal !== 'over') { sh.modal = null; sh.block = false; bump(); } else if (typing) el?.blur();
        return;
      }
      if (typing || !sh.S || sh.modal || sh.seriesModal) return;
      if(e.key==='?'){sh.showHelp=true;bump();return;}
      if(e.code==='KeyP' && sh.S.products.length){
        sh.openProduct=sh.S.products[sh.S.products.length-1].id;
        sh.prodFilter='all';sh.prodSeriesFilter='all';sh.prodSearch='';
        sh.tab='products';bump();return;
      }
      if(e.code==='Space' && el?.tagName==='BUTTON') return;
      if (e.code === 'Space') { e.preventDefault(); sh.paused = !sh.paused; bump(); }
      else if (/^[1-5]$/.test(e.key)) { sh.speedIdx = +e.key - 1; sh.paused = false; bump(); }
      else if (e.key === '[' || e.key === ']' || e.key === 'х' || e.key === 'ъ') {
        const i = NAV_ORDER.indexOf(sh.tab);
        const d = e.key === '[' || e.key === 'х' ? -1 : 1;
        sh.tab = NAV_ORDER[(i + d + NAV_ORDER.length) % NAV_ORDER.length];
        bump();
      } else if (e.key === 'l' || e.key === 'L' || e.key === 'д' || e.key === 'Д') { sh.logOpen = !sh.logOpen; bump(); }
      else if (e.key === 's' || e.key === 'S' || e.key === 'ы' || e.key === 'Ы') {
        e.preventDefault();
        if (sh.S && saveSlot(sh.S, sh.settings.slot)) { pushToast(sh, t('saved', { n: sh.settings.slot }), 'good'); bump(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sh, bump]);
}
