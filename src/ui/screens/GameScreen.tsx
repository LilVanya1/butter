import { useEffect } from 'react';
import { t } from '../../i18n/t';
import { capacity, fmtDate, fmtMoney, monthlyNet, saveSlot, valuation } from '../../sim';
import { Logo } from '../chrome/Logo';
import { Dialogs } from './Dialogs';
import { GameOverDialog } from './GameOverDialog';
import { SPEEDS, TABS, pushToast, useShell } from '../game/store';
import { OverviewTab } from '../tabs/OverviewTab';
import { ResearchTab } from '../tabs/ResearchTab';
import { DesignTab } from '../tabs/DesignTab';
import { ProgressTab } from '../tabs/ProgressTab';
import { ProductsTab } from '../tabs/ProductsTab';
import { MarketTab } from '../tabs/MarketTab';
import { MarketingTab } from '../tabs/MarketingTab';
import { FactoryTab } from '../tabs/FactoryTab';
import { FinanceTab } from '../tabs/FinanceTab';
import { NewsTab } from '../tabs/NewsTab';

export function GameScreen() {
  const { sh, bump } = useShell();
  const S = sh.S;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLInputElement | null;
      const typing = !!el && /INPUT|SELECT|TEXTAREA/.test(el.tagName) && el.type !== 'range' && el.type !== 'checkbox';
      if (e.key === 'Escape') {
        if (sh.modal && sh.modal !== 'over') {
          sh.modal = null;
          sh.block = false;
          bump();
        } else if (typing) el?.blur();
        return;
      }
      if (typing || !sh.S || sh.modal) return;
      if (e.code === 'Space') {
        e.preventDefault();
        sh.paused = !sh.paused;
        bump();
      } else if (/^[1-5]$/.test(e.key)) {
        sh.speedIdx = +e.key - 1;
        sh.paused = false;
        bump();
      } else if (e.key === 's' || e.key === 'S' || e.key === 'ы' || e.key === 'Ы') {
        e.preventDefault();
        if (sh.S && saveSlot(sh.S, sh.settings.slot)) {
          pushToast(sh, t('saved', { n: sh.settings.slot }), 'good');
          bump();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sh, bump]);
  if (!S) return null;
  const net = monthlyNet(S);
  const body =
    sh.tab === 'research' ? (
      <ResearchTab />
    ) : sh.tab === 'design' ? (
      <DesignTab />
    ) : sh.tab === 'progress' ? (
      <ProgressTab />
    ) : sh.tab === 'products' ? (
      <ProductsTab />
    ) : sh.tab === 'market' ? (
      <MarketTab />
    ) : sh.tab === 'marketing' ? (
      <MarketingTab />
    ) : sh.tab === 'factory' ? (
      <FactoryTab />
    ) : sh.tab === 'finance' ? (
      <FinanceTab />
    ) : sh.tab === 'news' ? (
      <NewsTab />
    ) : (
      <OverviewTab />
    );
  return (
    <div className="h-full flex flex-col">
      <header className="flex justify-between gap-2 items-center flex-wrap px-3 py-1.5 border-b border-line bg-bg/95">
        <div className="flex gap-4 flex-wrap items-center">
          <div className="flex items-center gap-1.5">
            <Logo logo={S.company.logo} size={26} letter={S.company.name[0]} />
            <b>{S.company.name}</b>
          </div>
          <Stat k={t('date')} v={fmtDate(S.day)} />
          <Stat k={t('cash')} v={fmtMoney(S.company.cash)} tone={S.company.cash < 0 ? 'neg' : ''} />
          <Stat k={t('monthlyNet')} v={fmtMoney(net)} tone={net < 0 ? 'neg' : 'pos'} />
          <Stat k={t('debt')} v={S.company.debt > 0 ? fmtMoney(S.company.debt) : '—'} />
          <Stat k={t('cpus')} v={String(S.products.filter((p) => p.status === 'sale').length)} />
          <Stat k={t('valuation')} v={fmtMoney(valuation(S))} />
          <Stat k={t('capacity')} v={capacity(S).toLocaleString() + ' ' + t('wafersMo')} />
        </div>
        <div className="flex gap-1 flex-wrap">
          <button
            className={'btn ' + (sh.paused ? 'primary' : '')}
            onClick={() => {
              sh.paused = !sh.paused;
              bump();
            }}
          >
            ⏸
          </button>
          {SPEEDS.map((s, i) => (
            <button
              key={s}
              className={'btn ' + (!sh.paused && sh.speedIdx === i ? 'primary' : '')}
              onClick={() => {
                sh.speedIdx = i;
                sh.paused = false;
                bump();
              }}
            >
              {s}x
            </button>
          ))}
          <button
            className="btn"
            onClick={() => {
              if (saveSlot(S, sh.settings.slot)) {
                pushToast(sh, t('saved', { n: sh.settings.slot }), 'good');
                bump();
              }
            }}
          >
            💾 {t('save')}
          </button>
          <button
            className="btn"
            onClick={() => {
              sh.modal = 'saves';
              bump();
            }}
          >
            📂
          </button>
          <button
            className="btn"
            onClick={() => {
              sh.modal = 'settings';
              bump();
            }}
          >
            ⚙
          </button>
          <button
            className="btn danger"
            onClick={() => {
              sh.confirmText = t('confirmMenu');
              sh.confirmYes = () => {
                sh.S = null;
                sh.screen = 'menu';
                sh.modal = null;
                sh.block = false;
                bump();
              };
              sh.modal = 'confirm';
              sh.block = true;
              bump();
            }}
          >
            {t('menu')}
          </button>
        </div>
      </header>
      <nav className="flex gap-0.5 px-3 border-b border-line overflow-x-auto bg-[#0d121b]/95">
        {TABS.map((k) => (
          <button
            key={k}
            className={'tab ' + (sh.tab === k ? 'active' : '')}
            onClick={() => {
              sh.tab = k;
              bump();
            }}
          >
            {t('tab_' + k)}
            {k === 'progress' && S.projects.length ? (
              <em className="not-italic bg-violet text-black rounded-lg px-1 text-[10px] ml-1">{S.projects.length}</em>
            ) : null}
            {k === 'research' && S.researching.length ? (
              <em className="not-italic bg-violet text-black rounded-lg px-1 text-[10px] ml-1">{S.researching.length}</em>
            ) : null}
          </button>
        ))}
      </nav>
      <main className="flex-1 overflow-y-auto p-3 pb-6">{body}</main>
      <aside className={'relative border-t border-line bg-[#090d14]/95 overflow-y-auto ' + (sh.logOpen ? 'h-28' : 'h-6 overflow-hidden')}>
        <button
          className="btn sticky top-0 float-right m-1 text-[11px] py-0"
          onClick={() => {
            sh.logOpen = !sh.logOpen;
            bump();
          }}
        >
          {sh.logOpen ? '▾' : '▴'}
        </button>
        <ul className="font-mono text-[11px] px-3 py-1 list-none m-0">
          {sh.log.map((n, i) => (
            <li key={i} className={tone(n.t)}>
              [{fmtDate(n.day)}] {n.text}
            </li>
          ))}
        </ul>
      </aside>
      <div className="fixed top-24 right-3 z-50 flex flex-col gap-1.5">
        {sh.toasts.map((x) => (
          <div key={x.id} className={'max-w-[340px] rounded-lg border px-3 py-2 shadow-lg ' + toastCls(x.cls)}>
            {x.text}
          </div>
        ))}
      </div>
      <Dialogs />
      {sh.modal === 'over' ? <GameOverDialog /> : null}
    </div>
  );
}

function Stat({ k, v, tone }: { k: string; v: string; tone?: string }) {
  const c = tone === 'neg' ? 'text-bad' : tone === 'pos' ? 'text-good' : 'text-blue';
  return (
    <div>
      <span className="block text-[9px] uppercase tracking-wide text-muted">{k}</span>
      <b className={c}>{v}</b>
    </div>
  );
}

function tone(t: string) {
  return t === 'good'
    ? 'text-[#a6f3c8]'
    : t === 'bad'
      ? 'text-[#ffb0b0]'
      : t === 'warn'
        ? 'text-[#ffd98a]'
        : t === 'rival'
          ? 'text-[#b9c7ff]'
          : t === 'world'
            ? 'text-[#9fe6ff]'
            : t === 'chronicle'
              ? 'text-[#f3d9a4]'
              : t === 'report'
                ? 'text-[#e7c6ff]'
                : t === 'flavour'
                  ? 'text-[#8d9ab0] italic'
                  : t === 'tip'
                    ? 'text-[#7ff0d8]'
                    : '';
}

function toastCls(c: string) {
  return c === 'good'
    ? 'bg-[#133a2a] border-good'
    : c === 'bad'
      ? 'bg-[#3f171b] border-bad'
      : c === 'warn'
        ? 'bg-[#3a2f13] border-warn'
        : c === 'muted'
          ? 'bg-[#1a2130] border-line text-muted'
          : 'bg-[#17324a] border-blue';
}
