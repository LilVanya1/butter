import { GameProvider, useShell } from './ui/game/store';
import { GameScreen } from './ui/screens/GameScreen';
import { MenuScreen, NewGameScreen } from './ui/screens/MenuScreen';

export function App() {
  return (
    <GameProvider>
      <Shell />
    </GameProvider>
  );
}

function Shell() {
  const { sh } = useShell();
  if (sh.screen === 'new') return <NewGameScreen />;
  if (sh.screen === 'game') return <GameScreen />;
  return <MenuScreen />;
}
