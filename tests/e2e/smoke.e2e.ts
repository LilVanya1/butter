// Deterministic browser verification of the built single-file ChipTycoon.html (file://):
// worker clock + __ctTest.step, all 10 tabs in ru/en, layout overflow, canvas/SVG rendering,
// save/reload + JSON import, local fallback without Worker, and a migrated 0.0.3b save / regulator dialog.
import type { Page } from '@playwright/test';
import { expect, stepDays, test, selectRussian } from './guard';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const HTML = new URL('../../dist-e2e/index.html', import.meta.url).href;
const HTML_RELEASE = new URL('../../ChipTycoon.html', import.meta.url).href;
const HTML_TEST = HTML + '?test=1';
const FIX = fileURLToPath(new URL('../fixtures/save-0.0.3b-incident-1990.json', import.meta.url));
const TABS = ['overview', 'research', 'design', 'progress', 'products', 'contracts', 'market', 'marketing', 'factory', 'finance', 'news'] as const;

interface CtTestBridge {
  mode: () => string;
  state: () => { day: number; projects: unknown[]; researching: unknown[]; fab: { lines: number }; foundry?: { bizModel: string }; contracts?: { active: unknown[] } } | null;
  step: (days?: number) => Promise<void>;
  dispatch: (c: unknown) => { ok: boolean; reason?: string };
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
  await selectRussian(page);

  await page.getByTestId('menu-new').click();
  await page.getByTestId('new-diff-easy').click();
  await page.getByTestId('founder-physicist').click();
  await expect(page.getByTestId('founder-detail')).toContainText('25');
  await page.getByTestId('new-start').click();
  await expect(page.locator('header')).toContainText('1971');
  await page.getByTestId('tab-overview').click();
  await expect(page.getByTestId('main')).toContainText('Физик');

  const mode = await page.evaluate(() => (window as unknown as { __ctTest: CtTestBridge }).__ctTest.mode());
  expect(mode).toBe('worker');

  // audit 058 #16: a new game starts paused at 1× — the clock does not move by itself
  await expect(page.getByTestId('btn-pause')).toHaveClass(/primary/);
  const d00 = await date(page);
  await page.waitForTimeout(1200);
  expect(await date(page)).toBe(d00);
  const d0 = await date(page);
  await page.evaluate(() => (window as unknown as { __ctTest: CtTestBridge }).__ctTest.step(10));
  expect(await date(page)).not.toBe(d0);
  await expect(page.getByTestId('achievements')).toBeVisible();

  // Design CPU + verify cooling selector changes heat/cooler TCO/recommended price, socket/chipset work, launch starter CPU
  await page.getByTestId('tab-design').click();
  await expect(page.getByTestId('design-radar')).toBeVisible();
  await expect(page.getByTestId('design-radar').locator('polygon')).toHaveCount(5);
  await expect(page.getByTestId('design-cooling')).toBeVisible();
  // 1971 drafts default to no heatsink (passive); use the boxed cooler as the reference point.
  await expect(page.getByTestId('design-cooling')).toHaveValue('passive');
  await page.getByTestId('design-cooling').selectOption('box');
  const priceBox = await page.getByTestId('design-sug-price').textContent();
  const heatBox = await page.getByTestId('design-heat').textContent();
  await page.getByTestId('design-cooling').selectOption('passive');
  const heatPassive = await page.getByTestId('design-heat').textContent();
  expect(heatPassive).not.toBe(heatBox);
  await page.getByTestId('design-cooling').selectOption('tower');
  const priceTower = await page.getByTestId('design-sug-price').textContent();
  const heatTower = await page.getByTestId('design-heat').textContent();
  expect(heatTower).not.toBe(heatBox);
  expect(priceTower).not.toBe(priceBox);
  await expect(page.getByText('+ кулер $42.00')).toBeVisible();
  await page.getByTestId('design-cooling').selectOption('box');

  await page.getByTestId('design-new-socket').click();
  await page.getByTestId('design-build-chipset').click();
  await expect(page.getByText('Свой чипсет ✓')).toBeVisible();
  await page.getByTestId('design-start').click();
  await expect(page.getByTestId('tab-progress')).toContainText('1');

  // Research tree + starting a tech + verifying ETA >= 1 day + chronology view (then cancel expensive ahead-of-time 6um)
  await page.getByTestId('tab-research').click();
  expect(await page.locator('svg g.cursor-pointer title').count()).toBeGreaterThan(30);
  const todayCheck = async () => {
    const r = await page.getByTestId('tech-today-rect').boundingBox();
    const tx = await page.getByTestId('tech-today-text').boundingBox();
    expect(r).not.toBeNull();
    expect(tx).not.toBeNull();
    expect(tx!.x).toBeGreaterThanOrEqual(r!.x + 2);
    expect(tx!.x + tx!.width).toBeLessThanOrEqual(r!.x + r!.width - 2);
  };
  await todayCheck();
  await page.getByTestId('tech-node-6um').click();
  await page.getByTestId('tech-start').click();
  await expect(page.getByTestId('tech-cancel')).toBeVisible();
  const etaTxt = await page.getByTestId('job-eta-node-6um').textContent();
  expect(etaTxt || '').not.toMatch(/\b0 дн\./);
  await page.getByTestId('view-chrono').click();
  await expect(page.getByTestId('chronology')).toBeVisible();
  await page.getByTestId('view-tree').click();
  await page.getByTestId('tech-cancel').click();

  // Step ahead ~300 days: starter CPU launches onto Market and procedural tenders open
  await page.evaluate(() => (window as unknown as { __ctTest: CtTestBridge }).__ctTest.step(300));
  await page.getByTestId('tab-market').click();
  const wsSummary = page.locator('details summary[data-tip]').first();
  await expect(wsSummary).toBeVisible();
  await wsSummary.click();

  // Contracts tab: pre-fill from tender -> submit a winning bid -> verify active contract.
  // Default price is 97% of the reference; after realistic rival bids that often loses, so
  // drop the slider to the floor and skip a tender that is still below the bar.
  await page.getByTestId('tab-contracts').click();
  await expect(page.getByTestId('contracts-tab')).toBeVisible();
  const designForBtn = page.locator('[data-testid^="design-for-"]').first();
  await expect(designForBtn).toBeVisible();
  await designForBtn.click();
  await page.getByTestId('tab-contracts').click();
  const openBtns = page.locator('[data-testid^="bid-open-"]');
  await expect(openBtns.first()).toBeVisible();
  const nOpen = await openBtns.count();
  let awarded = false;
  for (let i = 0; i < nOpen; i++) {
    await openBtns.nth(i).click();
    await expect(page.getByTestId('contract-modal')).toBeVisible();
    // the shelf chip is offered only when it meets the tender (after audit 058 #12 the 1971 starter is too slow for
    // the 1971 tenders, so the picker may hold only «new design»)
    await expect(page.getByTestId('bid-target-type')).toBeVisible();
    if (await page.locator('[data-testid="bid-target-type"] option[value="product"]').count()) {
      await page.getByTestId('bid-target-type').selectOption('product');
      await expect(page.getByTestId('bid-product-select')).toBeVisible();
    }
    await expect(page.getByTestId('bid-rival-list')).toBeVisible();
    await page.getByTestId('bid-target-type').selectOption('new');
    const slider = page.getByTestId('bid-price-slider');
    if (await slider.count()) {
      const min = await slider.getAttribute('min');
      await slider.evaluate((el, v) => {
        const desc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
        desc?.set?.call(el, v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }, min);
    }
    await expect(page.getByTestId('bid-submit')).toBeEnabled();
    if (await page.getByText('Заявка проходит порог').isVisible()) {
      await page.getByTestId('bid-submit').click();
      awarded = true;
      break;
    }
    await page.getByRole('button', { name: 'Отмена' }).click();
    await expect(page.getByTestId('contract-modal')).toHaveCount(0);
  }
  expect(awarded, 'no open tender was winnable at the price floor').toBe(true);
  await expect(page.locator('[data-testid^="contract-"]').first()).toBeVisible();

  // Factory tab (audit 058 #13): in 1971 there is no fabless (1984) or foundry (1987) business yet — the buttons say
  // from when, the spin-off is hidden and the last line cannot be sold. The fabless path itself is covered in
  // tests/ui/components.test.tsx and the «fabless switch» scenario.
  await page.getByTestId('tab-factory').click();
  await expect(page.getByTestId('biz-idm')).toBeVisible();
  await expect(page.getByTestId('biz-fabless')).toContainText('1984');
  await expect(page.getByTestId('biz-foundry')).toContainText('1987');
  await expect(page.getByTestId('biz-foundry')).toBeDisabled();
  await expect(page.getByTestId('btn-spinoff-fabs')).toHaveCount(0);
  await expect(page.getByTestId('biz-now')).toBeVisible();
  for (let i = 0; i < 4; i++) await page.getByTestId('btn-sell-lines').click();
  const fabSt = await page.evaluate(() => (window as unknown as { __ctTest: CtTestBridge }).__ctTest.state());
  expect(fabSt?.fab.lines).toBe(1);
  expect(fabSt?.foundry?.bizModel ?? 'idm').toBe('idm');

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
  await page.getByTestId('tab-research').click();
  await todayCheck();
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
  await page.getByTestId('confirm-yes').click();
  await expect(page.getByTestId('load-slot-1')).toHaveCount(0);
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

test('line allocation: contract lines stick, stay inside the pool, "need" button works', async ({ page }) => {
  const errors = watchErrors(page);
  const save = readFileSync(new URL('../fixtures/save-0.0.5b-lines-1985.json', import.meta.url), 'utf8');
  await page.goto(HTML_TEST);
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('chipTycoon.slot.1', s); }, save);
  await page.reload();
  await selectRussian(page);
  await page.getByTestId('menu-load').click();
  await page.getByTestId('load-slot-1').click();
  await page.getByTestId('tab-contracts').click();
  const inputs = page.locator('input[data-testid^="contract-lines-"]');
  expect(await inputs.count()).toBeGreaterThanOrEqual(2);
  await inputs.first().fill('3');
  await expect(inputs.first()).toHaveValue('3');
  await expect(page.getByTestId('line-pool-text')).toContainText('закреплено 3');
  // the second stepper cannot go above the lines left
  const max2 = +((await inputs.nth(1).getAttribute('max')) || '0');
  const pool = +((await page.getByTestId('line-pool-text').textContent())!.match(/из (\d+)/)![1]);
  expect(max2).toBe(pool - 3);
  await inputs.nth(1).fill('999');
  await expect(inputs.nth(1)).toHaveValue(String(pool - 3));
  await page.locator('button[data-testid^="contract-lines-"][data-testid$="-dec"]').nth(1).click();
  await expect(inputs.nth(1)).toHaveValue(String(pool - 4));
  await expect(page.getByTestId('line-pool-text')).toContainText(`закреплено ${pool - 1}`);
  await page.evaluate(() => (window as unknown as { __ctTest: CtTestBridge }).__ctTest.step(2));
  await expect(inputs.first()).toHaveValue('3');
  expect(errors).toEqual([]);
});

test('reused custom chip: line stepper round-trips after a tick; swap keeps pins editable', async ({ page }) => {
  const errors = watchErrors(page);
  const save = readFileSync(new URL('../fixtures/save-0.0.5b-lines-1985.json', import.meta.url), 'utf8');
  await page.goto(HTML_TEST);
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('chipTycoon.slot.1', s); }, save);
  await page.reload();
  await page.getByTestId('menu-load').click();
  await page.getByTestId('load-slot-1').click();
  await page.getByTestId('tab-contracts').click();
  const first = page.locator('input[data-testid^="contract-lines-"]').first();
  await expect(first).toBeVisible();
  const testid = await first.getAttribute('data-testid');
  const cid = Number((testid || '').replace('contract-lines-', ''));
  await first.fill('3');
  await expect(first).toHaveValue('3');
  await page.getByTestId('contract-lines-' + cid + '-dec').click();
  await expect(first).toHaveValue('2');
  await page.evaluate(() => (window as unknown as { __ctTest: CtTestBridge }).__ctTest.step(2));
  await expect(first).toHaveValue('2');
  // If another eligible CPU exists, swap and confirm the stepper still takes a new value after a tick.
  const swap = page.locator('[data-testid="contract-swap-' + cid + '"]');
  if (await swap.count()) {
    const opt = swap.locator('option[value]:not([value=""])').first();
    if (await opt.count()) {
      const val = await opt.getAttribute('value');
      if (val) {
        await swap.selectOption(val);
        await first.fill('4');
        await expect(first).toHaveValue('4');
        await page.evaluate(() => (window as unknown as { __ctTest: CtTestBridge }).__ctTest.step(2));
        await expect(first).toHaveValue('4');
      }
    }
  }
  expect(errors).toEqual([]);
});

test('audit 058 #16: the tender window closes with Esc and with a click outside', async ({ page }) => {
  await page.goto(HTML_TEST);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByTestId('menu-new').click();
  await page.getByTestId('new-start').click();
  await expect(page.locator('header')).toContainText('1971');
  await page.evaluate(() => (window as unknown as { __ctTest: CtTestBridge }).__ctTest.step(120));
  await page.getByTestId('tab-contracts').click();
  const open = page.locator('[data-testid^="bid-open-"]').first();
  await expect(open).toBeVisible();
  await open.click();
  await expect(page.getByTestId('contract-modal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('contract-modal')).toHaveCount(0);
  await open.click();
  await expect(page.getByTestId('contract-modal')).toBeVisible();
  await page.getByTestId('contract-modal').click({ position: { x: 5, y: 5 } });
  await expect(page.getByTestId('contract-modal')).toHaveCount(0);
  // a click inside the card keeps it open
  await open.click();
  await page.getByTestId('bid-rival-list').click();
  await expect(page.getByTestId('contract-modal')).toBeVisible();
});

test('audit 058 #17: the loan button always answers (over limit with the room left, max, taken)', async ({ page }) => {
  await page.goto(HTML_TEST);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await selectRussian(page);
  await page.getByTestId('menu-new').click();
  await page.getByTestId('new-start').click();
  await page.getByTestId('tab-finance').click();
  await page.getByTestId('loan-amount').fill('999000000000');
  await page.getByTestId('btn-loan').click();
  await expect(page.getByText(/свободный лимит/)).toBeVisible();
  await page.getByTestId('btn-loan-max').click();
  const v = +(await page.getByTestId('loan-amount').inputValue());
  expect(v).toBeGreaterThan(0);
  await page.getByTestId('btn-loan').click();
  await expect(page.getByText(/получен\. Долг теперь/)).toBeVisible();
  const debt = await page.evaluate(() => (window as unknown as { __ctTest: { state: () => { company: { debt: number } } } }).__ctTest.state().company.debt);
  expect(debt).toBe(v);
});

test('series overview and product sheet for parent and derivative', async ({page}) => {
  await page.goto(HTML_TEST);
  await selectRussian(page);
  const click = (id:string) => page.getByTestId(id).click({timeout:5000});
  await click('menu-new');
  await click('new-diff-easy');
  await click('new-start');
  await click('tab-design');
  await click('design-new-series');
  await page.getByTestId('series-name-input').fill('Nord');
  await click('series-save-btn');
  for (const name of ['Nord 1','Nord 1S']) {
    if(name === 'Nord 1S') {
      await click('tab-design');
      await page.getByTestId('design-base').selectOption({index:1});
    }
    await page.getByTestId('design-name').fill(name);
    await click('design-start');
    await page.evaluate(() => (window as unknown as {__ctTest:CtTestBridge}).__ctTest.step(400));
    if (await page.getByTestId('cash-alert').isVisible()) await click('cash-alert-continue');
  }
  await click('tab-products');
  await page.getByText('По сериям',{exact:true}).click({timeout:5000});
  const group = page.locator('details').filter({hasText:'Nord 1S'});
  await expect(group).toHaveCount(1);
  await group.getByText('Nord 1',{exact:true}).click({timeout:5000});
  const dialog = page.locator('dialog');
  for(const tab of ['Внешний вид','Кристалл','Даташит','История','Продажи','Сравнение']) {
    await dialog.getByText(tab,{exact:true}).click({timeout:5000});
    if(tab==='Даташит'){
      const download=page.waitForEvent('download');
      await click('sheet-png');
      expect((await download).suggestedFilename()).toBe('Nord 1.png');
    }
  }
  await expect(dialog.locator('table')).toContainText('Nord 1S');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await group.getByText('Переименование серии').click({timeout:5000});
  await page.getByTestId('series-name-input').fill('North');
  await stepDays(page, 1);
  await page.getByTestId('series-new-lineup-input').fill('Boreal');
  await click('series-add-lineup');
  await expect(page.getByTestId('series-name-input')).toHaveValue('North');
  await expect(page.getByTestId('series-lineup-select').locator('option:checked')).toHaveText('Boreal');
  await click('series-save-btn');
  await expect(page.locator('summary').filter({hasText:'North'})).toBeVisible();
  await page.getByText('Список',{exact:true}).click();
  await page.getByTestId('stop-model').first().click();
  await click('prod-filter-off');
  await click('delete-model');
  await click('confirm-yes');
  await expect(page.getByTestId('delete-model')).toHaveCount(0);
  await click('undo-action');
  await expect(page.getByTestId('delete-model')).toBeVisible();
  await page.keyboard.press('Control+k');
  await page.locator('#catalog-search').fill('Nord 1S');
  await expect(page.locator('article').filter({hasText:'Nord 1S'})).toBeVisible();
  await page.locator('#catalog-search').fill('Intel 80486');
  await expect(page.locator('article').filter({hasText:'Intel 80486'})).toHaveCount(0);
});
