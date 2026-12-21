import { readFileSync } from 'node:fs';
import { expect,openSave,test } from './guard';

const fixture = readFileSync(new URL('../fixtures/save-0.0.5b-lines-1985.json',import.meta.url),'utf8');

test('2030 synthetic portfolio renders one page, searches all pages and opens models', async ({page})=>{
  const save=JSON.parse(fixture);
  const state=save.state;
  state.day=(Date.UTC(2030,0,1)-Date.UTC(1971,0,1))/86400000;
  const source=state.products[0];
  for(let i=0;i<500;i++){
    const name='X-'+String(i).padStart(3,'0');
    state.products.push({...source,id:100000+i,name,brand:'Lab '+Math.floor(i/10),spec:{...source.spec,name}});
  }
  state.nextId=100500;
  await openSave(page,JSON.stringify(save));
  const times:number[]=[];
  for(let i=0;i<3;i++){
    await page.getByTestId('tab-overview').click();
    const start=performance.now();
    await page.getByTestId('tab-products').click();
    await expect(page.locator('section[data-testid^="product-"]')).toHaveCount(100);
    await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    times.push(Math.round(performance.now()-start));
  }
  console.log('2030 products',state.products.length,'click to two frames ms',times);
  await page.getByRole('searchbox').fill('X-000');
  await expect(page.getByTestId('product-100000')).toBeVisible();
  await page.getByTestId('product-100000').locator('button.text-blue').click();
  await expect(page.locator('dialog')).toContainText('X-000');
  await page.keyboard.press('Escape');
});

test('release settings and slot labels persist across reloads',async ({page})=>{
  await openSave(page,fixture);
  await page.getByTestId('btn-settings').click();
  await page.getByLabel('Масштаб').selectOption('110');
  await page.getByLabel('Уменьшить движение').check();
  await page.getByTestId('settings-close').click();
  await page.getByTestId('btn-saves').click();
  const slot=page.getByLabel('Имя слота 1',{exact:true});
  await slot.fill('Резерв');
  await slot.blur();
  await page.reload();
  await page.getByTestId('menu-load').click();
  await expect(slot).toHaveValue('Резерв');
  await expect(page.locator('html')).toHaveClass(/reduce-motion/);
  await expect(page.locator('html')).toHaveCSS('zoom','1.1');
});

test('legacy model can be binned, scheduled and inspected on both sides',async ({page})=>{
  await openSave(page,fixture);
  await page.getByTestId('tab-products').click();
  await page.getByTestId('product-5').locator('button.text-blue').click();
  const dialog=page.locator('dialog');
  await dialog.getByText('Вид снизу').click();
  await expect(dialog.getByText('Вид сверху')).toBeVisible();
  await dialog.locator('footer').getByText(/Градации/).click();
  await dialog.getByLabel('MHz').fill('1.5');
  await dialog.getByText('Добавить градацию').click();
  await expect(dialog.locator('details')).toContainText('NOVA-5-1.5');
  const date = dialog.getByLabel('Дата',{exact:true});
  await expect(dialog.getByText(/Итоговая оценка — 2030-01-01/)).toBeVisible();
  await date.fill('2030-01-01');
  await expect(dialog.getByText('Только при продолжении игры',{exact:true})).toHaveCount(0);
  await date.fill('2030-01-02');
  await expect(dialog.getByText('Только при продолжении игры',{exact:true})).toBeVisible();
  await date.fill('1980-04-01');
  await dialog.getByText('Назначить цену').click();
  await dialog.getByText('Запланировать снятие').click();
  await expect(dialog.getByLabel('Удалить точку')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await page.getByTestId('tab-overview').click();
  await expect(page.getByText('Требует внимания',{exact:true})).toBeVisible();
});
