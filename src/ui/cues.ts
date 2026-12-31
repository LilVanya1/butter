import { useEffect, useRef } from 'react';
import { t } from '../i18n/t';
import { pushToast, useShell } from './game/store';

let audio: AudioContext | undefined;
const melodies = {launch:[392,523,659], fun_ach:[523,659,784,1047], warning:[330,220]};

export function playCue(key: keyof typeof melodies) {
  if (typeof AudioContext === 'undefined') return;
  try {
    const ctx = audio ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume().catch(()=>{});
    melodies[key].forEach((frequency,i)=>{
      const start = ctx.currentTime+i*0.095;
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      tone.frequency.value=frequency;
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(0.045,start+0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001,start+0.23);
      tone.connect(gain).connect(ctx.destination);
      tone.start(start);
      tone.stop(start+0.24);
    });
  } catch { /* Audio is optional on restricted devices. */ }
}

export function GameCues() {
  const {sh,bump} = useShell();
  const S=sh.S!;
  const previous = useRef(S.day);
  const alert = sh.cashAlert?.level;
  useEffect(()=>{
    if (alert && sh.settings.sound) playCue('warning');
  },[alert,sh.settings.sound]);
  useEffect(()=>{
    const failed=()=>{pushToast(sh,t('autosaveError'),'bad');bump();};
    const unavailable=()=>{pushToast(sh,t('storageFail'),'bad');bump();};
    window.addEventListener('chiptycoon-autosave-failed',failed);
    window.addEventListener('chiptycoon-storage-failed',unavailable);
    return ()=>{
      window.removeEventListener('chiptycoon-autosave-failed',failed);
      window.removeEventListener('chiptycoon-storage-failed',unavailable);
    };
  },[sh,bump]);
  useEffect(()=>{
    const start=previous.current;
    previous.current=S.day;
    if (!sh.settings.sound || S.day<=start) return;
    if (alert) return;
    for (const n of S.news) {
      if (n.day<=start) break;
      if (n.k==='launch'||n.k==='fun_ach') return playCue(n.k);
    }
  },[S,S.day,alert,sh.settings.sound]);
  return null;
}
