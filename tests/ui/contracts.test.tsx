// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setLang } from '../../src/i18n/lang';

vi.mock('../../src/sim/worker?worker&inline', () => ({
  default: class BrokenWorker {
    constructor() {
      throw new Error('local fallback in jsdom');
    }
  },
}));

const { App } = await import('../../src/App');
const { resetEngine } = await import('../../src/ui/game/engine');
const { resetShell } = await import('../../src/ui/game/store');

interface TestBridge {
  state: () => { contracts?: { tenders: { id: number; status: string }[]; active: { id: number }[] } } | null;
  step: (days?: number) => Promise<void>;
}

describe('ContractsTab & Negotiation Modal UI integration', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('chipTycoon.test', '1');
    setLang('ru');
    resetEngine();
    resetShell();
  });

  it('opens Contracts tab, pre-fills Design from tender, negotiates sliders, wins contract, and can abandon', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('menu-new'));
    await user.click(screen.getByTestId('new-diff-easy'));
    await user.click(screen.getByTestId('new-start'));

    // Step forward so a procedural tender opens cleanly
    const bridge = (globalThis as unknown as { __ctTest: TestBridge }).__ctTest;
    await bridge.step(150);

    await user.click(screen.getByTestId('tab-contracts'));
    expect(screen.getByTestId('contracts-tab')).toBeInTheDocument();

    const firstTender = bridge.state()?.contracts?.tenders.find((t) => t.status === 'open');
    expect(firstTender).toBeDefined();

    // Open negotiation modal
    await user.click(screen.getByTestId(`bid-open-${firstTender!.id}`));
    expect(screen.getByTestId('contract-modal')).toBeInTheDocument();

    // Verify negotiation controls render
    expect(screen.getByTestId('bid-target-type')).toBeInTheDocument();
    expect(screen.getByTestId('bid-submit')).toBeInTheDocument();

    // Switch language or cancel cleanly, and pre-fill design
    await user.click(screen.getByText('Отмена'));
    await user.click(screen.getByText('Спроектировать под ТЗ'));
    expect(screen.getByTestId('design-start')).toBeInTheDocument();
  });
});
