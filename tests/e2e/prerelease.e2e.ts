import { type Bridge, expect, HTML_TEST, stepDays, test, selectRussian } from './guard';

test('new campaign, guided launch, interactive review and sound preferences',async({page})=>{
  await page.goto(HTML_TEST);
  await selectRussian(page);
  const id=(name:string)=>page.getByTestId(name);
  await id('menu-new').click();
  await expect(page.locator('#n-dynamic')).toBeChecked();
  await id('new-diff-easy').click();
  await id('new-start').click();
  const coach=id('coach');
  await coach.getByRole('button').first().click();
  await id('design-start').click();
  await id('tab-overview').click();
  await expect(coach).toContainText('Цель достигнута');
  await coach.getByRole('button').nth(1).click();
  await stepDays(page,400);
  if(await id('cash-alert').isVisible()) await id('cash-alert-continue').click();
  await expect(coach).toContainText('Цель достигнута');
  const review=id('review');
  await review.locator('summary').click();
  await review.getByRole('combobox').selectOption('6');
  const bars=review.locator('.profit-chart button');
  await expect(bars).toHaveCount(6);
  await bars.first().click();
  await expect(bars.first()).toHaveAttribute('aria-pressed','true');
  await page.evaluate(()=>(window as unknown as {__ctTest:Bridge}).__ctTest.setLang('en'));
  await expect(review).toContainText('Monthly review');
  for(const width of [1024,1440]){
    await page.setViewportSize({width,height:800});
    expect(await review.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await id('btn-settings').click();
  await id('sound-toggle').check();
  await id('settings-close').click();
  await page.reload();
  await id('menu-settings').click();
  await expect(id('sound-toggle')).toBeChecked();
});
