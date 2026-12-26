import { newGame, serialize } from '../../src/sim';
import { type Bridge, expect, openSave, test } from './guard';

for (const lang of ['ru', 'en'] as const) {
  test(`preview a line purchase and cancel a high-cost research shortcut in ${lang}`, async ({ page }) => {
    await page.setViewportSize(lang === 'ru' ? { width: 1440, height: 900 } : { width: 1280, height: 800 });
    const S = newGame({ seed: 8919, difficulty: 'normal', dynamicMarket: true });
    const id = (key: string) => page.getByTestId(key);
    const preview = id('cash-preview');
    const load = async () => {
      await openSave(page, serialize(S));
      await page.evaluate(l => (window as unknown as {__ctTest: Bridge}).__ctTest.setLang(l), lang);
    };
    const state = () => page.evaluate(() => {
      const game = (window as unknown as {__ctTest: Bridge}).__ctTest.state();
      return { cash: game.company.cash, lines: game.fab.lines, jobs: game.researching.length, log: game.log.length };
    });
    await load();
    await id('tab-research').click();
    const before = await state();
    await id('tech-node-6um').dblclick();
    await expect(id('confirm-no')).toBeVisible();
    await expect(page.getByText(lang === 'ru' ? /Начать исследование «/ : /Start researching “/)).toContainText('90');
    await id('confirm-no').click();
    expect(await state()).toEqual(before);
    await expect(preview.locator('tbody tr')).toHaveCount(2);
    await expect(preview).toContainText(lang === 'ru' ? 'Полная смета' : 'Full estimate');
    await id('tech-node-6um').dblclick();
    await id('confirm-yes').click();
    expect(await state()).toEqual({ ...before, jobs: 1, log: before.log + 1 });
    await expect(preview).toHaveCount(0);

    S.company.cash = 940000;
    await load();
    await id('tab-factory').click();
    const limited = await state();
    await id('fab-add').fill('1');
    await preview.locator('summary').click();
    await expect(preview).toContainText(lang === 'ru' ? 'через 3 дн.' : 'in 3 days');
    await expect(preview.locator('tbody tr')).toHaveCount(2);
    await id('fab-purchase').click();
    await id('confirm-no').click();
    expect(await state()).toEqual(limited);
    await id('fab-add').fill('0');
    await expect(preview).toHaveCount(0);
    await expect(id('fab-purchase')).toBeDisabled();
  });
}
