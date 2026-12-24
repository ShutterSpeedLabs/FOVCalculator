/* Range calculator: every control, validation, export and URL state (cases C-…). */
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { runArea } from '../lib/runner.mjs';
import { watchErrors } from '../lib/helpers.mjs';

const BASE_Q = '?res=640x480&pitch=12&fl=35&t=HumanHeight&mode=stanag&p=50&tsk=dri&mm=calculated&netd=0.05&atm=stanag-good&dt0=2&bg=288';
const km = (s) => { const n = parseFloat(String(s).replace(/[^\d.]/g, '')); return /\bm\b/.test(s) && !/km/.test(s) ? n / 1000 : n; };
const fovRows = (page) => page.locator('#result tbody tr');
const firstIfov = (page) => page.locator('#result tbody tr').first().locator('td').nth(5).textContent();
/** Range table cell text for row r, task column t (1-based after Target/Focal). */
const rangeCell = async (page, r, t) => page.locator('#ranges-content tbody tr').nth(r).locator('td').nth(t).textContent();
const select = (page, group, value) => page.locator(`#${group} button[data-value="${value}"]`).click();
/** Open the calculator (query optional) with every collapsed input section expanded. */
async function go(page, q = '') {
  await page.goto('./' + q);
  await page.evaluate(() => document.querySelectorAll('.console details').forEach((d) => { d.open = true; }));
}

runArea('calculator', {
  'C-01': async ({ page }) => {
    await go(page, BASE_Q);
    const values = await page.locator('#resolution-buttons button:not([data-value=custom])').evaluateAll((bs) => bs.map((b) => b.dataset.value));
    let prev = await page.locator('#result').textContent();
    for (const v of values.filter((x) => x !== '640x480')) {
      await select(page, 'resolution-buttons', v);
      await expect(page.locator(`#resolution-buttons button[data-value="${v}"]`)).toHaveClass(/selected/);
      await expect(page).toHaveURL(new RegExp('res=' + v));
      const now = await page.locator('#result').textContent();
      expect(now, v).not.toBe(prev);
      prev = now;
    }
  },
  'C-02': async ({ page }) => {
    await go(page, BASE_Q);
    const values = await page.locator('#pixel-pitch-buttons button:not([data-value=custom])').evaluateAll((bs) => bs.map((b) => b.dataset.value));
    for (const v of values.filter((x) => x !== '12')) {
      const before = await firstIfov(page);
      await select(page, 'pixel-pitch-buttons', v);
      await expect(page).toHaveURL(new RegExp('pitch=' + v.replace('.', '\\.')));
      expect(await firstIfov(page), 'IFOV at pitch ' + v).not.toBe(before);
    }
  },
  'C-03': async ({ page }) => {
    await go(page, BASE_Q);
    await select(page, 'resolution-buttons', 'custom');
    await page.locator('#custom-resolution').fill('abc');
    await expect(page.locator('#custom-resolution-error')).toBeVisible();
    await expect(page.locator('#result .warning')).toBeVisible();
    await page.locator('#custom-resolution').fill('800x600');
    await expect(page.locator('#custom-resolution-error')).toBeHidden();
    await expect(fovRows(page)).toHaveCount(1);
    await expect(page).toHaveURL(/res=800x600/);
  },
  'C-04': async ({ page }) => {
    await go(page, BASE_Q);
    await select(page, 'pixel-pitch-buttons', 'custom');
    for (const bad of ['0.01', '150']) {
      await page.locator('#custom-pixel-pitch').fill(bad);
      await expect(page.locator('#custom-pixel-pitch-error'), bad).toBeVisible();
    }
    await page.locator('#custom-pixel-pitch').fill('12 1/2');
    await expect(page.locator('#custom-pixel-pitch-error')).toBeHidden();
    await expect(page).toHaveURL(/pitch=12\.5/);
  },
  'C-05': async ({ page }) => {
    await go(page, BASE_Q);
    const chips = await page.locator('#focal-length-buttons .chip').count();
    await page.locator('#fl-all').click();
    await expect(fovRows(page)).toHaveCount(chips);
    await page.locator('#fl-none').click();
    await expect(page.locator('#result .warning')).toContainText(/lens/i);
  },
  'C-06': async ({ page }) => {
    await go(page, BASE_Q);
    await page.locator('#custom-focal-length').fill('35 1/2');
    await page.locator('#add-focal-length').click();
    const chip = page.locator('#focal-length-buttons .chip[data-value="35.5"]');
    await expect(chip).toHaveClass(/selected/);
    await expect(page.locator('#result')).toContainText('35.5 mm');
    await chip.locator('.remove').click();
    await expect(page.locator('#result')).not.toContainText('35.5 mm');
    // invalid focal length
    await page.locator('#custom-focal-length').fill('0');
    await page.locator('#add-focal-length').click();
    await expect(page.locator('#custom-focal-length-error')).toBeVisible();
  },
  'C-07': async ({ page }) => {
    await go(page, BASE_Q);
    const keys = await page.locator('#target-buttons .chip').evaluateAll((cs) => cs.map((c) => c.dataset.value));
    for (const k of keys.filter((x) => x !== 'HumanHeight' && x !== 'Custom')) {
      await page.locator(`#target-buttons .chip[data-value="${k}"]`).click();
    }
    const n = keys.length - 1; // all but Custom selected
    await expect(page.locator('#ranges-content tbody tr')).toHaveCount(n);
    await page.locator('#target-size').fill('abc');
    await page.locator('#target-buttons .chip[data-value="Custom"]').click();
    await expect(page.locator('#target-custom-error')).toBeVisible();
    await page.locator('#target-size').fill('3');
    await expect(page.locator('#target-custom-error')).toBeHidden();
    await expect(page.locator('#ranges-content tbody tr')).toHaveCount(n + 1);
    await expect(page.locator('#ranges-content')).toContainText('CD 3.00 m');
  },
  'C-08': async ({ page }) => {
    await go(page, BASE_Q);
    await expect(page.locator('#criteria-hint')).toContainText('1 / 3 / 6');
    await expect(page.locator('#criteria-content tbody tr').nth(1).locator('td').nth(1)).toContainText(/^3\b/);
    await select(page, 'criteria-mode-buttons', 'legacy');
    await expect(page.locator('#criteria-hint')).toContainText('1 / 4 / 6.4');
    await expect(page.locator('#metric-mode')).toHaveText('Johnson legacy');
    await expect(page.locator('#criteria-content tbody tr').nth(1).locator('td').nth(1)).toContainText(/^4\b/);
  },
  'C-09': async ({ page }) => {
    await go(page, BASE_Q);
    for (const p of ['50', '70', '90']) {
      await select(page, 'probability-buttons', p);
      await expect(page.locator('#metric-probability')).toHaveText(p + '%');
    }
    for (let t = 2; t <= 4; t++) {
      const parts = (await rangeCell(page, 0, t)).split('/').map(km);
      expect(parts[2], 'R90 < R70').toBeLessThan(parts[1]);
      expect(parts[1], 'R70 < R50').toBeLessThan(parts[0]);
    }
  },
  'C-10': async ({ page }) => {
    await go(page, BASE_Q);
    await expect(page.locator('#criteria-content tbody tr')).toHaveCount(3);
    const cols = await page.locator('#ranges-content thead th').count();
    await select(page, 'stanag-taskset-buttons', 'dori');
    await expect(page.locator('#criteria-content tbody tr')).toHaveCount(4);
    await expect(page.locator('#criteria-content')).toContainText('Orientation');
    await expect(page.locator('#ranges-content thead th')).toHaveCount(cols + 1);
  },
  'C-11': async ({ page }) => {
    await go(page, BASE_Q);
    const options = await page.locator('#atmosphere-buttons button:not([data-value=custom])').evaluateAll((bs) => bs.map((b) => b.dataset.value));
    const seen = new Set();
    for (const v of options) {
      await select(page, 'atmosphere-buttons', v);
      seen.add((await page.locator('#metric-atmosphere').textContent()) + (await page.locator('#metric-atmosphere-sub').textContent()));
    }
    expect(seen.size, 'each atmosphere option gives a distinct summary').toBe(options.length);
    await select(page, 'atmosphere-buttons', 'custom');
    await page.locator('#atmosphere-visibility').fill('0.05');
    await expect(page.locator('#atmosphere-visibility-error')).toBeVisible();
    await page.locator('#atmosphere-visibility').fill('3.5');
    await expect(page.locator('#metric-atmosphere-sub')).toHaveText('σ = 1.118 km⁻¹');
  },
  'C-12': async ({ page }) => {
    await go(page, BASE_Q);
    const plus = (id) => page.locator(`[data-step-target="${id}"]`).filter({ hasText: '+' });
    const minus = (id) => page.locator(`[data-step-target="${id}"]`).filter({ hasText: '−' });
    const report = await page.locator('#report-content').textContent();
    await plus('dt0').click();
    await expect(page.locator('#dt0')).toHaveValue('2.1');
    await minus('dt0').click(); await minus('dt0').click();
    await expect(page.locator('#dt0')).toHaveValue('1.9');
    await plus('bg-temp').click();
    await expect(page.locator('#bg-temp')).toHaveValue('289');
    expect(await page.locator('#report-content').textContent()).not.toBe(report);
  },
  'C-13': async ({ page }) => {
    await go(page, BASE_Q);
    await select(page, 'mrtd-method-buttons', 'measured');
    await expect(page.locator('#result table')).toBeVisible();
    await page.locator('#mrtd-h-dt-3').fill('0.0001');
    await expect(page.locator('#result .warning')).toContainText(/MRTD/);
  },
  'C-14': async ({ page }) => {
    await go(page, BASE_Q);
    const reportAt005 = await page.locator('#report-content').textContent();
    await page.locator('#netd').fill('0');
    await expect(page.locator('#netd-error')).toBeVisible();
    await page.locator('#netd').fill('0.03');
    await expect(page.locator('#netd-error')).toBeHidden();
    // Calculated MRTD uses the typed NETD at once; Generate refreshes the editable tables.
    await expect(page.locator('#report-content')).not.toHaveText(reportAt005);
    const before = await page.locator('#mrtd-h-dt-0').inputValue();
    await page.locator('#generate-mrtd').click();
    expect(await page.locator('#mrtd-h-dt-0').inputValue()).not.toBe(before);
  },
  'C-15': async ({ page, context }) => {
    await go(page, BASE_Q);
    await select(page, 'resolution-buttons', '1280x1024');
    await select(page, 'probability-buttons', '70');
    await select(page, 'stanag-taskset-buttons', 'dori');
    await page.locator('#focal-length-buttons .chip[data-value="75"]').click();
    await page.locator('#target-buttons .chip[data-value="SmallVehicle"]').click();
    const url = page.url();
    const ranges = await page.locator('#ranges-content').textContent();
    const other = await context.newPage();
    await other.goto(url);
    await expect(other.locator('#resolution-buttons button.selected')).toHaveAttribute('data-value', '1280x1024');
    await expect(other.locator('#probability-buttons button.selected')).toHaveAttribute('data-value', '70');
    await expect(other.locator('#ranges-content')).toHaveText(ranges);
  },
  'C-16': async ({ page }) => {
    await go(page, '?res=640x480&pitch=12&fl=35,50&t=HumanHeight,SmallVehicle&mode=stanag&p=50&tsk=dri&mm=calculated&netd=0.05&atm=stanag-good&dt0=2&bg=288');
    const dl = page.waitForEvent('download');
    await page.locator('#download-csv').click();
    const file = await dl;
    expect(file.suggestedFilename()).toBe('fov-dri-range-matrix.csv');
    const text = fs.readFileSync(await file.path(), 'utf8').trim().split(/\r?\n/);
    expect(text[0]).toContain('Target');
    expect(text.length - 1, 'rows = 2 targets × 2 lenses × 3 tasks').toBe(12);
  },
  'C-17': async ({ page }) => {
    await go(page, '?res=640x480&pitch=12&fl=35,50&t=HumanHeight,SmallVehicle&mode=stanag&p=50&tsk=dri&mm=calculated&netd=0.05&atm=stanag-good&dt0=2&bg=288');
    await expect(page.locator('#chart-target')).toHaveValue('all');
    await expect(page.locator('#chart-content .ov-bar')).toHaveCount(12);
    await page.locator('#chart-target').selectOption('1');
    await expect(page.locator('#chart-content .ov-bar')).toHaveCount(6);
    await expect(page).toHaveURL(/ct=1/);
  },
  'C-18': async ({ page }) => {
    await go(page, BASE_Q);
    const v = await page.locator('#report-content .report-item .v').allTextContents();
    const [d, r, i] = v.slice(0, 3).map(km);
    expect(d).toBeGreaterThan(r);
    expect(r).toBeGreaterThan(i);
    await expect(page.locator('#report-content')).toContainText('Transmission condition');
    await expect(page.locator('#report-content')).toContainText('Field of view');
  },
  'C-19': async ({ page }) => {
    const det = async (q) => { await go(page, q); return km((await page.locator('#report-content .report-item .v').first().textContent())); };
    const idRange = async (q) => { await go(page, q); return km((await rangeCell(page, 0, 4)).split('/')[0]); };
    const base = await idRange(BASE_Q);
    expect(await idRange(BASE_Q.replace('fl=35', 'fl=100')), 'longer lens → longer range').toBeGreaterThan(base);
    expect(await idRange(BASE_Q.replace('t=HumanHeight', 't=SmallVehicle')), 'bigger target → longer range').toBeGreaterThan(base);
    expect(await det(BASE_Q.replace('atm=stanag-good', 'atm=0.5')), 'fog → shorter').toBeLessThan(await det(BASE_Q));
  },
  'C-20': async ({ page }) => {
    await go(page, '?res=320x240&pitch=17&fl=50&t=HumanHeight&mode=legacy&p=90&tsk=dri&mm=calculated&netd=0.05&atm=off&dt0=2&bg=288');
    await expect(page.locator('#metric-mode')).toHaveText('Johnson legacy');
    await go(page);
    await expect(page.locator('#resolution-buttons button.selected')).toHaveAttribute('data-value', '320x240');
    await expect(page.locator('#metric-mode')).toHaveText('Johnson legacy');
  },
});

test('calculator has no console errors across all interactions', async ({ page }) => {
  const errors = watchErrors(page);
  await go(page, BASE_Q);
  for (const g of ['resolution-buttons', 'pixel-pitch-buttons', 'criteria-mode-buttons', 'probability-buttons', 'stanag-taskset-buttons', 'atmosphere-buttons', 'mrtd-method-buttons']) {
    for (const b of await page.locator(`#${g} button`).all()) await b.click();
  }
  expect(errors).toEqual([]);
});
