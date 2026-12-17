// Game screen shell. 0.0.3b: split into TopBar / TabNav / NewsLog / Toasts; the shell itself listens to UI actions
// only, and each part subscribes to simulation snapshots on its own (see store.tsx).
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
  research: ResearchTab, design: DesignTab, progress: ProgressTab, products: ProductsTab, contracts: ContractsTab, market: MarketTab,
  marketing: MarketingTab, factory: FactoryTab, finance: FinanceTab, news: NewsTab, overview: OverviewTab,
};

export function GameScreen() {
  const { sh, bump } = useShell('ui');
  useHotkeys(sh, bump);
  if (!sh.S) return null;
  const Body = BODY[sh.tab] || OverviewTab;
  return (
    <div className="h-full flex flex-col">
      <TopBar />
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
      <SeriesModal />
      <RegulatorDialog />
      <CashAlertDialog />
      {sh.modal === 'over' ? <GameOverDialog /> : null}
    </div>
  );
}
