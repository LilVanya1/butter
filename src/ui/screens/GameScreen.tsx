// Game screen shell. 0.0.3b: split into TopBar / TabNav / NewsLog / Toasts; the shell itself listens to UI actions
// only, and each part subscribes to simulation snapshots on its own (see store.tsx).
import { useEffect,useReducer } from 'react';
import { GameCues } from '../cues';
import { undoDeadline,undoLast } from '../game/engine';
import { newsText } from '../../i18n/news';
import { t } from '../../i18n/t';
import { Box } from '../chrome/Modal';
import { Dialogs } from './Dialogs';
import { GameOverDialog } from './GameOverDialog';
import { RegulatorDialog } from './RegulatorDialog';
import { CashAlertDialog } from './CashAlertDialog';
import { SeriesModal } from '../design/SeriesModal';
import { useShell } from '../game/store';
import { NewsLog, Toasts } from '../game/NewsLog';
import { TabNav } from '../game/TabNav';
import { TopBar } from '../game/TopBar';
import { useHotkeys } from '../game/useHotkeys';
import { Catalog } from '../tabs/Catalog';
import { OverviewTab } from '../tabs/OverviewTab';
import { ResearchTab } from '../tabs/ResearchTab';
import { DesignTab } from '../tabs/DesignTab';
import { ProgressTab } from '../tabs/ProgressTab';
import { ProductsTab } from '../tabs/ProductsTab';
import { ContractsTab } from '../tabs/ContractsTab';
import { MarketTab } from '../tabs/MarketTab';
import { MarketingTab } from '../tabs/MarketingTab';
import { FactoryTab } from '../tabs/FactoryTab';
import { FinanceTab } from '../tabs/FinanceTab';
import { NewsTab } from '../tabs/NewsTab';

const BODY: Record<string, () => React.JSX.Element | null> = {
  catalog:Catalog, research: ResearchTab, design: DesignTab, progress: ProgressTab, products: ProductsTab, contracts: ContractsTab, market: MarketTab,
  marketing: MarketingTab, factory: FactoryTab, finance: FinanceTab, news: NewsTab, overview: OverviewTab,
};

function UndoToast(){
  const {sh,bump}=useShell();
  const [,refresh]=useReducer(x=>x+1,0);
  const until=sh.S && undoDeadline(sh.S);
  useEffect(()=>{
    if(!until) return;
    const timer=setTimeout(refresh,Math.max(1,until-performance.now()+5));
    return ()=>clearTimeout(timer);
  },[until]);
  if(!until) return null;
  return <button data-testid="undo-action" className="btn primary fixed bottom-14 right-5 z-30 shadow-lg" onClick={()=>{
    const before=undoLast(sh.S!);
    if(before){
      sh.S=before;
      sh.log=before.news.slice(0,40).map(n=>({day:n.day,text:newsText(before,n),t:n.t,n}));
      bump();
    }
  }}>↶ {t('undoLast')}</button>;
}

export function GameScreen() {
  const { sh, bump } = useShell('ui');
  useHotkeys(sh, bump);
  if (!sh.S) return null;
  const Body = BODY[sh.tab] || OverviewTab;
  return (
    <div className="h-full flex flex-col">
      <GameCues />
      <TopBar />
      <UndoToast />
      <div className="flex-1 flex min-h-0">
        <TabNav />
        <div className="flex-1 flex flex-col min-w-0">
          <main className="flex-1 overflow-y-auto overflow-x-hidden px-4 pt-3 pb-4" data-testid="main">
            <Body />
          </main>
          <NewsLog />
        </div>
      </div>
      <Toasts />
      <Dialogs />
      {sh.showHelp && <Box onClose={()=>{sh.showHelp=false;bump();}}><h2>{t('keyGuide')}</h2><p>{t('hotkeys')}</p>
        <p>Ctrl+K · {t('tab_catalog')}　 P · {t('tab_products')}　 ? · {t('keyGuide')}</p>
        <button className="btn" onClick={()=>{sh.showHelp=false;bump();}}>{t('pv_close')}</button></Box>}
      <SeriesModal />
      <RegulatorDialog />
      <CashAlertDialog />
      {sh.modal === 'over' ? <GameOverDialog /> : null}
    </div>
  );
}
