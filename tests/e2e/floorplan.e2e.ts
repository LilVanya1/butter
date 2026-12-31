import { readFileSync } from 'node:fs';
import { newGame, serialize } from '../../src/sim';
import { expect, HTML_TEST, openSave, stepDays, test, type Bridge, selectRussian } from './guard';

test('narrow execution blocks keep their names and thermal values on a 32-core MCM', async ({ page }) => {
  const fixture = JSON.parse(readFileSync(new URL('../fixtures/save-0.0.5b-lines-1985.json', import.meta.url), 'utf8'));
  const p = fixture.state.products.at(-1);
  Object.assign(p.spec, {
    node: '2nm', trans: 'GAA', pkg: 'MCM', area: 60, cores: 32, smt: true, l1: 64, l2: 256, l3: 32768,
    arch: ['bp', 'ss', 'ooo', 'simd', 'mc', 'smt', 'x64', 'soc', 'het'], fpu: true, igpu: true, npu: true,
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await openSave(page, JSON.stringify(fixture));
  const id = (key: string) => page.getByTestId(key);
  await id('tab-products').click();
  await id('product-' + p.id).locator('button.text-blue').click();
  await page.locator('dialog[open]').getByText('Кристалл', { exact: true }).click();
  for (const mode of ['blocks', 'heat']) {
    await id('map-' + mode).click();
    for (const name of ['ALU1', 'ALU2', 'ALU3', 'ALU4']) {
      const block = id('die-map').locator('[data-macro="' + name + '"]');
      await expect(block.locator('text').first()).toContainText(name);
      if (mode === 'heat') await expect(block.locator('text').last()).toContainText('°');
      expect(await block.evaluate(g => {
        const bounds = g.querySelector('rect')!.getBoundingClientRect();
        return [...g.querySelectorAll('text')].every(el => {
          const r = el.getBoundingClientRect();
          return r.left >= bounds.left && r.right <= bounds.right && r.top >= bounds.top && r.bottom <= bounds.bottom;
        });
      })).toBe(true);
    }
  }
  await id('map-labels').uncheck();
  await expect(id('die-map').locator('text')).toHaveCount(0);
});

test('filtering nets preserves tracks and fractional fab use adds up after launch', async ({ page }) => {
  const game = newGame({ seed: 8919, difficulty: 'normal', trait: 'physicist', histRivals: true, dynamicMarket: true });
  await openSave(page, serialize(game));
  const id = (key: string) => page.getByTestId(key);
  for (const key of ['tab-design', 'floorplan-open', 'map-links']) {
    await id(key).click();
  }
  const nets = () => id('die-map').locator('[data-net]').evaluateAll(nodes =>
    nodes.map(n => [n.getAttribute('data-net'), n.querySelector('path')?.getAttribute('d')]));
  const before = await nets();
  expect(before).toHaveLength(3);
  await id('part-REG').click();
  expect(await nets()).toEqual(before.filter(([key]) => key?.includes('REG')));
  await id('part-CTRL').click();
  await id('layout-apply').click();
  await id('design-start').click();
  const days = await page.evaluate(() => (window as unknown as {__ctTest: Bridge}).__ctTest.state().projects.at(-1).days);
  await stepDays(page, days + 35);
  await id('tab-products').click();
  const counts = (await id('line-pool-text').textContent())?.match(/\d+(?:[.,]\d+)?/g)?.map(s => Number(s.replace(',', '.')));
  expect(counts).toEqual([0, 1.5, 2.5, 4]);
});

test('move a macro, undo, discard and ship the applied layout', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(HTML_TEST);
  const id = (key: string) => page.getByTestId(key);
  await expect(page).toHaveTitle('Chip Tycoon 0.1.0');
  await expect(page.getByText('v0.1.0', { exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(id('menu-new')).toContainText('New Game');
  await selectRussian(page);
  for (const key of ['menu-new', 'new-start', 'tab-design']) await id(key).click();
  const draftTemp = await id('design-heat').textContent() ?? '';
  await id('floorplan-open').click();
  const chip = await id('die-temp').textContent() ?? '';
  expect(Math.round(Number.parseFloat(chip)) + ' °C').toEqual(draftTemp);
  const alu = id('die-map').locator('[data-macro="ALU"]');
  const area = (await id('part-ALU').locator('span.num').textContent()) + ' mm²';
  await expect(alu.locator('text').last()).toHaveText(area);
  await expect(id('die-map').locator('pattern')).toHaveCount(0);
  await id('map-heat').click();
  await expect(id('part-ALU')).toContainText(chip);
  await expect(id('part-REG')).toContainText('°C');
  await expect(alu.locator('text').last()).toHaveText(chip.replace(' ', ''));
  await id('microscope').click();
  await expect(id('die-map').locator('text')).toHaveCount(0);
  await expect(id('part-ALU')).not.toContainText('°C');
  await id('microscope').click();
  await expect(id('part-ALU')).toContainText(chip);
  await id('map-blocks').click();
  await expect(id('layout-profile')).toHaveCount(0);
  const order = () => id('die-map').locator('[data-macro]').evaluateAll(els => els.map(e => e.getAttribute('data-macro')));
  const base = ['ALU', 'CTRL', 'REG'];
  const swapped = ['CTRL', 'ALU', 'REG'];
  expect(await order()).toEqual(base);
  await page.locator('[data-macro="ALU"]').dragTo(page.locator('[data-macro="CTRL"]'));
  expect(await order()).toEqual(swapped);
  await expect(alu.locator('text').last()).toHaveText(area);
  await page.getByText('Отменить ход', { exact: true }).click();
  expect(await order()).toEqual(base);
  await page.getByText('Повторить', { exact: true }).click();
  expect(await order()).toEqual(swapped);
  await page.keyboard.press('Escape');
  await id('floorplan-open').click();
  expect(await order()).toEqual(base);
  await id('part-ALU').click();
  await id('part-CTRL').click();
  await id('layout-apply').click();
  await expect(id('floorplan-open')).toContainText('Своя схема');
  await id('design-start').click();
  await expect(id('tab-progress')).toContainText('1');
  const project = await page.evaluate(() => (window as unknown as {__ctTest: Bridge}).__ctTest.state().projects.at(-1));
  expect(project.spec.layout.order).toEqual(swapped);
  await stepDays(page, project.days + 5);
  await id('tab-products').click();
  await id('product-' + project.id).locator('button.text-blue').click();
  await page.locator('dialog[open]').getByText('Кристалл', { exact: true }).click();
  expect(await order()).toEqual(swapped);
  await expect(id('die-temp')).toHaveText(chip);
  await id('map-heat').click();
  await expect(id('die-map').locator('text').first()).toBeVisible();
  await expect(id('layout-apply')).toHaveCount(0);
});

test('English layout editor fits a laptop and exposes profiles after research', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const fixture = JSON.parse(readFileSync(new URL('../fixtures/save-0.0.5b-lines-1985.json', import.meta.url), 'utf8'));
  fixture.state.researched.arch.ss = true;
  await openSave(page, JSON.stringify(fixture));
  await page.evaluate(() => (window as unknown as {__ctTest: Bridge}).__ctTest.setLang('en'));
  const id = (key: string) => page.getByTestId(key);
  await id('tab-design').click();
  await id('design-base').selectOption('');
  await id('floorplan-open').click();
  const captions = id('die-map').locator('text');
  await expect(captions.first()).toBeVisible();
  await id('map-labels').uncheck();
  await expect(captions).toHaveCount(0);
  await id('die-lens').click();
  await page.locator('[data-macro="CTRL"]').hover();
  await expect(id('die-glass').locator('use')).toHaveAttribute('transform', /scale\(3\)/);
  await id('die-lens').click();
  await expect(id('die-glass')).toHaveCount(0);
  await id('part-CTRL').hover();
  await expect(id('floorplan-dialog')).toContainText('Control');
  const before = await id('die-temp').textContent() ?? '';
  await id('layout-profile').selectOption('thermal');
  await expect(id('die-temp')).toHaveText(before);
  await expect(id('metric-heat')).toContainText('°C');
  await id('map-heat').click();
  await expect(captions).toHaveCount(0);
  await id('map-links').click();
  await expect(captions).toHaveCount(0);
  await id('map-labels').check();
  await expect(captions.first()).toBeVisible();
  await expect(id('layout-apply')).toBeInViewport({ ratio: 1 });
  expect(await id('floorplan-dialog').evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
});
