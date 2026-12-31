import { readFileSync } from 'node:fs';
import { expect, test } from './guard';

const host = 'http://localhost:9001/';
const game = 'http://127.0.0.1:9002/nested/ChipTycoon.html';

test('production HTML starts in a cross-site frame, restores a slot and handles denied storage', async ({ page }) => {
  const html = readFileSync(new URL('../../ChipTycoon.html', import.meta.url), 'utf8');
  const unexpected: string[] = [];
  const workers: string[] = [];
  page.on('worker', worker => workers.push(worker.url()));
  await page.route('**/*', route => {
    const url = route.request().url();
    if (url === host) return route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><link rel="icon" href="data:,"><iframe width="1440" height="900"
        sandbox="allow-scripts allow-same-origin allow-downloads" src="${game}"></iframe>`,
    });
    if (url === game) return route.fulfill({ contentType: 'text/html', body: html });
    if (/^(blob|data):/.test(url)) return route.continue();
    unexpected.push(url);
    return route.abort();
  });
  const frame = page.frameLocator('iframe');
  const id = (key: string) => frame.getByTestId(key);
  await page.goto(host);
  await expect(id('menu-new')).toContainText('New Game');
  await id('menu-new').click();
  await frame.locator('#n-name').fill('Meridian');
  await id('new-start').click();
  await id('btn-save').click();
  await expect.poll(() => workers.some(url => /^(blob|data):/.test(url))).toBe(true);
  await page.reload();
  await id('menu-load').click();
  await id('load-slot-1').click();
  await expect(frame.locator('header')).toContainText('Meridian');

  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Storage denied', 'SecurityError'); },
    });
  });
  await page.reload();
  await id('menu-new').click();
  await id('new-start').click();
  await id('btn-save').click();
  await expect(id('toasts')).toContainText('Browser storage unavailable');
  await id('tab-market').click();
  await expect(id('main')).toBeVisible();
  expect(unexpected).toEqual([]);
});
