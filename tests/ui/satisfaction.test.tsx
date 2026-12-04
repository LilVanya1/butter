// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { setLang } from '../../src/i18n/lang';
import { SatBadge, SatCard } from '../../src/ui/tabs/Satisfaction';
import type { GameState, Product } from '../../src/types/state';

describe('user satisfaction UI', () => {
  it('shows a badge with the breakdown tooltip only on rated (consumer) chips', () => {
    setLang('ru');
    const p = { id: 5, sat: 72, satParts: { value: 80, era: 60, fair: 70, heat: 100, rel: 90 } } as unknown as Product;
    render(<><SatBadge p={p} /><SatBadge p={{ id: 6 } as Product} /></>);
    const b = screen.getByTestId('sat-5');
    expect(b.textContent).toContain('72');
    expect(b.querySelector('[data-tip]')?.getAttribute('data-tip')).toContain('80');
    expect(screen.queryByTestId('sat-6')).toBeNull();
  });

  it('company card: value, trend and an empty state without consumer chips', () => {
    setLang('en');
    const S = { sat: { v: 64, hist: [50, 55, 60, 64].map((v, i) => ({ day: i * 30, v })) } } as unknown as GameState;
    const { unmount } = render(<SatCard S={S} />);
    expect(screen.getByTestId('sat-card').textContent).toContain('64');
    expect(screen.getByTestId('sat-card').textContent).toContain('+0.14');
    unmount();
    render(<SatCard S={{} as GameState} />);
    expect(screen.getByTestId('sat-none')).toBeInTheDocument();
  });
});
