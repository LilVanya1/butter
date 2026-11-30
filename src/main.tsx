import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { setLang } from './i18n/lang';
import { loadSettings } from './sim';
import './index.css';

const settings = loadSettings();
setLang(settings.lang);
document.documentElement.lang = settings.lang;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
