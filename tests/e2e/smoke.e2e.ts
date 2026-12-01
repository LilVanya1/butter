// Smoke test of ChipTycoon.html in a real browser: new game (worker clock), research tree + chronology,
// achievements panel; a 0.0.3b save with a pending scandal → dialog → choice.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const HTML = new URL('../../ChipTycoon.html', import.meta.url).href;
const FIX = fileURLToPath(new URL('../fixtures/save-0.0.3b-incident-1990.json', import.meta.url));

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

const date = (page: Page) => page.locator('header').textContent().then((s) => ((s || '').match(/\d{4}\/\d+\/\d+/) || [''])[0]);

test('new game runs, research tree and chronology render', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(HTML);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole('button', { name: /^Новая игра/ }).click();
  await page.getByRole('button', { name: /^Начать/ }).click();
  await expect(page.locator('header')).toContainText('1971');
  expect(await page.evaluate(() => (window as unknown as { __ctEngine?: () => string }).__ctEngine?.())).toBe('worker');
  await page.getByRole('button', { name: '150x' }).click();
  const d0 = await date(page);
  await page.waitForTimeout(2500);
  expect(await date(page)).not.toBe(d0);
  await page.getByRole('button', { name: '⏸' }).click();
  await expect(page.getByTestId('achievements')).toBeVisible();
  await page.getByRole('button', { name: /^Исследования/ }).click();
  expect(await page.locator('svg g.cursor-pointer title').count()).toBeGreaterThan(30);
  await page.getByRole('button', { name: /Хронология/ }).click();
  await expect(page.getByTestId('chronology')).toBeVisible();
  await page.getByRole('button', { name: /^Проектирование/ }).click();
  await expect(page.getByRole('button', { name: /Начать разработку|Start/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('scandal from a 0.0.3b save: dialog, choice, achievement', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(HTML);
  const save = readFileSync(FIX, 'utf8');
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('chipTycoon.slot.1', s); }, save);
  await page.reload();
  await page.getByRole('button', { name: /^Загрузить/ }).first().click();
  await page.getByRole('button', { name: /^Загрузить/ }).nth(1).click();
  const dlg = page.getByTestId('incident');
  await expect(dlg).toBeVisible();
  await expect(dlg).toContainText('4195835');
  await dlg.getByRole('button', { name: /брелоки/ }).click();
  await expect(dlg).toBeHidden();
  await expect(page.locator('aside')).toContainText('Брелоки для всех');
  expect(errors).toEqual([]);
});
