import { readFileSync } from 'node:fs';
import { expect, HTML_TEST, openSave, stepDays, test, type Bridge } from './guard';

const save = readFileSync(new URL('../fixtures/save-0.0.5b-lines-1985.json', import.meta.url), 'utf8');

test('core width stays hidden before research', async ({ page }) => {
  await page.goto(HTML_TEST);
  for (const id of ['menu-new', 'new-start', 'tab-design']) await page.getByTestId(id).click();
  await expect(page.getByTestId('design-name')).toBeVisible();
  await expect(page.getByTestId('core-width')).toHaveCount(0);
});

for (const lang of ['ru', 'en'] as const) {
  test('compare the same tender, lock derivatives and ship a compact core in ' + lang, async ({ page }) => {
    await page.setViewportSize(lang === 'ru' ? { width: 1440, height: 900 } : { width: 1280, height: 800 });
    const fixture = JSON.parse(save);
    fixture.state.researched.arch.x64 = true;
    fixture.state.company.cash = 1e9;
    const tender = fixture.state.contracts.tenders.find((t: { status: string }) => t.status === 'open');
    tender.req = { minPerf: 0, maxTemp: 200, maxPower: 1e5, maxPrice: 1e5 };
    tender.unitsTotal = 500000;
    await openSave(page, JSON.stringify(fixture));
    await page.evaluate(l => (window as unknown as {__ctTest: Bridge}).__ctTest.setLang(l), lang);
    const id = (key: string) => page.getByTestId(key);
    await id('tab-contracts').click();
    await id('design-for-' + tender.id).click();
    await id('design-base').selectOption({ index: 1 });
    await expect(id('width-inherited')).toBeVisible();
    await expect(id('width-32')).toHaveCount(0);
    await id('width-new-core').click();
    await expect(id('design-base')).toHaveValue('');
    await expect(id('width-64')).toHaveAttribute('aria-pressed', 'true');
    await expect(id('core-width')).toContainText(lang === 'ru' ? 'за чип' : 'per chip');
    await id('width-32').click();
    await expect(id('width-32')).toHaveAttribute('aria-pressed', 'true');
    await id('design-name').fill('Narrow');
    await id('design-start').click();
    await expect(id('tab-progress')).toContainText('2');
    const project = await page.evaluate(() => (window as unknown as {__ctTest: Bridge}).__ctTest.state().projects.at(-1));
    expect(project.spec.compact32).toBe(true);
    expect(project.spec.arch).not.toContain('x64');
    await stepDays(page, project.days + 5);
    await id('tab-products').click();
    await id('product-' + project.id).locator('button.text-blue').click();
    const dialog = page.locator('dialog[open]');
    await dialog.getByText(lang === 'ru' ? 'Даташит' : 'Datasheet', { exact: true }).click();
    await expect(dialog).toContainText(lang === 'ru' ? '32 бита' : '32-bit');
  });
}
