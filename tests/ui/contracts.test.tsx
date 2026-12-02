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
  state: () => {
    company: { cash: number };
    contracts?: { tenders: { id: number; status: string }[]; active: { id: number; unitsDelivered: number }[]; history: { id: number; status: string }[] };
    projects: { id: number }[];
  } | null;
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

  it('opens Contracts tab, pre-fills Design from tender, submits winning bid, advances contract, and can abandon', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('menu-new'));
    await user.click(screen.getByTestId('new-diff-easy'));
    await user.click(screen.getByTestId('new-start'));

    const bridge = (globalThis as unknown as { __ctTest: TestBridge }).__ctTest;
    await bridge.step(150);

    await user.click(screen.getByTestId('tab-contracts'));
    expect(screen.getByTestId('contracts-tab')).toBeInTheDocument();

    const firstTender = bridge.state()?.contracts?.tenders.find((t) => t.status === 'open');
    expect(firstTender).toBeDefined();

    // Pre-fill Design from tender so the draft matches tender specs cleanly
    await user.click(screen.getByTestId(`design-for-${firstTender!.id}`));
    expect(screen.getByTestId('design-start')).toBeInTheDocument();

    // Return to Contracts, open negotiation modal, submit bid against the matching draft
    await user.click(screen.getByTestId('tab-contracts'));
    await user.click(screen.getByTestId(`bid-open-${firstTender!.id}`));
    expect(screen.getByTestId('contract-modal')).toBeInTheDocument();
    await user.selectOptions(screen.getByTestId('bid-target-type'), 'new');
    expect(screen.getByTestId('bid-submit')).toBeEnabled();

    await user.click(screen.getByTestId('bid-submit'));
    expect(screen.queryByTestId('contract-modal')).not.toBeInTheDocument();

    const active = bridge.state()?.contracts?.active || [];
    expect(active.length).toBe(1);
    expect(bridge.state()?.projects.length).toBe(1);
    expect(screen.getByTestId(`contract-${active[0].id}`)).toBeInTheDocument();

    // Abandon active contract via confirmation modal -> lands in history
    await user.click(screen.getByTestId(`abandon-contract-${active[0].id}`));
    expect(screen.getByTestId('confirm-yes')).toBeInTheDocument();
    await user.click(screen.getByTestId('confirm-yes'));
    expect(bridge.state()?.contracts?.active.length).toBe(0);
    expect(bridge.state()?.contracts?.history[0]?.status).toBe('abandoned');
  });
});
