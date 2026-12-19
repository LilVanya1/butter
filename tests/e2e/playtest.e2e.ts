import { readFileSync } from 'node:fs';
import { expect, HTML_TEST, openSave, stepDays, test, type Bridge } from './guard';

const save = readFileSync(new URL('../fixtures/save-0.0.5b-lines-1985.json', import.meta.url), 'utf8');

test('toasts expire on pause, cap at three and dismiss individually', async ({ page }) => {
  await page.goto(HTML_TEST);
  const id = (key: string) => page.getByTestId(key);
  await id('menu-new').click();
  await id('new-start').click();
  const items = id('toasts').locator('> div');
  await expect(items.first()).toBeVisible();
  await expect(items).toHaveCount(0, { timeout: 5000 });
  expect(await page.evaluate(() => (window as unknown as {__ctTest: Bridge}).__ctTest.state().day)).toBe(0);
  await id('tab-finance').click();
  await id('loan-amount').fill('0');
  for (let i = 0; i < 5; i++) await id('btn-loan').click();
  await expect(items).toHaveCount(3);
  await items.first().getByRole('button').click();
  await expect(items).toHaveCount(2);
  await stepDays(page, 90);
  await expect(items).toHaveCount(0, { timeout: 5000 });
});

for (const lang of ['ru', 'en'] as const) {
  for (const [width, height] of [[1280, 800], [1440, 900]]) {
    test(`1971 setup, yield, expenses and label bounds ${lang} ${width}×${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(HTML_TEST);
      const id = (key: string) => page.getByTestId(key);
      await page.evaluate(l => (window as unknown as {__ctTest: Bridge}).__ctTest.setLang(l), lang);
      await id('menu-new').click();
      const founder = (await id('founder-picker').boundingBox())!;
      expect(founder.y + founder.height).toBeLessThanOrEqual((await id('new-start').boundingBox())!.y);
      await id('new-start').click();
      await id('tab-design').click();
      await expect(id('design-locked').locator('summary')).toContainText('(5)');
      await expect(id('design-locked').locator('.chip').first()).toBeHidden();
      if (width === 1440) await expect(id('design-radar')).toBeInViewport({ ratio: 1 });
      for (const preset of [false, true]) {
        if (preset) await id('design-smart').click();
        await expect(id('design-yield')).toBeVisible();
        await expect(id('design-yield').locator('..')).not.toHaveClass(/text-bad/);
        await expect(page.getByText(/Очень низкий выход годных|Very low yield/)).toHaveCount(0);
      }
      await id('tab-research').click();
      await expect(id('tech-today-text')).toContainText('1971');
      await expect(id('tech-today-rect')).toBeInViewport({ ratio: 1 });
      const rect = (await id('tech-today-rect').boundingBox())!;
      const text = (await id('tech-today-text').boundingBox())!;
      expect(text.x).toBeGreaterThan(rect.x);
      expect(text.y).toBeGreaterThan(rect.y);
      expect(text.x + text.width).toBeLessThan(rect.x + rect.width);
      expect(text.y + text.height).toBeLessThan(rect.y + rect.height);
      await stepDays(page, 95);
      await id('tab-finance').click();
      const limit = id('credit-limit');
      await expect(limit).toContainText('$');
      await expect(limit).toBeInViewport({ ratio: 1 });
      expect(await limit.evaluate(el => [el, el.parentElement!].every(e =>
        e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight))).toBe(true);
      await expect(id('expense-mix')).toHaveCount(3);
      for (const row of await id('expense-mix').all()) {
        await expect(row.locator('i[data-tip]').first()).toBeVisible();
      }
      await expect(id('expense-totals')).toContainText('$');
    });
  }
}

test('product sheet hides toasts and engraves legacy marks on all four packages', async ({ page }) => {
  const fixture = JSON.parse(save);
  const packages = ['DIP', 'PGA', 'BGA', 'LGA'];
  packages.forEach((pkg, i) => { fixture.state.products[i + 4].spec.pkg = pkg; });
  await openSave(page, JSON.stringify(fixture));
  await page.getByTestId('tab-products').click();
  await expect(page.getByTestId('toasts').locator('> div').first()).toBeVisible();
  for (const [i, pkg] of packages.entries()) {
    await page.getByTestId('product-' + (5 + i)).locator('button.text-blue').click();
    await expect(page.getByTestId('toasts')).toBeHidden();
    await expect(page.getByRole('img', { name: pkg, exact: true }).getByTestId('package-mark').locator('svg')).toBeVisible();
    await page.locator('dialog[open]').getByText('Даташит', { exact: true }).click();
    await expect(page.getByTestId('sheet-mark').locator('svg')).toBeVisible();
    await page.keyboard.press('Escape');
  }
});

test('bankruptcy reports three largest cash outflows over 60 days', async ({ page }) => {
  const fixture = JSON.parse(save);
  fixture.state.company.cash = -1e12;
  fixture.state.negDays = 0;
  await openSave(page, JSON.stringify(fixture));
  await stepDays(page, 60);
  const report = page.getByTestId('bankruptcy-outflows');
  await expect(report).toContainText('60');
  await expect(report.locator('b')).toHaveCount(3);
});

test('expense mix includes historical-only categories and switches reporting periods', async ({ page }) => {
  const fixture = JSON.parse(save);
  const months = fixture.state.months;
  for (const [offset, category] of [[1, 'contract_penalty'], [15, 'legal']] as const) {
    const row = months[months.length - offset];
    row.detail.expense[category] = 1000000;
    row.expense += 1000000;
    row.net -= 1000000;
  }
  await openSave(page, JSON.stringify(fixture));
  await page.getByTestId('tab-finance').click();
  const totals = page.getByTestId('expense-totals');
  await expect(totals).toContainText('Без детализации');
  await page.getByRole('button', { name: 'Год', exact: true }).click();
  await expect(totals).not.toContainText('Без детализации');
  await expect(totals).not.toContainText('Юристы');
  await expect(totals).toContainText('Неустойки');
  await expect(page.getByTestId('expense-mix').first().locator('i[data-tip*="Неустойки"]')).toBeVisible();
  await page.getByRole('button', { name: '5 лет', exact: true }).click();
  await expect(totals).toContainText('Юристы');
});
