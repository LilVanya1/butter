import { newGame, serialize, fmtMoney, quoteFoundry } from '../../src/sim';
import { type Bridge, expect, openSave, test } from './guard';
import { quoteExpansion } from '../../src/sim/factory/estimate';

for (const lang of ['ru', 'en'] as const) {
  test(`costs and downtime for 180 → 130 nm, then actual expansion (${lang})`, async ({ page }) => {
    const S = newGame({ seed: 8919 });
    S.day = 29 * 365;
    S.researched.node['180nm'] = true;
    S.company.cash = 100e6;
    const quote = quoteExpansion(S, 4);
    await page.setViewportSize(lang === 'ru' ? { width: 1440, height: 900 } : { width: 1280, height: 800 });
    await openSave(page, serialize(S));
    await page.evaluate(l => (window as unknown as { __ctTest: Bridge }).__ctTest.setLang(l), lang);
    const id = (name: string) => page.getByTestId(name);
    const cash = () => page.evaluate(() => (window as unknown as { __ctTest: Bridge }).__ctTest.state().company.cash);
    await id('tab-factory').click();
    await id('fab-add').fill('4');
    await id('fab-breakdown').click();
    await expect(id('fab-next')).toContainText('270');
    await expect(id('fab-next')).toContainText('360');
    await expect(id('fab-next')).toContainText('$35.16M');
    await expect(id('fab-purchase')).toContainText(fmtMoney(quote.total));
    expect(await id('fab-costs').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    if (process.env.CT_FAB_PREVIEW) await page.screenshot({ path: `tmp/estimate-${lang}.png` });
    await id('fab-purchase').click();
    await id('confirm-no').click();
    expect(await cash()).toBe(S.company.cash);
    await id('fab-purchase').click();
    await id('confirm-yes').click();
    expect(await cash()).toBeCloseTo(quote.cashAfter, 4);
    expect(await page.evaluate(() => (window as unknown as { __ctTest: Bridge }).__ctTest.state().fab.lines)).toBe(8);
  });

  test(`factory quote, partner switch and confirmations (${lang})`, async ({ page }) => {
    const S = newGame({ seed: 8919 });
    S.day = 54 * 365;
    S.fab.lines = 286;
    S.company.cash = 2e9;
    S.researched.node['2nm'] = true;
    await page.setViewportSize(lang === 'ru' ? { width: 1280, height: 800 } : { width: 1440, height: 900 });
    await openSave(page, serialize(S));
    await page.evaluate(l => (window as unknown as { __ctTest: Bridge }).__ctTest.setLang(l), lang);
    const id = (name: string) => page.getByTestId(name);
    const state = () => page.evaluate(() => {
      const s = (window as unknown as { __ctTest: Bridge }).__ctTest.state();
      return { cash: s.company.cash, lines: s.fab.lines, q: s.foundry.quotaLines, log: s.log.length };
    });
    await id('tab-factory').click();
    const before = await state();
    for (const button of ['biz-fabless', 'btn-spinoff-fabs']) {
      await id(button).click();
      await id('confirm-no').click();
      expect(await state()).toEqual(before);
    }
    await id('btn-spinoff-fabs').click();
    await id('confirm-yes').click();
    await expect(id('foundry-quota')).toHaveValue('280');
    await id('foundry-partner').selectOption('umc_like');
    await id('confirm-no').click();
    await expect(id('foundry-partner')).toHaveValue('glo_like');
    await id('foundry-partner').selectOption('umc_like');
    await id('confirm-yes').click();
    await expect(id('foundry-quota')).toHaveValue('0');
    await expect(id('quota-quote')).toContainText('+6');
    const cash = (await state()).cash;
    await id('foundry-quota').fill('400');
    const expected = quoteFoundry(S, 200);
    await expect(id('btn-order-foundry')).toContainText(fmtMoney(expected.deposit));
    await expect(id('quota-quote')).toContainText('200');
    await id('btn-order-foundry').click();
    await expect(id('foundry-quota')).toHaveValue('200');
    expect(await state()).toMatchObject({ cash: cash - expected.deposit, lines: 0, q: 200 });
    await id('btn-order-foundry').click();
    expect((await state()).cash).toBe(cash - expected.deposit);
    expect(await id('main').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    if (process.env.CT_FAB_PREVIEW) await page.screenshot({ path: `tmp/reservation-${lang}.png` });
    await id('tab-finance').click();
    await id('relief').locator('summary').click();
    await expect(id('spare-sale')).toHaveCount(0);
    await expect(id('relief')).not.toContainText(lang === 'ru' ? 'По сегодняшней загрузке' : 'lines spare');
  });
}
