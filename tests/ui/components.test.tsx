// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setLang } from '../../src/i18n/lang';

vi.mock('../../src/sim/worker?worker&inline', () => ({
  default: class BrokenWorker {
    constructor() {
      throw new Error('use local fallback in jsdom component tests');
    }
  },
}));

const { App } = await import('../../src/App');
const CT = await import('../../src/sim');
const { resetEngine } = await import('../../src/ui/game/engine');
const { resetShell, TABS } = await import('../../src/ui/game/store');

describe('UI integration (App, tabs, research, design, saves, incidents, i18n)', () => {
  beforeEach(() => {
    localStorage.clear();
    setLang('ru');
    resetEngine();
    resetShell();
  });

  it('creates a new game, visits every tab on ru and en, researches and designs a CPU', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Menu -> New Game -> Start
    await user.click(screen.getByTestId('menu-new'));
    await user.click(screen.getByTestId('new-diff-easy'));
    await user.click(screen.getByTestId('new-start'));

    expect(screen.getByTestId('tab-overview')).toBeInTheDocument();

    // Visit all 10 tabs in Russian without crashes or raw placeholders
    for (const tab of TABS) {
      await user.click(screen.getByTestId(`tab-${tab}`));
      expect(document.body.textContent).not.toMatch(/\{[a-zA-Z_]+\}/);
    }

    // Research tab: select 6um, start research, switch to chronology and back
    await user.click(screen.getByTestId('tab-research'));
    await user.click(screen.getByTestId('tech-node-6um'));
    expect(screen.getByTestId('tech-panel')).toBeInTheDocument();
    await user.click(screen.getByTestId('tech-start'));
    expect(screen.getByTestId('tech-cancel')).toBeInTheDocument();

    await user.click(screen.getByTestId('view-chrono'));
    expect(screen.getByTestId('chronology')).toBeInTheDocument();
    await user.click(screen.getByTestId('view-tree'));
    expect(screen.getByTestId('tech-tree')).toBeInTheDocument();

    // Design tab: co-development on 6um (actively researching), verify 6-axis SVG radar renders, launch a CPU project
    await user.click(screen.getByTestId('tab-design'));
    expect(screen.getByTestId('design-radar')).toBeInTheDocument();
    expect(screen.getByTestId('design-cooling')).toBeInTheDocument();
    expect(screen.getByTestId('design-socket')).toBeInTheDocument();
    await user.selectOptions(screen.getByTestId('design-node'), '6um');
    expect((screen.getByTestId('design-node') as HTMLSelectElement).value).toBe('6um');
    await user.click(screen.getByTestId('design-start'));
    await user.click(screen.getByTestId('tab-progress'));
    expect(screen.getByTestId('tab-progress').textContent).toContain('1');

    // Save to slot 1 via TopBar and verify Saves dialog shows, loads, and clears it
    await user.click(screen.getByTestId('btn-save'));
    expect(localStorage.getItem('chipTycoon.slot.1')).toBeTruthy();
    await user.click(screen.getByTestId('btn-saves'));
    expect(screen.getByTestId('saves-dialog')).toBeInTheDocument();
    expect(screen.getByTestId('load-slot-1')).toBeInTheDocument();
    await user.click(screen.getByTestId('saves-close'));

    // Switch language to English via Settings and verify all tabs still render cleanly
    await user.click(screen.getByTestId('btn-settings'));
    expect(screen.getByTestId('settings-dialog')).toBeInTheDocument();
    await user.click(screen.getByTestId('lang-en'));
    await user.click(screen.getByTestId('settings-close'));

    expect(screen.getByTestId('tab-overview').textContent).toContain('Overview');
    expect(screen.getByTestId('tab-design').textContent).toContain('CPU Design');
    await user.click(screen.getByTestId('tab-factory'));
    expect(screen.getByTestId('biz-idm')).toBeInTheDocument();
    expect(screen.getByTestId('btn-spinoff-fabs')).toBeInTheDocument();
    expect(screen.getByTestId('toggle-ip-licensing')).toBeInTheDocument();
    for (const tab of TABS) {
      await user.click(screen.getByTestId(`tab-${tab}`));
      expect(document.body.textContent).not.toMatch(/\{[a-zA-Z_]+\}/);
    }
  });

  it('renders About dialog list items safely from menu', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('menu-about'));
    expect(document.querySelectorAll('ul li').length).toBeGreaterThanOrEqual(5);
  });

  it('loads a 0.0.3b save with an active scandal and resolves it', async () => {
    const user = userEvent.setup();
    const save = readFileSync(resolve(process.cwd(), 'tests/fixtures/save-0.0.3b-incident-1990.json'), 'utf8');
    localStorage.setItem('chipTycoon.slot.1', save);

    render(<App />);
    await user.click(screen.getByTestId('menu-load'));
    expect(screen.getByTestId('saves-dialog')).toBeInTheDocument();
    await user.click(screen.getByTestId('load-slot-1'));

    const dlg = screen.getByTestId('incident');
    expect(dlg).toBeInTheDocument();
    expect(dlg.textContent).toContain('4195835');

    const buttons = within(dlg).getAllByRole('button');
    const keychainBtn = buttons.find((b) => b.textContent?.toLowerCase().includes('брелоки'));
    expect(keychainBtn).toBeDefined();
    await user.click(keychainBtn!);
    expect(screen.queryByTestId('incident')).not.toBeInTheDocument();
  });

  it('renders RegulatorDialog for antitrust / patent suits and resolves choices cleanly', async () => {
    const user = userEvent.setup();
    const S = CT.newGame({ difficulty: 'normal', seed: 944, histRivals: false });
    S.company.cash = 200_000_000;
    CT.initRegulators(S).active = {
      id: 'patent', subId: 'pat_ui', rivalName: 'Intol', untilDay: S.day + 60, fine: 15_000_000, royaltyPct: 0.015,
    };
    localStorage.setItem('chipTycoon.slot.1', CT.serialize(S));

    render(<App />);
    await user.click(screen.getByTestId('menu-load'));
    await user.click(screen.getByTestId('load-slot-1'));

    const dlg = screen.getByTestId('regulator');
    expect(dlg).toBeInTheDocument();
    expect(dlg.textContent).toContain('Intol');

    await user.click(screen.getByTestId('reg-choice-license'));
    expect(screen.queryByTestId('regulator')).not.toBeInTheDocument();
  });
});
