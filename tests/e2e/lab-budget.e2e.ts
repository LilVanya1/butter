import { dispatch, newGame, serialize, step } from '../../src/sim';
import { type Bridge, expect, openSave, stepDays, test } from './guard';

for (const lang of ['en', 'ru'] as const) {
  const manual = lang === 'en';
  test(`separate SDK from lab funding with ${manual ? 'ion and zero engineers' : 'idle auto-hiring'} (${lang})`, async ({ page }) => {
    await page.setViewportSize(manual ? { width: 1280, height: 800 } : { width: 1440, height: 900 });
    const start = () => {
      const S = newGame({ seed: 12345, difficulty: 'normal', dynamicMarket: true, histRivals: true });
      if (manual) {
        expect(dispatch(S, { t: 'research', cat: 'proc', id: 'ion' }).ok).toBe(true);
        expect(dispatch(S, { t: 'staff', v: 0 }).ok).toBe(true);
        expect(dispatch(S, { t: 'rdBudget', v: 20_000 }).ok).toBe(true);
      }
      return S;
    };
    const control = start();
    const S = start();
    expect(dispatch(S, { t: 'sdkBudget', v: 2_500_000 }).ok).toBe(true);
    // On March 1 the February bill is closed and March's SDK charge has just posted.
    step(control, 59);
    step(S, 59);
    expect(control.company.cash - S.company.cash).toBeCloseTo(5_000_000, 2);
    const feb = S.months[1].detail!.expense;
    expect(feb.lab).toBeCloseTo(manual ? 20_000 * 28 / 30 : 0, 2);
    expect(feb.sdk).toBe(2_500_000);
    expect(control.months[1].detail!.expense.lab).toBeCloseTo(feb.lab, 2);

    await openSave(page, serialize(S));
    await page.evaluate(l => (window as unknown as { __ctTest: Bridge }).__ctTest.setLang(l), lang);
    const id = (key: string) => page.getByTestId(key);
    await id('tab-finance').click();
    const totals = id('expense-totals');
    const sdk = totals.getByText(lang === 'en' ? 'SDK & compiler' : 'SDK и компилятор', { exact: true });
    await expect(sdk.locator('..')).toContainText('$2.50M');
    const lab = totals.getByText(lang === 'en' ? 'Lab equipment' : 'Оборудование лаборатории', { exact: true });
    if (manual) await expect(lab.locator('..')).toContainText('$39.3K');
    else await expect(lab).toHaveCount(0);

    await id('tab-research').click();
    await expect(id('sdk-recurring')).toContainText('$2.50M');
    if (manual) await expect(id('idle-lab')).toContainText('$667');
    await id('stop-sdk-budget').click();
    await expect(id('sdk-recurring')).toHaveCount(0);
    await stepDays(page, 31);
    const result = await page.evaluate(() => {
      const s = (window as unknown as { __ctTest: Bridge }).__ctTest.state();
      return { sdk: s.platform.sdkBudget, lab: s.company.rdBudget, march: s.months[2].detail.expense.sdk, april: s.month.expense.sdk ?? 0 };
    });
    expect(result).toEqual({ sdk: 0, lab: manual ? 20_000 : 0, march: 2_500_000, april: 0 });
  });
}
