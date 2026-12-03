import { TipLayer } from './ui/chrome/TipLayer';
import { GameProvider, useShell } from './ui/game/store';
import { GameScreen } from './ui/screens/GameScreen';
import { MenuScreen } from './ui/screens/MenuScreen';
import { NewGameScreen } from './ui/screens/NewGameScreen';

export function App() {
  return (
    <GameProvider>
      <Shell />
      <TipLayer />
    </GameProvider>
  );
}

function Shell() {
  const { sh } = useShell();
  if (sh.screen === 'new') return <NewGameScreen />;
  if (sh.screen === 'game') return <GameScreen />;
  return <MenuScreen />;
}
