// Deep UI checks on the test build: every form control round-trips through the engine and survives a tick,
// per-tab visual baselines (two resolutions, ru/en) and an axe accessibility smoke. Console guard is automatic.
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { expect, HTML_TEST, openSave, stepDays, test, type Bridge } from './guard';

const SAVE = readFileSync(new URL('../fixtures/save-0.0.5b-lines-1985.json', import.meta.url), 'utf8');
const TABS = ['overview', 'research', 'design', 'progress', 'products', 'contracts', 'market', 'marketing', 'factory', 'finance', 'news', 'catalog'] as const;
const CONTROLS = 'main input:not([type=file]):not([type=hidden]):not([disabled]):not([readonly]), main select:not([disabled])';

test('every input/select on every tab: edit → value sticks after the engine ticks, no errors', async ({ page }) => {
  test.setTimeout(240_000);
  await openSave(page, SAVE);
  let touched = 0;
  const reverted: string[] = [];
  for (const tab of TABS) {
    await page.getByTestId(`tab-${tab}`).click();
    const n = await page.locator(CONTROLS).count();
    for (let i = 0; i < n; i++) {
      const el = page.locator(CONTROLS).nth(i);
      if (!(await el.isVisible().catch(() => false))) continue;
      const info = await el.evaluate((e) => {
        const x = e as HTMLInputElement;
        return { tag: e.tagName, type: x.type, value: x.value, min: x.min, max: x.max, step: x.step, id: e.getAttribute('data-testid') || e.getAttribute('aria-label') || e.outerHTML.slice(0, 80), checked: x.checked, opts: e.tagName === 'SELECT' ? [...(e as HTMLSelectElement).options].filter((o) => !o.disabled).map((o) => o.value) : [] };
      });
      if (info.tag === 'SELECT') {
        const other = info.opts.find((o) => o !== info.value);
        if (!other) continue;
        await el.selectOption(other);
      } else if (info.type === 'checkbox') {
        await el.click();
      } else if (info.type === 'number' || info.type === 'range') {
        const lo = info.min === '' ? 0 : +info.min;
        const hi = info.max === '' ? Math.max(1, +info.value * 2 + 1) : +info.max;
        if (!(hi > lo)) continue;
        const st = info.step && info.step !== 'any' ? +info.step : 1;
        let v = Math.round((lo + (hi - lo) * 0.37) / st) * st;
        if (String(v) === info.value) v = Math.min(hi, v + st);
        await el.fill(String(+v.toFixed(6)));
        await el.press('Tab');
      } else if (info.type === 'text' || info.type === 'search' || info.type === '') {
        await el.fill('ZX9');
        await el.press('Tab');
      } else continue;
      touched++;
      // a dialog may have opened (e.g. confirm); close it and move on
      if (await page.locator('[role=dialog]').count()) { await page.keyboard.press('Escape'); }
      const after = await el.evaluate((e) => ((e as HTMLInputElement).type === 'checkbox' ? String((e as HTMLInputElement).checked) : (e as HTMLInputElement).value)).catch(() => null);
      if (after === null || (await page.locator(CONTROLS).count()) !== n) continue; // layout changed by the edit itself
      await stepDays(page, 2);
      const later = await el.evaluate((e) => ((e as HTMLInputElement).type === 'checkbox' ? String((e as HTMLInputElement).checked) : (e as HTMLInputElement).value)).catch(() => null);
      if (later !== null && later !== after && info.type !== 'range') reverted.push(`${tab}: ${info.id} ${after} → ${later}`);
    }
    expect(await page.evaluate(() => (window as unknown as { __ctTest: Bridge }).__ctTest.state()?.gameOver ?? null)).toBeFalsy();
  }
  console.log('ROUNDTRIP touched', touched, 'reverted', reverted.length);
  expect(touched).toBeGreaterThan(15);
  expect(reverted, 'controls snapped back after a tick').toEqual([]);
});

test('found bug: ticker shows the newest line and follows a ru → en switch', async ({ page }) => {
  await openSave(page, SAVE);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  const dd = (s: string) => { const m = s.match(/(\d{4})\/(\d+)\/(\d+)/); return m ? `${+m[1]}/${+m[2]}/${+m[3]}` : ''; };
  const atLoad = dd((await page.getByTestId('ticker').textContent()) || '');
  expect(atLoad).not.toBe('1979/6/26'); // the oldest of the restored lines (found bug)
  await stepDays(page, 120);
  const header = (await page.locator('header').textContent()) || '';
  const lines = page.getByTestId('ticker');
  const d = (s: string) => { const m = s.match(/(\d{4})\/(\d+)\/(\d+)/); return m ? +m[1] * 400 + +m[2] * 32 + +m[3] : 0; };
  const shown = d((await lines.textContent()) || '');
  expect(shown).toBeGreaterThan(d(header) - 70); // the newest news, not the oldest of the 40 kept
  await page.evaluate(() => (window as unknown as { __ctTest: Bridge }).__ctTest.setLang('en'));
  await page.getByTestId('log-toggle').click();
  expect((await lines.textContent()) || '').not.toMatch(/[а-яё]{3,}/i);
});

for (const [w, h] of [[1600, 1000], [1280, 800]] as const) {
  for (const lang of ['ru', 'en'] as const) {
    test(`layout ${w}x${h} ${lang}: nothing sticks out of its card or the window on any tab`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await openSave(page, SAVE);
      await page.evaluate((l) => (window as unknown as { __ctTest: Bridge }).__ctTest.setLang(l), lang);
      const bad: string[] = [];
      for (const tab of TABS) {
        await page.getByTestId(`tab-${tab}`).click();
        const out = await page.evaluate(() => {
          const res: string[] = [];
          const main = document.querySelector('[data-testid=main]') || document.querySelector('main');
          if (!main) return res;
          for (const el of main.querySelectorAll<HTMLElement>('button, input, select, span, b, a, svg, canvas')) {
            const r = el.getBoundingClientRect();
            if (!r.width || !r.height) continue;
            const card = el.closest('section, .card, [class*="rounded-[10px]"], [class*="rounded-xl"]') as HTMLElement | null;
            if (!card) continue;
            const c = card.getBoundingClientRect();
            let clip = false;
            for (let a = el.parentElement; a && a !== card.parentElement; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll') { clip = true; break; } }
            if (clip) continue;
            if (r.right > c.right + 2 || r.right > window.innerWidth + 1) res.push(`${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}" +${Math.round(r.right - Math.min(c.right, window.innerWidth))}px`);
          }
          // a single word wider than its box is broken in the middle («ПРОИЗВОДИТЕЛЬНОС / ТЬ»)
          for (const el of main.querySelectorAll<HTMLElement>('.kpi .caps, .kpi b, h3, h4, th')) {
            const box = el.clientWidth;
            if (!box) continue;
            const cs = getComputedStyle(el);
            const probe = document.createElement('span');
            probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${cs.font};letter-spacing:${cs.letterSpacing};text-transform:${cs.textTransform}`;
            document.body.appendChild(probe);
            for (const w of (el.textContent || '').split(/[\s/]+/)) {
              if (w.length < 6) continue;
              probe.textContent = w;
              if (probe.getBoundingClientRect().width > box + 1) { res.push(`broken word "${w}" in ${box}px`); break; }
            }
            probe.remove();
          }
          return res.slice(0, 8);
        });
        out.forEach((x) => bad.push(`${tab}: ${x}`));
      }
      expect(bad, 'overflowing elements').toEqual([]);
    });
  }

  for (const lang of ['ru', 'en'] as const) {
    test(`@visual tabs ${w}x${h} ${lang}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: w, height: h });
      await openSave(page, SAVE);
      await page.evaluate((l) => (window as unknown as { __ctTest: Bridge }).__ctTest.setLang(l), lang);
      await expect(page.getByTestId('toasts').locator('> div')).toHaveCount(0, { timeout: 10_000 }); // the load / pause toast (2.8 s) must not land in a baseline
      for (const tab of TABS) {
        await page.getByTestId(`tab-${tab}`).click();
        await page.waitForTimeout(150);
        await expect(page).toHaveScreenshot(`${tab}-${w}-${lang}.png`, { animations: 'disabled', caret: 'hide', maxDiffPixelRatio: 0.01, fullPage: false });
      }
    });
  }
}

test('axe: no critical/serious accessibility violations on menu, new game and every tab', async ({ page }, info) => {
  test.setTimeout(120_000);
  const report: Record<string, string[]> = {};
  let critical = 0;
  const scan = async (name: string) => {
    const r = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze();
    const bad = r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    report[name] = bad.map((v) => `${v.impact} ${v.id} ×${v.nodes.length} ${v.nodes.slice(0, 4).map((n) => n.html.slice(0, 110)).join(' | ')}`);
    critical += bad.reduce((a, v) => a + v.nodes.length, 0);
  };
  await page.goto(HTML_TEST);
  await scan('menu');
  await page.getByTestId('menu-new').click();
  await scan('new-game');
  await openSave(page, SAVE);
  for (const tab of TABS) {
    await page.getByTestId(`tab-${tab}`).click();
    await scan(tab);
  }
  await info.attach('axe.json', { body: JSON.stringify(report, null, 1), contentType: 'application/json' });
  console.log('AXE', JSON.stringify(report));
  expect(critical, JSON.stringify(report)).toBe(0);
});

for (const width of [1280,1600]) for (const lang of ['ru','en'] as const) {
  test('@visual product packages '+width+' '+lang,async ({page})=>{
    await page.setViewportSize({width,height:width===1280?800:1000});
    const save=JSON.parse(SAVE);
    // Keep the product identity fixed so each snapshot isolates package styling.
    const models=save.state.products as {id:number;launch:number;spec:{pkg:string}}[];
    for(const [index,pkg,year] of [[4,'DIP',1975],[5,'PGA',1989],[6,'BGA',2011],[7,'LGA',2015]] as const){
      models[index].spec.pkg=pkg;
      models[index].launch=(Date.UTC(year,0,1)-Date.UTC(1971,0,1))/86400000;
    }
    save.state.day=(Date.UTC(2016,0,1)-Date.UTC(1971,0,1))/86400000;
    await openSave(page,JSON.stringify(save));
    await page.evaluate(l=>(window as unknown as {__ctTest:Bridge}).__ctTest.setLang(l),lang);
    await page.getByTestId('tab-products').click();
    for(const model of models.slice(4,8)){
      await page.getByTestId('product-'+model.id).locator('button.text-blue').click();
      await expect(page.locator('dialog')).toHaveScreenshot('package-'+model.spec.pkg+'-'+width+'-'+lang+'.png',{animations:'disabled'});
      await page.keyboard.press('Escape');
    }
  });
}
