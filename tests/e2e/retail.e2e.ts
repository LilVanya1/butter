import { readFileSync } from 'node:fs';
import { type Bridge, expect, openSave, test } from './guard';

for (const lang of ['ru','en'] as const) {
  test('a stockout keeps demand but earns no retail sales in '+lang, async ({page}) => {
    const save = JSON.parse(readFileSync(new URL('../fixtures/save-0.0.5b-lines-1985.json',import.meta.url),'utf8'));
    for (const p of save.state.products) {
      p.dayUnits = p.id === 8 ? 8 : 0;
      p.avgSales = p.id === 9 ? 950 : 1;
      p.stock = 0;
      if (p.id === 7) delete p.dayUnits;
    }
    await page.setViewportSize({width:1280,height:800});
    await openSave(page,JSON.stringify(save));
    await page.evaluate(l=>(window as unknown as {__ctTest:Bridge}).__ctTest.setLang(l),lang);
    const id=(key:string)=>page.getByTestId(key);
    await id('tab-overview').click();
    await expect(id('retail-leader')).toHaveText('ATARRI-8');
    await id('tab-products').click();
    await expect(id('retail-9')).toHaveText('0 / 950');
    await expect(id('retail-7')).toHaveText('— / 1');
    await id('tab-factory').click();
    await expect(id('sold-9')).toHaveText('0');
    await expect(id('demand-9')).toHaveText('950');
    await expect(id('sold-7')).toHaveText('—');
  });
}
