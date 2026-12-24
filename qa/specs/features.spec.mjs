/* Site features: search, hub, theme, share/print, System panel, presets, persistence,
   projects, A/B, analysis, working, teaching tools, report, keyboard, TTP, offline (F-…). */
import { test, expect, chromium } from '@playwright/test';
import fs from 'node:fs';
import { runArea } from '../lib/runner.mjs';
import { readOutputs, setInput } from '../lib/helpers.mjs';

const num = (s) => parseFloat(String(s).replace(/[^\d.eE+-]/g, ''));

runArea('features', {
  'F-01': async ({ page, isMobile }) => {
    await page.goto('industrial/gauge-rr/');
    if (isMobile) await page.locator('#search-open').click();
    else await page.locator('body').press('/');
    const dialog = page.locator('#search-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('.search-group')).toHaveText('Start with a task');
    await page.locator('#search-input').fill('etendue');
    await expect(dialog.locator('[role=option]').first()).toContainText('Étendue');
    await page.locator('#search-input').press('Enter');
    await expect(page).toHaveURL(/tools\/etendue\/$/);
    if (!isMobile) {
      await page.keyboard.press('Control+k');
      await expect(dialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    }
  },
  'F-02': async ({ page }) => {
    await page.goto('tools/');
    const visible = page.locator('.tool-card:visible');
    const all = await visible.count();
    await page.locator('#hub-query').fill('laser');
    await expect(page).toHaveURL(/q=laser/);
    await expect.poll(() => visible.count()).toBeLessThan(all);
    await page.locator('#hub-cats .chip', { hasText: 'Lasers & beams' }).click();
    await expect(page).toHaveURL(/cat=lasers/);
    await page.locator('#hub-query').fill('zzzz');
    await expect(page.locator('#hub-empty')).toBeVisible();
  },
  'F-03': async ({ page }) => {
    await page.goto('./');
    await page.locator('#theme-light').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.goto('tools/mtf/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.locator('#theme-dark').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  },
  'F-04': async ({ baseURL }) => {
    const browser = await chromium.launch({ args: ['--enable-features=WebContentsForceDark'] });
    try {
      const page = await browser.newPage({ colorScheme: 'dark' });
      await page.goto(baseURL + 'tools/');
      await page.locator('#theme-light').click();
      await page.waitForTimeout(500);
      const shot = await page.screenshot({ clip: { x: 600, y: 420, width: 1, height: 1 } });
      const { default: sharp } = await import('sharp');
      const { data } = await sharp(shot).raw().toBuffer({ resolveWithObject: true });
      expect(data[0], 'light background, not force-darkened').toBeGreaterThan(200);
    } finally {
      await browser.close();
    }
  },
  'F-05': async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('tools/mtf/?mtf-fnumber=4');
    await page.locator('#share-button').click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('mtf-fnumber=4');
  },
  'F-06': async ({ page }) => {
    await page.addInitScript(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
    await page.goto('tools/mtf/');
    await page.locator('#export-pdf').click();
    expect(await page.evaluate(() => window.__printed)).toBe(1);
  },
  'F-07': async ({ page }) => {
    await page.goto('tools/sensor/');
    await page.locator('#sys-focal').fill('50');
    await expect(page.locator('#sys-derived')).toContainText('IFOV 0.240 mrad');
    await page.goto('tools/mtf/');
    await expect(page.locator('#sys-focal')).toHaveValue('50');
  },
  'F-08': async ({ page }) => {
    await page.goto('tools/sensor/');
    await page.locator('#sys-preset-sensor').selectOption('flir-boson-640');
    await expect(page.locator('#sys-width')).toHaveValue('640');
    await expect(page.locator('#sys-height')).toHaveValue('512');
    await expect(page.locator('#sys-pitch')).toHaveValue('12');
    await expect(page.locator('#sys-preset-note')).toContainText('source:');
    await page.locator('#sys-preset-lens').selectOption('ir-75');
    await expect(page.locator('#sys-focal')).toHaveValue('75');
    await page.waitForTimeout(900); // analysis probe must not reset the preset
    await expect(page.locator('#sys-preset-sensor')).toHaveValue('flir-boson-640');
    await page.locator('#sys-pitch').fill('10');
    await expect(page.locator('#sys-preset-sensor')).toHaveValue('');
  },
  'F-09': async ({ page }) => {
    await page.goto('tools/mtf/');
    await page.locator('#mtf-fnumber').fill('4');
    await page.goto('tools/mtf/');
    await expect(page.locator('#mtf-fnumber')).toHaveValue('4');
    await page.goto('tools/mtf/?mtf-fnumber=2.8');
    await expect(page.locator('#mtf-fnumber')).toHaveValue('2.8');
  },
  'F-10': async ({ page }) => {
    page.on('dialog', (d) => d.accept());
    await page.goto('tools/mtf/');
    await page.locator('#mtf-fnumber').fill('4');
    await page.locator('#projects-open').click();
    await page.locator('#projects-name').fill('QA project');
    await page.locator('#projects-save button[type=submit]').click();
    const row = page.locator('#projects-list li', { hasText: 'QA project' }).first();
    await expect(row).toBeVisible();
    const dl = page.waitForEvent('download');
    await row.getByRole('button', { name: 'Export' }).click();
    const file = await dl;
    const json = JSON.parse(fs.readFileSync(await file.path(), 'utf8'));
    expect(json.format).toBe('fovlab-project');
    await page.keyboard.press('Escape');
    await page.locator('#mtf-fnumber').fill('2');
    await page.locator('#projects-open').click();
    await row.getByRole('button', { name: 'Open' }).click();
    await expect(page.locator('#mtf-fnumber')).toHaveValue('4');
    // Re-import the exported file under a new name, then delete it.
    json.name = 'QA imported';
    const tmp = test.info().outputPath('import.json');
    fs.writeFileSync(tmp, JSON.stringify(json));
    await page.locator('#projects-open').click();
    await page.locator('#projects-file').setInputFiles(tmp);
    const imported = page.locator('#projects-list li', { hasText: 'QA imported' });
    await expect(imported).toBeVisible();
    await imported.getByRole('button', { name: 'Delete' }).click();
    await expect(imported).toHaveCount(0);
  },
  'F-11': async ({ page }) => {
    await page.goto('industrial/fov-solver/');
    await page.locator('#ab-pin').click();
    await expect(page.locator('#ab-panel')).toBeVisible();
    await page.locator('#fs-wd').fill('1000');
    const row = page.locator('#ab-results tr', { hasText: 'mm per pixel' });
    await expect(row.locator('td').nth(3)).toContainText(/\(\+100\.\d %\)/);
    await page.locator('#ab-restore').click();
    await expect(page.locator('#fs-wd')).toHaveValue('500');
    await page.locator('#ab-clear').click();
    await expect(page.locator('#ab-panel')).toBeHidden();
  },
  'F-12': async ({ page }) => {
    await page.goto('industrial/fov-solver/');
    await page.locator('#an-req-add').click();
    const row = page.locator('#an-req-body tr[data-i]').first();
    await row.locator('.an-r-metric').selectOption('mm per pixel');
    await row.locator('.an-r-op').selectOption('<=');
    await row.locator('.an-r-value').fill('0.2');
    const card = page.locator('.metric', { has: page.locator('#fs-mmpx') });
    await expect(card).toHaveClass(/req-pass/);
    await page.locator('#fs-wd').fill('2000');
    await expect(card).toHaveClass(/req-fail/);
    await expect(card.locator('.req-badge')).toContainText('✗');
    await page.reload();
    await expect(page.locator('#an-req-body tr[data-i]')).toHaveCount(1);
  },
  'F-13': async ({ page }) => {
    await page.goto('industrial/fov-solver/');
    await page.waitForLoadState('load');
    const before = await page.locator('#fs-mmpx').textContent();
    await page.locator('#an-tab-sens').click();
    await page.locator('#an-sens-out').selectOption({ label: 'mm per pixel' });
    await page.locator('#an-sens-run').click();
    await expect(page.locator('#an-sens-plot svg')).toBeVisible();
    const rows = page.locator('#an-sens-body tr');
    const el = async (name) => num(await rows.filter({ hasText: name }).locator('td').nth(4).textContent());
    expect(Math.abs((await el('Working distance')) - 1)).toBeLessThan(0.02);
    expect(Math.abs((await el('Focal')) + 1)).toBeLessThan(0.03);
    await expect(page.locator('#fs-mmpx')).toHaveText(before);
  },
  'F-14': async ({ page }) => {
    await page.goto('industrial/fov-solver/');
    await page.waitForLoadState('load');
    const wd = await page.locator('#fs-wd').inputValue();
    await page.locator('#an-tab-mc').click();
    await page.locator('#an-mc-out').selectOption({ label: 'mm per pixel' });
    await page.locator('#an-mc-n').selectOption('200');
    await page.locator('#an-mc-op').selectOption('<=');
    await page.locator('#an-mc-limit').fill('0.18');
    await page.locator('#an-mc-run').click();
    await expect(page.locator('#an-mc-progress')).toContainText('Done: 200 samples');
    const mean = num(await page.locator('#an-mc-stats .metric').first().locator('.v').textContent());
    expect(Math.abs(mean - 0.1714) / 0.1714).toBeLessThan(0.03);
    await expect(page.locator('#an-mc-stats .metric').nth(3).locator('.v')).toHaveText(/%$/);
    expect(await page.locator('#fs-wd').inputValue()).toBe(wd);
  },
  'F-15': async ({ page }) => {
    await page.goto('industrial/fov-solver/');
    await page.waitForLoadState('load');
    const wd = await page.locator('#fs-wd').inputValue();
    await page.locator('#an-tab-trade').click();
    await page.locator('#an-tn').selectOption('8');
    await page.locator('#an-trade-run').click();
    await expect(page.locator('#an-trade-plot .an-cell')).toHaveCount(64);
    expect(await page.locator('#fs-wd').inputValue()).toBe(wd);
    await page.locator('#an-trade-plot .an-cell').last().click();
    await expect(page.locator('#fs-wd')).not.toHaveValue(wd);
  },
  'F-16': async ({ page }) => {
    await page.goto('tools/mtf/');
    await page.locator('#explain-panel summary').click();
    const steps = await page.locator('[data-ex]').allTextContents();
    expect(steps.length).toBeGreaterThan(2);
    expect(steps.every((s) => s !== '—' && /=/.test(s))).toBe(true);
    await page.reload();
    await expect(page.locator('#explain-panel')).toHaveAttribute('open', '');
  },
  'F-17': async ({ page }) => {
    await page.goto('industrial/fov-solver/');
    await expect(page.locator('#teach-panel')).toBeHidden();
    await page.locator('#teach-toggle').click();
    await expect(page.locator('#teach-panel')).toBeVisible();
    const before = await page.locator('#fs-fov').textContent();
    await page.locator('#teach-random').click();
    await expect(page.locator('#fs-fov')).not.toHaveText(before);
  },
  'F-18': async ({ page }) => {
    await page.addInitScript(() => { window.print = () => {}; });
    await page.goto('industrial/fov-solver/');
    const before = { wd: await page.locator('#fs-wd').inputValue(), fov: await page.locator('#fs-fov').textContent() };
    await page.locator('#teach-toggle').click();
    await page.locator('#teach-count').selectOption('3');
    await page.locator('#teach-sheet').click();
    const sheet = page.locator('#worksheet');
    await expect(sheet.locator('.ws-problem:not(.ws-key)')).toHaveCount(3);
    await expect(sheet.locator('.ws-key')).toHaveCount(3);
    await expect(sheet.locator('.ws-key').first().locator('.ws-working li').first()).toBeAttached();
    expect(await page.locator('#fs-wd').inputValue()).toBe(before.wd);
    await expect(page.locator('#fs-fov')).toHaveText(before.fov);
  },
  'F-19': async ({ page }) => {
    await page.goto('industrial/fov-solver/?teach=1&tol=2');
    await expect(page.locator('#teach-banner')).toBeVisible();
    await expect(page.locator('#fs-wd')).toHaveAttribute('readonly', '');
    await expect(page.locator('#fs-mmpx')).toBeHidden();
    const expected = (await page.locator('#fs-mmpx').textContent()).trim().split(' ')[0];
    await page.locator('.metric', { has: page.locator('#fs-mmpx') }).locator('.teach-answer input').fill(expected);
    await page.locator('.metric', { has: page.locator('#fs-focal') }).locator('.teach-answer input').fill('1');
    await page.locator('#teach-check').click();
    await expect(page.locator('#teach-score')).toHaveText('1 / 4 correct');
    await page.locator('#teach-reveal').click();
    await expect(page.locator('#fs-mmpx')).toBeVisible();
    await page.goto('industrial/fov-solver/?teach=1&explore=1');
    await expect(page.locator('#fs-wd')).not.toHaveAttribute('readonly', '');
  },
  'F-20': async ({ page }) => {
    await page.goto('industrial/fov-solver/');
    await page.locator('#an-req-add').click();
    const row = page.locator('#an-req-body tr[data-i]').first();
    await row.locator('.an-r-metric').selectOption('mm per pixel');
    await row.locator('.an-r-op').selectOption('<=');
    await row.locator('.an-r-value').fill('0.1');
    await page.waitForTimeout(700);
    await page.goto('tools/mtf/');
    await page.waitForTimeout(700);
    await page.goto('report/');
    const doc = page.locator('#report-doc');
    await expect(doc.locator('.rp-verdict')).toHaveText('0 of 1 requirements met · 1 not met');
    await expect(doc.locator('.rp-tool h3')).toHaveCount(2);
    await expect(doc.locator('.rp-tool h3').first()).toContainText('MTF budget');
    await page.locator('#rp-system').fill('QA camera');
    const dl = page.waitForEvent('download');
    await page.locator('#rp-word').click();
    expect((await dl).suggestedFilename()).toBe('qa-camera.doc');
  },
  'F-21': async ({ page }) => {
    await page.goto('./?res=640x480&pitch=12&fl=35&t=HumanHeight&mode=stanag&p=50&tsk=dri&mm=calculated&netd=0.05&atm=stanag-good&dt0=2&bg=288');
    await page.waitForLoadState('load');
    await page.locator('#an-req-add').click();
    const row = page.locator('#an-req-body tr[data-i]').first();
    await row.locator('.an-r-metric').selectOption('STANAG identification range (km)');
    await row.locator('.an-r-value').fill('0.5');
    await expect(page.locator('#report-content .report-item').nth(2)).toHaveClass(/req-pass/);
    await page.locator('#an-tab-sens').click();
    await page.locator('#an-sens-out').selectOption({ label: 'STANAG identification range (km)' });
    await page.locator('#an-sens-run').click();
    const rows = page.locator('#an-sens-body tr');
    expect(num(await rows.filter({ hasText: 'Focal length' }).locator('td').nth(4).textContent())).toBeGreaterThan(0.3);
    expect(num(await rows.filter({ hasText: 'NETD' }).locator('td').nth(4).textContent())).toBeLessThan(0);
  },
  'F-22': async ({ page }) => {
    await page.goto('./');
    const group = page.locator('#probability-buttons');
    await group.locator('button').first().focus();
    await page.keyboard.press('ArrowRight');
    const second = group.locator('button').nth(1);
    await expect(second).toBeFocused();
    await expect(second).toHaveAttribute('aria-pressed', 'true');
    await expect(group.locator('button').first()).toHaveAttribute('tabindex', '-1');
    // Tab reaches header controls and a visible focus style is applied.
    await page.locator('#search-open').focus();
    const outline = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.boxShadow + s.outlineStyle; });
    expect(outline).not.toBe('nonenone');
  },
  'F-23': async ({ page }) => {
    await page.goto('tools/ttp-range/');
    const r50 = async () => num(await page.locator('#tp-r50').textContent());
    const mrt = await r50();
    await page.locator('#tp-model').selectOption('ctf');
    await expect.poll(r50).not.toBe(mrt);
    const ctf = await r50();
    await setInput(page, 'tp-lum', 1);
    await expect.poll(r50).toBeLessThan(ctf);
    await setInput(page, 'tp-lum', 34);
    await page.locator('#tp-cn2').selectOption('1e-12');
    await expect.poll(r50).toBeLessThan(ctf);
  },
  'F-24': async ({ page, context }) => {
    await page.goto('tools/mtf/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); // controlled by the worker from now on
    await page.waitForLoadState('load');
    // The worker caches navigations asynchronously; wait until this page is stored.
    await expect.poll(() => page.evaluate(async () => Boolean(await caches.match(location.href)))).toBe(true);
    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.locator('h1')).toHaveText('MTF budget');
    } finally {
      await context.setOffline(false);
    }
  },
});

test('features leave outputs sane', async ({ page }) => {
  await page.goto('industrial/fov-solver/');
  const out = await readOutputs(page);
  expect(out.metrics.length).toBeGreaterThan(0);
});
