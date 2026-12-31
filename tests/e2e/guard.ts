// Shared Playwright fixture: every e2e test fails on any console error, page error or failed local request.
import { test as base, expect, type Page } from '@playwright/test';

export const test = base.extend<{ consoleGuard: string[] }>({
  consoleGuard: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.on('requestfailed', (r) => { if (r.url().startsWith('file:')) errors.push('requestfailed: ' + r.url()); });
    await use(errors);
    expect(errors, 'console / page errors').toEqual([]);
  }, { auto: true }],
});
export { expect };

export const HTML_TEST = new URL('../../dist-e2e/index.html', import.meta.url).href + '?test=1';
export type Bridge = {
  mode: () => string;
  state: () => any; // eslint-disable-line @typescript-eslint/no-explicit-any
  shell: () => { paused: boolean; tab: string; lang: string };
  step: (days?: number) => Promise<void>;
  dispatch: (c: unknown) => { ok: boolean; reason?: string };
  setLang: (l: 'ru' | 'en') => void;
};
export const bridge = (page: Page) => page.evaluate.bind(page) as never;

export async function selectRussian(page: Page) {
  await page.getByTestId('menu-new').waitFor();
  await page.evaluate(() => (window as unknown as { __ctTest: Bridge }).__ctTest.setLang('ru'));
}

/** Loads a fixture save into slot 1 and opens it paused in the Russian test locale. */
export async function openSave(page: Page, save: string): Promise<void> {
  await page.goto(HTML_TEST);
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('chipTycoon.slot.1', s); }, save);
  await page.reload();
  await selectRussian(page);
  await page.getByTestId('menu-load').click();
  await page.getByTestId('load-slot-1').click();
  await expect(page.getByTestId('tab-overview')).toBeVisible();
  const paused = await page.evaluate(() => (window as unknown as { __ctTest: Bridge }).__ctTest.shell().paused);
  if (!paused) await page.getByTestId('btn-pause').click();
}
export const stepDays = (page: Page, n: number) => page.evaluate((d) => (window as unknown as { __ctTest: Bridge }).__ctTest.step(d), n);
