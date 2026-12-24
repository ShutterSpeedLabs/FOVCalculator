/* End-to-end smoke tests against the built site (npm run build first).
   baseURL is http://localhost:4321/FOVCalculator/, so paths are relative. */
import { test, expect } from '@playwright/test';

test('calculator loads cleanly and computes ranges', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.goto('./');
  await expect(page.locator('#ranges-content table')).toBeVisible();
  await expect(page.locator('#metric-combinations')).not.toHaveText('—');
  expect(errors).toEqual([]);
});

test('selecting a lens updates the URL state and the FOV table', async ({ page }) => {
  await page.goto('./?res=640x480&pitch=12&fl=35');
  const before = await page.locator('#result tbody tr').count();
  await page.locator('label.chip', { hasText: '50 mm' }).click();
  await expect(page).toHaveURL(/fl=35(%2C|,)50/);
  await expect(page.locator('#result tbody tr')).toHaveCount(before + 1);
});

test('a tool input updates its result and the URL', async ({ page }) => {
  await page.goto('tools/mtf/');
  const before = await page.locator('#mtf-cutoff').innerText();
  await page.locator('#mtf-fnumber').fill('4');
  await expect(page.locator('#mtf-cutoff')).not.toHaveText(before);
  await expect(page).toHaveURL(/mtf-fnumber=4/);
});

test('theme toggle persists across reloads', async ({ page }) => {
  await page.goto('./');
  await page.locator('#theme-light').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('unknown paths serve the 404 page', async ({ page }) => {
  const response = await page.goto('does-not-exist/');
  expect(response.status()).toBe(404);
  await expect(page.locator('h1')).toContainText('404');
});

test('segmented controls support arrow keys and a roving tab index', async ({ page }) => {
  await page.goto('./');
  const group = page.locator('#probability-buttons');
  const first = group.locator('button').first();
  await first.focus();
  await page.keyboard.press('ArrowRight');
  const second = group.locator('button').nth(1);
  await expect(second).toBeFocused();
  await expect(second).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/p=70/);
  await expect(first).toHaveAttribute('tabindex', '-1');
  await expect(second).toHaveAttribute('tabindex', '0');
});

test('extended tools render metrics from the shared System config', async ({ page }) => {
  await page.goto('tools/ttp-curves/');
  await expect(page.locator('#tt-det')).not.toHaveText('—');
  await expect(page.locator('#tt-id')).not.toHaveText('—');
  await expect(page.locator('#x-plot svg')).toBeVisible();
  await expect(page.locator('#x-table tr').first()).toBeVisible();
});

test('industrial tools render and group under Industrial', async ({ page }) => {
  await page.goto('industrial/fov-solver/');
  await expect(page.locator('#fs-fov')).not.toHaveText('—');
  await expect(page.locator('#fs-mmpx')).not.toHaveText('—');
  await expect(page.locator('#x-plot svg')).toBeVisible();
  await expect(page.locator('.topnav a[aria-current=page]')).toHaveText('Industrial');
});

test('header search finds a tool from the keyboard and opens it', async ({ page }) => {
  await page.goto('industrial/gauge-rr/');
  await page.locator('body').press('/');
  const dialog = page.locator('#search-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.search-group')).toHaveText('Start with a task');
  await page.locator('#search-input').fill('etendue');
  await expect(dialog.locator('[role=option]').first()).toContainText('Étendue');
  await page.locator('#search-input').press('Enter');
  await expect(page).toHaveURL(/tools\/etendue\/$/);
});

test('search opens with Ctrl+K and closes with Escape', async ({ page }) => {
  await page.goto('./');
  await page.keyboard.press('Control+k');
  await expect(page.locator('#search-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#search-dialog')).toBeHidden();
});

test('tools hub filters by text and category, and keeps the filter in the URL', async ({ page }) => {
  await page.goto('tools/');
  const visible = page.locator('.tool-card:visible');
  await expect(page.locator('#hub-count')).toHaveText(/^\d+ tools$/);
  const all = await visible.count();
  expect(all).toBeGreaterThan(60);
  await page.locator('#hub-query').fill('laser');
  await expect(page).toHaveURL(/q=laser/);
  const lasers = await visible.count();
  expect(lasers).toBeGreaterThan(1);
  expect(lasers).toBeLessThan(all);
  await page.locator('#hub-cats .chip', { hasText: 'Illumination & lasers' }).click();
  await expect(page).toHaveURL(/cat=mv-light/);
  await expect(visible.filter({ hasText: 'Laser triangulation' })).toHaveCount(1);
  expect(await visible.count()).toBeLessThanOrEqual(3);
  await page.locator('#hub-query').fill('zzzz');
  await expect(page.locator('#hub-empty')).toBeVisible();
});

test('every tool page renders complete metrics, tables and working without errors', async ({ page }) => {
  test.setTimeout(240000);
  const { TOOLS } = await import('../../src/lib/catalog.js');
  const problems = [];
  page.on('pageerror', (e) => problems.push('JS error: ' + e.message));
  for (const tool of TOOLS) {
    await page.goto(tool.path || './');
    const issues = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('table.data').forEach((t, i) => {
        const th = t.querySelectorAll('thead th').length;
        t.querySelectorAll('tbody tr').forEach((r) => {
          const td = [...r.querySelectorAll('td')].reduce((n, c) => n + (c.colSpan || 1), 0); // spanning placeholder rows count fully
          if (td !== th) out.push('table ' + i + ': ' + th + ' headers vs ' + td + ' cells');
        });
      });
      document.querySelectorAll('.metric .v').forEach((e) => { if (/—|NaN|undefined/.test(e.textContent)) out.push(e.id + ' = ' + e.textContent); });
      const steps = document.querySelectorAll('[data-ex]');
      if (!steps.length) out.push('no show-working steps');
      steps.forEach((e, i) => { if (/^—$|NaN|undefined/.test(e.textContent)) out.push('working step ' + (i + 1) + ' = ' + e.textContent); });
      return [...new Set(out)];
    });
    issues.forEach((issue) => problems.push(tool.path + ' ' + issue));
  }
  expect(problems).toEqual([]);
});

test('student link: givens locked, answers checked, solution revealed', async ({ page }) => {
  await page.goto('industrial/fov-solver/?teach=1&tol=2');
  await expect(page.locator('#teach-banner')).toBeVisible();
  await expect(page.locator('#teach-panel')).toBeHidden();
  await expect(page.locator('#fs-wd')).toHaveAttribute('readonly', '');
  await expect(page.locator('#sys-focal')).toHaveAttribute('readonly', '');
  const value = page.locator('#fs-mmpx');
  await expect(value).toBeHidden();
  await expect(page.locator('#x-plot')).toBeHidden();
  const expected = (await value.textContent()).trim(); // e.g. "0.1714 mm"
  const boxes = page.locator('.teach-answer input');
  await expect(boxes).toHaveCount(4);
  const mmpxBox = page.locator('.metric', { has: page.locator('#fs-mmpx') }).locator('.teach-answer input');
  await mmpxBox.fill(expected.split(' ')[0]);
  await page.locator('.metric', { has: page.locator('#fs-focal') }).locator('.teach-answer input').fill('1');
  await page.locator('#teach-check').click();
  await expect(page.locator('.metric', { has: page.locator('#fs-mmpx') }).locator('.teach-mark')).toHaveText('✓');
  await expect(page.locator('.metric', { has: page.locator('#fs-focal') }).locator('.teach-mark')).toHaveText('✗');
  await expect(page.locator('#teach-score')).toHaveText('1 / 4 correct');
  await page.locator('#teach-reveal').click();
  await expect(value).toBeVisible();
  await expect(page.locator('#explain-panel')).toHaveAttribute('open', '');
});

test('student link with explore allowed keeps the givens editable', async ({ page }) => {
  await page.goto('industrial/fov-solver/?teach=1&explore=1');
  await expect(page.locator('#fs-wd')).not.toHaveAttribute('readonly', '');
});

test('teacher tools: random problem and a worksheet with answer key, then restore', async ({ page }) => {
  await page.addInitScript(() => { window.print = () => {}; });
  await page.goto('industrial/fov-solver/');
  const before = { wd: await page.locator('#fs-wd').inputValue(), focal: await page.locator('#sys-focal').inputValue(), fov: await page.locator('#fs-fov').textContent() };
  await page.locator('#teach-toggle').click();
  await page.locator('#teach-count').selectOption('3');
  await page.locator('#teach-sheet').click();
  const sheet = page.locator('#worksheet');
  await expect(sheet.locator('.ws-problem:not(.ws-key)')).toHaveCount(3);
  await expect(sheet.locator('.ws-key')).toHaveCount(3);
  await expect(sheet.locator('.ws-key').first().locator('.ws-working li')).toHaveCount(4);
  await expect(sheet.locator('.ws-key .katex').first()).toBeAttached();
  // Wavelength and range do not affect the FOV solver, so they are not listed as givens.
  await expect(sheet.locator('.ws-givens th', { hasText: 'Wavelength' })).toHaveCount(0);
  await expect(page.locator('#teach-sheet-note')).toContainText(/set \d{5}/);
  expect(await page.locator('#fs-wd').inputValue()).toBe(before.wd);
  expect(await page.locator('#sys-focal').inputValue()).toBe(before.focal);
  await expect(page.locator('#fs-fov')).toHaveText(before.fov);
  await page.locator('#teach-random').click();
  await expect(page.locator('#fs-fov')).not.toHaveText(before.fov);
});

test('sensor and lens presets fill the System configuration', async ({ page }) => {
  await page.goto('tools/sensor/');
  await page.locator('#sys-preset-sensor').selectOption('flir-boson-640');
  await expect(page.locator('#sys-width')).toHaveValue('640');
  await expect(page.locator('#sys-height')).toHaveValue('512');
  await expect(page.locator('#sys-pitch')).toHaveValue('12');
  await expect(page.locator('#sys-preset-sensor')).toHaveValue('flir-boson-640');
  await expect(page.locator('#sys-preset-note')).toContainText('source:');
  await page.locator('#sys-preset-lens').selectOption('ir-75');
  await expect(page.locator('#sys-focal')).toHaveValue('75');
  await page.locator('#sys-pitch').fill('10');
  await expect(page.locator('#sys-preset-sensor')).toHaveValue('');
});

test('projects: save a workspace, change it, open it again and share it', async ({ page, context }) => {
  test.setTimeout(90000); // two browser contexts and several reloads
  page.on('dialog', (d) => d.accept());
  await page.goto('tools/mtf/');
  await page.locator('#mtf-fnumber').fill('4');
  await page.locator('#projects-open').click();
  await page.locator('#projects-name').fill('Study A');
  await page.locator('#projects-save button[type=submit]').click();
  await expect(page.locator('#projects-list li', { hasText: 'Study A' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('#mtf-fnumber').fill('2');
  await page.locator('#projects-open').click();
  await page.locator('#projects-list li', { hasText: 'Study A' }).getByRole('button', { name: 'Open' }).click();
  await expect(page.locator('#mtf-fnumber')).toHaveValue('4');
  // Share link opens in a fresh browser profile.
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('#projects-open').click();
  await page.locator('#projects-list li', { hasText: /^Study A/ }).first().getByRole('button', { name: 'Link' }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/tools\/#project=[\w-]+$/);
  const fresh = await context.browser().newContext();
  const other = await fresh.newPage();
  other.on('dialog', (d) => d.accept());
  await other.goto(link);
  await other.waitForURL(/tools\/$/);
  await other.goto('tools/mtf/'.replace(/^/, link.split('tools/#')[0]));
  await expect(other.locator('#mtf-fnumber')).toHaveValue('4');
  await fresh.close();
});

test('the range calculator remembers its last configuration', async ({ page }) => {
  await page.goto('./?res=640x480&pitch=12&fl=35,50');
  await page.goto('./');
  await expect(page).toHaveURL(/fl=35(%2C|,)50/);
});

test('A/B comparison: pin, change an input, compare and restore', async ({ page }) => {
  await page.goto('industrial/fov-solver/');
  await expect(page.locator('#ab-panel')).toBeHidden();
  await page.locator('#ab-pin').click();
  await expect(page.locator('#ab-panel')).toBeVisible();
  await page.locator('#fs-wd').fill('1000');
  const row = page.locator('#ab-results tr', { hasText: 'mm per pixel' });
  await expect(row.locator('td').nth(3)).toContainText(/\(\+100\.\d %\)/); // doubled, from rounded display values
  await expect(page.locator('#ab-inputs')).toContainText('Working distance: 500 → 1000');
  await page.locator('#ab-restore').click();
  await expect(page.locator('#fs-wd')).toHaveValue('500');
  await expect(row.locator('td').nth(3)).toHaveText('same');
  await page.locator('#ab-clear').click();
  await expect(page.locator('#ab-panel')).toBeHidden();
});

test('engineering analysis: requirements show pass/fail and margin on the result cards', async ({ page }) => {
  await page.goto('industrial/fov-solver/');
  await page.locator('#an-req-add').click();
  const row = page.locator('#an-req-body tr[data-i]').first();
  await row.locator('.an-r-metric').selectOption('mm per pixel');
  await row.locator('.an-r-op').selectOption('<=');
  await row.locator('.an-r-value').fill('0.2');
  const card = page.locator('.metric', { has: page.locator('#fs-mmpx') });
  await expect(card).toHaveClass(/req-pass/);
  await expect(card.locator('.req-badge')).toContainText('✓ ≤ 0.2');
  await page.locator('#fs-wd').fill('2000');
  await expect(card).toHaveClass(/req-fail/);
  await expect(row.locator('.an-r-margin')).toContainText('✗');
  await page.reload();
  await expect(page.locator('#an-req-body tr[data-i]')).toHaveCount(1); // kept in storage
});

test('engineering analysis: sensitivity ranks inputs with the right elasticities', async ({ page }) => {
  await page.goto('industrial/fov-solver/');
  const before = await page.locator('#fs-mmpx').textContent();
  await page.locator('#an-tab-sens').click();
  await page.locator('#an-sens-out').selectOption({ label: 'mm per pixel' });
  await page.locator('#an-sens-run').click();
  const rows = page.locator('#an-sens-body tr');
  await expect(page.locator('#an-sens-plot svg')).toBeVisible();
  const elasticity = async (name) => Number(await rows.filter({ hasText: name }).locator('td').nth(4).textContent());
  expect(Math.abs((await elasticity('Working distance')) - 1)).toBeLessThan(0.02);
  expect(Math.abs((await elasticity('Pitch')) - 1)).toBeLessThan(0.02);
  expect(Math.abs((await elasticity('Focal')) + 1)).toBeLessThan(0.03);
  await expect(page.locator('#fs-mmpx')).toHaveText(before); // inputs restored
});

test('engineering analysis: Monte Carlo and trade space run and restore the design', async ({ page }) => {
  await page.goto('industrial/fov-solver/');
  const wd = await page.locator('#fs-wd').inputValue();
  await page.locator('#an-tab-mc').click();
  await page.locator('#an-mc-out').selectOption({ label: 'mm per pixel' });
  await page.locator('#an-mc-n').selectOption('200');
  await page.locator('#an-mc-op').selectOption('<=');
  await page.locator('#an-mc-limit').fill('0.18');
  await page.locator('#an-mc-run').click();
  await expect(page.locator('#an-mc-progress')).toContainText('Done: 200 samples');
  const mean = Number((await page.locator('#an-mc-stats .metric').first().locator('.v').textContent()));
  expect(Math.abs(mean - 0.1714) / 0.1714).toBeLessThan(0.03);
  await expect(page.locator('#an-mc-stats .metric').nth(3).locator('.v')).toHaveText(/%$/);
  expect(await page.locator('#fs-wd').inputValue()).toBe(wd);
  await page.locator('#an-tab-trade').click();
  await page.locator('#an-tn').selectOption('8');
  await page.locator('#an-trade-run').click();
  await expect(page.locator('#an-trade-plot .an-cell')).toHaveCount(64);
  expect(await page.locator('#fs-wd').inputValue()).toBe(wd);
  await page.locator('#an-trade-plot .an-cell').last().click();
  await expect(page.locator('#fs-wd')).not.toHaveValue(wd);
});

test('design-review report collects System, requirements and tool results', async ({ page }) => {
  // Use two tools and set a failing requirement on one.
  await page.goto('industrial/fov-solver/');
  await page.locator('#an-req-add').click();
  const row = page.locator('#an-req-body tr[data-i]').first();
  await row.locator('.an-r-metric').selectOption('mm per pixel');
  await row.locator('.an-r-op').selectOption('<=');
  await row.locator('.an-r-value').fill('0.1');
  await page.waitForTimeout(600); // snapshot debounce
  await page.goto('tools/mtf/');
  await page.waitForTimeout(600);
  await page.goto('report/');
  const doc = page.locator('#report-doc');
  await expect(doc.locator('h2:not(.rp-title)')).toHaveCount(4); // cover title is an h2 (the page has its own h1)
  await expect(doc).toContainText('640 × 480 px');
  await expect(doc.locator('.rp-verdict')).toHaveText('0 of 1 requirements met · 1 not met');
  await expect(doc.locator('.rp-tool h3')).toHaveCount(2);
  await expect(doc.locator('.rp-tool h3').first()).toContainText('MTF budget'); // catalog order
  await page.locator('#rp-system').fill('Gate camera');
  await expect(doc.locator('.rp-sub')).toHaveText('Gate camera');
  await page.locator('#rp-tools input[type=checkbox]').first().uncheck();
  await expect(doc.locator('.rp-tool h3')).toHaveCount(1);
  const download = page.waitForEvent('download');
  await page.locator('#rp-word').click();
  expect((await download).suggestedFilename()).toBe('gate-camera.doc');
});

test('range calculator: engineering analysis on the STANAG model', async ({ page }) => {
  await page.goto('./?res=640x480&pitch=12&fl=35&t=HumanHeight&mode=stanag&p=50&tsk=dri&mm=calculated&netd=0.05&atm=stanag-good&dt0=2&bg=288');
  await page.waitForLoadState('load');
  // Requirement on the STANAG identification range shows on its report card.
  await page.locator('#an-req-add').click();
  const row = page.locator('#an-req-body tr[data-i]').first();
  await row.locator('.an-r-metric').selectOption('STANAG identification range (km)');
  await row.locator('.an-r-value').fill('0.5');
  await expect(page.locator('#report-content .report-item').nth(2)).toHaveClass(/req-pass/);
  await expect(page.locator('#report-content .report-item').nth(2).locator('.req-badge')).toContainText('≥ 0.5');
  // Sensitivity: a longer lens extends the range; NETD shortens it.
  await page.locator('#an-tab-sens').click();
  await page.locator('#an-sens-out').selectOption({ label: 'STANAG identification range (km)' });
  await page.locator('#an-sens-run').click();
  const rows = page.locator('#an-sens-body tr');
  await expect(rows.filter({ hasText: 'Focal length' })).toHaveCount(1);
  expect(Number(await rows.filter({ hasText: 'Focal length' }).locator('td').nth(4).textContent())).toBeGreaterThan(0.3);
  expect(Number(await rows.filter({ hasText: 'NETD' }).locator('td').nth(4).textContent())).toBeLessThan(0);
  // Monte Carlo
  await page.locator('#an-tab-mc').click();
  await page.locator('#an-mc-n').selectOption('500');
  await page.locator('#an-mc-run').click();
  await expect(page.locator('#an-mc-progress')).toContainText('Done: 500 samples');
  // Trade space: click a cell → loads pitch and focal into the calculator controls.
  await page.locator('#an-tab-trade').click();
  await page.locator('#an-tn').selectOption('8');
  await page.locator('#an-trade-run').click();
  await expect(page.locator('#an-trade-plot .an-cell')).toHaveCount(64);
  await page.locator('#an-trade-plot .an-cell').last().click();
  await expect(page.locator('#pixel-pitch-buttons button.selected')).toHaveAttribute('data-value', 'custom');
  await expect(page).toHaveURL(/fl=70/); // focal ×2 at the top-right cell
});

test('a chosen preset survives the analysis probe of System fields', async ({ page }) => {
  await page.goto('tools/sensor/');
  await page.waitForLoadState('load');
  await page.locator('#sys-preset-sensor').selectOption('flir-boson-640'); // shares specs with a generic entry
  await page.waitForTimeout(900); // snapshot debounce + relevance probe
  await expect(page.locator('#sys-preset-sensor')).toHaveValue('flir-boson-640');
});

test('TTP tool: system CTF chain mode responds to display and turbulence', async ({ page }) => {
  await page.goto('tools/ttp-range/');
  const r50 = async () => Number((await page.locator('#tp-r50').textContent()).replace(/[^\d.]/g, ''));
  const mrt = await r50();
  await page.locator('#tp-model').selectOption('ctf');
  await expect(page.locator('#tp-r50')).not.toHaveText(mrt.toFixed(3) + ' km');
  const ctf = await r50();
  expect(ctf).toBeGreaterThan(0);
  await page.locator('#tp-lum').fill('1');
  await expect.poll(r50).toBeLessThan(ctf);
  await page.locator('#tp-lum').fill('34');
  await page.locator('#tp-cn2').selectOption('1e-12');
  await expect.poll(r50).toBeLessThan(ctf);
  const steps = await page.locator('[data-ex]').allTextContents();
  expect(steps.length).toBe(6);
  expect(steps.every((x) => x !== '—' && !/NaN|undefined/.test(x))).toBe(true);
  await expect(page.locator('[data-ex]').nth(1)).toContainText('SMAG');
});

test('light theme stays light under Chrome forced dark mode', async ({ browserName, baseURL }) => {
  test.skip(browserName !== 'chromium');
  test.setTimeout(90000); // launches a second Chrome; slow under parallel load
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ args: ['--enable-features=WebContentsForceDark'], ...(process.env.CI ? {} : { channel: 'chrome' }) });
  const page = await browser.newPage({ colorScheme: 'dark' });
  await page.goto(baseURL + 'tools/');
  await page.locator('#theme-light').click();
  await page.waitForTimeout(500);
  const { default: sharp } = await import('sharp');
  const { data } = await sharp(await page.screenshot({ clip: { x: 600, y: 400, width: 1, height: 1 } })).raw().toBuffer({ resolveWithObject: true });
  expect(data[0]).toBeGreaterThan(200); // light background, not force-darkened
  expect(await page.locator('meta[name="theme-color"]').first().getAttribute('content')).toBe('#f4f6fa');
  await browser.close();
});

test('range overview shows D/R/I for every selected target', async ({ page }) => {
  await page.goto('./?res=640x480&pitch=12&fl=35,50&t=HumanHeight,SmallVehicle&mode=stanag&p=50&tsk=dri&mm=calculated&netd=0.05&atm=stanag-good&dt0=2&bg=288');
  const bars = page.locator('#chart-content .ov-bar');
  await expect(page.locator('#chart-target')).toHaveValue('all');
  await expect(bars).toHaveCount(2 * 2 * 3);
  await expect(page.locator('#chart-content svg')).toContainText('Small vehicle');
  await expect(page.locator('#chart-content svg')).toContainText('Human (1.8 m)');
  // D/O/R/I adds Orientation for every target
  await page.locator('#stanag-taskset-buttons button[data-value="dori"]').click();
  await expect(bars).toHaveCount(2 * 2 * 4);
  // Focus on one target; the choice is kept in the URL
  await page.locator('#chart-target').selectOption({ label: 'Small vehicle / boat (2.3 m)' });
  await expect(bars).toHaveCount(2 * 4);
  await expect(page).toHaveURL(/ct=1/);
});
