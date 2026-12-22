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
