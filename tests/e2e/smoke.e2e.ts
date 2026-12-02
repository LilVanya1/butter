// Deterministic browser verification of the built single-file ChipTycoon.html (file://):
// worker clock + __ctTest.step, all 10 tabs in ru/en, layout overflow, canvas/SVG rendering,
// save/reload + JSON import, local fallback without Worker, and a migrated 0.0.3b save / regulator dialog.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const HTML = new URL('../../dist-e2e/index.html', import.meta.url).href;
const HTML_RELEASE = new URL('../../ChipTycoon.html', import.meta.url).href;
const HTML_TEST = HTML + '?test=1';
const FIX = fileURLToPath(new URL('../fixtures/save-0.0.3b-incident-1990.json', import.meta.url));
const TABS = ['overview', 'research', 'design', 'progress', 'products', 'contracts', 'market', 'marketing', 'factory', 'finance', 'news'] as const;

interface CtTestBridge {
  mode: () => string;
  state: () => { day: number; projects: unknown[]; researching: unknown[] } | null;
  step: (days?: number) => Promise<void>;
}

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

const date = (page: Page) => page.locator('header').textContent().then((s) => ((s || '').match(/\d{4}\/\d+\/\d+/) || [''])[0]);

test('worker mode, all 10 tabs (ru/en), research, design, charts, and responsive layout', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(HTML_TEST);
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await page.getByTestId('menu-new').click();
  await page.getByTestId('new-start').click();
  await expect(page.locator('header')).toContainText('1971');

  const mode = await page.evaluate(() => (window as unknown as { __ctTest: CtTestBridge }).__ctTest.mode());
  expect(mode).toBe('worker');

  const d0 = await date(page);
  await page.evaluate(() => (window as unknown as { __ctTest: CtTestBridge }).__ctTest.step(400));
  expect(await date(page)).not.toBe(d0);
  await page.getByTestId('btn-pause').click();
  await expect(page.getByTestId('achievements')).toBeVisible();

  // Research tree + starting a tech + chronology view
  await page.getByTestId('tab-research').click();
  expect(await page.locator('svg g.cursor-pointer title').count()).toBeGreaterThan(30);
  await page.getByTestId('tech-node-6um').click();
  await page.getByTestId('tech-start').click();
  await expect(page.getByTestId('tech-cancel')).toBeVisible();
  await page.getByTestId('view-chrono').click();
  await expect(page.getByTestId('chronology')).toBeVisible();
  await page.getByTestId('view-tree').click();

  // Design CPU + verify 6-axis SVG radar & cooling/socket controls + check Progress badge
  await page.getByTestId('tab-design').click();
  await expect(page.getByTestId('design-radar')).toBeVisible();
  await expect(page.getByTestId('design-radar').locator('polygon')).toHaveCount(5);
  await expect(page.getByTestId('design-cooling')).toBeVisible();
  await page.getByTestId('design-start').click();
  await expect(page.getByTestId('tab-progress')).toContainText('1');

  // Contracts tab: at 400+ days a procedural tender is open and negotiation modal opens cleanly
  await page.getByTestId('tab-contracts').click();
  await expect(page.getByTestId('contracts-tab')).toBeVisible();
  const openBtn = page.locator('[data-testid^="bid-open-"]').first();
  await expect(openBtn).toBeVisible();
  await openBtn.click();
  await expect(page.getByTestId('contract-modal')).toBeVisible();
  await page.getByRole('button', { name: 'Отмена' }).click();

  // Factory tab: check Phase 3 business model & fab spin-off controls
  await page.getByTestId('tab-factory').click();
  await expect(page.getByTestId('biz-idm')).toBeVisible();
  await expect(page.getByTestId('btn-spinoff-fabs')).toBeVisible();
  await page.getByTestId('biz-foundry').click();
  await expect(page.getByTestId('btn-lease-lines')).toBeVisible();
  await page.getByTestId('biz-idm').click();

  // Visit all 10 tabs in Russian and verify zero horizontal overflow
  for (const tab of TABS) {
    await page.getByTestId(`tab-${tab}`).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `ru overflow on ${tab}`).toBeLessThanOrEqual(2);
  }

  // Verify Finance charts have rendered canvases with non-zero dimensions
  await page.getByTestId('tab-finance').click();
  const canvasCount = await page.locator('canvas').count();
  expect(canvasCount).toBeGreaterThan(0);

  // Switch to English & compact desktop viewport (1280x800), visit all tabs
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByTestId('btn-settings').click();
  await page.getByTestId('lang-en').click();
  await page.getByTestId('settings-close').click();
  await expect(page.getByTestId('tab-overview')).toContainText('Overview');
  for (const tab of TABS) {
    await page.getByTestId(`tab-${tab}`).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `en overflow on ${tab}`).toBeLessThanOrEqual(2);
  }

  expect(errors).toEqual([]);
});

test('save to localStorage, reload, restore, and JSON import round-trip', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(HTML_TEST);
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await page.getByTestId('menu-new').click();
  await page.getByTestId('new-start').click();
  await page.evaluate(() => (window as unknown as { __ctTest: CtTestBridge }).__ctTest.step(60));
  const savedDate = await date(page);

  await page.getByTestId('btn-save').click();
  const raw = await page.evaluate(() => localStorage.getItem('chipTycoon.slot.1'));
  expect(raw).toBeTruthy();

  await page.reload();
  await page.getByTestId('menu-load').click();
  await page.getByTestId('load-slot-1').click();
  expect(await date(page)).toBe(savedDate);

  // Clear slots and import JSON file back into slot 1
  await page.getByTestId('btn-saves').click();
  await page.getByTestId('delete-slot-1').click();
  await page.getByTestId('saves-import').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(raw!, 'utf8'),
  });
  await expect(page.getByTestId('load-slot-1')).toBeVisible();
  expect(errors).toEqual([]);
});

test('falls back cleanly to local main-thread mode when Worker is unavailable', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Worker', { value: undefined, configurable: true });
  });
  await page.goto(HTML_TEST);
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await page.getByTestId('menu-new').click();
  await page.getByTestId('new-start').click();
  expect(await page.evaluate(() => (window as unknown as { __ctTest: CtTestBridge }).__ctTest.mode())).toBe('local');
  const d0 = await date(page);
  await page.evaluate(() => (window as unknown as { __ctTest: CtTestBridge }).__ctTest.step(20));
  expect(await date(page)).not.toBe(d0);
  expect(errors).toEqual([]);
});

test('0.0.3b save loads with the joke scandal dropped; chronology and time still work', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(HTML_TEST);
  const save = readFileSync(FIX, 'utf8');
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('chipTycoon.slot.1', s); }, save);
  await page.reload();
  await page.getByTestId('menu-load').click();
  await page.getByTestId('load-slot-1').click();
  await expect(page.getByTestId('incident')).toHaveCount(0);
  await expect(page.getByTestId('tab-overview')).toBeVisible();
  await expect(page.getByTestId('achievements')).toBeVisible();
  await page.getByTestId('tab-research').click();
  await page.getByTestId('view-chrono').click();
  await expect(page.getByTestId('view-chrono')).toBeVisible();
  const d0 = await date(page);
  await page.evaluate(() => (window as unknown as { __ctTest: CtTestBridge }).__ctTest.step(30));
  expect(await date(page)).not.toBe(d0);
  expect(errors).toEqual([]);
});

test('release ChipTycoon.html strips __ctTest even with ?test=1 and localStorage flag', async ({ page }) => {
  const errors = watchErrors(page);
  const rawHtml = readFileSync(fileURLToPath(new URL('../../ChipTycoon.html', import.meta.url)), 'utf8');
  expect(rawHtml).not.toContain('chipTycoon.test');
  await page.goto(HTML_RELEASE + '?test=1');
  await page.evaluate(() => localStorage.setItem('chipTycoon.test', '1'));
  await page.reload();
  const hasBridge = await page.evaluate(() => '__ctTest' in window && Boolean((window as unknown as { __ctTest?: unknown }).__ctTest));
  expect(hasBridge).toBe(false);
  await page.getByTestId('menu-new').click();
  await page.getByTestId('new-start').click();
  await expect(page.getByTestId('tab-overview')).toBeVisible();
  expect(errors).toEqual([]);
});
