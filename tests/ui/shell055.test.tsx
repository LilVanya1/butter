// @vitest-environment jsdom
// 0.0.5b shell: grouped sidebar, section hotkeys, collapsible ticker, tooltip layer, compact filters.
import { fireEvent, render, screen } from '@testing-library/react';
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
const { resetEngine } = await import('../../src/ui/game/engine');
const { resetShell, TABS } = await import('../../src/ui/game/store');
const { NAV, NAV_ORDER } = await import('../../src/ui/game/TabNav');

describe('0.0.5b shell', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('chipTycoon.settings', JSON.stringify({ lang: 'ru' }));
    localStorage.setItem('chipTycoon.test', '1');
    setLang('ru');
    resetEngine();
    resetShell();
  });

  it('sidebar groups cover every tab exactly once', () => {
    expect([...NAV_ORDER].sort()).toEqual([...TABS].sort());
    expect(NAV.length).toBe(5);
    expect(NAV_ORDER.filter(k=>k==='catalog')).toHaveLength(1);
  });

  it('[ / ] cycle sections, L toggles the ticker, tooltips render from data-tip', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('menu-new'));
    await user.click(screen.getByTestId('new-start'));
    const active = () => NAV_ORDER.find((k) => screen.getByTestId('tab-' + k).className.includes('bg-accent-tint'));
    expect(active()).toBe('overview');
    fireEvent.keyDown(window, { key: ']' });
    expect(active()).toBe(NAV_ORDER[1]);
    fireEvent.keyDown(window, { key: '[' });
    fireEvent.keyDown(window, { key: '[' });
    expect(active()).toBe(NAV_ORDER[NAV_ORDER.length - 1]);

    const ticker = screen.getByTestId('ticker');
    expect(ticker.className).toContain('h-9');
    fireEvent.keyDown(window, { key: 'l' });
    expect(screen.getByTestId('ticker').className).toContain('h-[168px]');

    fireEvent.mouseOver(screen.getByTestId('btn-pause'));
    expect(screen.getByRole('tooltip').textContent).toContain('Space');

    // header keeps the date (e2e reads it) and the new compact HUD has no legacy emoji buttons
    expect(document.querySelector('header')?.textContent).toMatch(/1971\/\d+\/\d+/);
    expect(document.querySelector('header')?.textContent).not.toMatch(/💾|📂|⚙/);
  });
});
