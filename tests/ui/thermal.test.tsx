// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { HEAT } from '../../src/data/economy';
import { setLang } from '../../src/i18n/lang';
import { estimateLocal, Telemetry } from '../../src/ui/design/Thermal';

it('anchors the default hotspot to chip temperature and compares neighbours above ambient', () => {
  expect(estimateLocal(25, 2, 1)).toBe(25);
  expect(estimateLocal(92, 1.5, 1.5)).toBeCloseTo(92);
  expect(estimateLocal(92, 0.3, 1.5)).toBeGreaterThan(25);
  expect(estimateLocal(92, 1, 1.5)).toBeLessThan(92);
  expect(estimateLocal(92, 1.8, 1.5)).toBeGreaterThan(92);
});

it('shows remaining headroom, the warning threshold and overheat without overflowing the gauge', () => {
  setLang('en');
  const panel = (temp: number) => <Telemetry point={{temp, power: 130}} freq={2200}/>;
  const { rerender } = render(panel(HEAT.l1 - 4.5));
  expect(screen.getByText('4.5 °C')).toBeVisible();
  expect(screen.getByTestId('die-temp')).toHaveClass('text-accent');
  rerender(panel(HEAT.l1));
  expect(screen.getByTestId('die-temp')).toHaveClass('text-warn');
  expect(screen.getByText('0.0 °C')).toBeVisible();
  rerender(panel(HEAT.l3 + 5));
  expect(screen.getByText('Above 90 °C')).toBeVisible();
  expect(screen.getByTestId('die-temp')).toHaveClass('text-bad');
  const meter = screen.getByRole('meter');
  expect(meter.getAttribute('aria-valuenow')).toBe(meter.getAttribute('aria-valuemax'));
});
