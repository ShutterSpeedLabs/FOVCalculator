/* Pages, navigation, SEO metadata, layout and accessibility (cases P-… and L-…). */
import { test, expect } from '@playwright/test';
import { runArea } from '../lib/runner.mjs';
import { TOOL_PATHS, STATIC_PAGES, watchErrors, expectSaneOutputs } from '../lib/helpers.mjs';

const ALL_PAGES = [...new Set([...STATIC_PAGES, ...TOOL_PATHS])];
const open = (page, p) => page.goto(p || './');

runArea('pages', {
  'P-01': async ({ page }) => {
    for (const p of ALL_PAGES) {
      const errors = watchErrors(page);
      const res = await open(page, p);
      expect.soft(res?.status(), `${p || '/'} status`).toBe(200);
      await page.waitForLoadState('load');
      expect.soft(await page.locator('h1').count(), `${p || '/'} h1 count`).toBe(1);
      expect.soft(errors, `${p || '/'} errors`).toEqual([]);
      page.removeAllListeners('pageerror');
      page.removeAllListeners('console');
    }
  },
  'P-02': async ({ page }) => {
    const res = await page.goto('does-not-exist/');
    expect(res?.status()).toBe(404);
    await expect(page.locator('h1')).toContainText('404');
  },
  'P-03': async ({ page, isMobile, baseURL }) => {
    await page.goto('./');
    // Works for any base path (/FOVCalculator/ on GitHub Pages, / on Hostinger).
    const basePath = new URL(baseURL).pathname;
    const targets = [['Tools', 'tools/'], ['Industrial', 'industrial/'], ['Report', 'report/'], ['Method & references', 'method/'], ['Calculator', '']];
    for (const [label, sub] of targets) {
      const link = page.locator('.topnav a', { hasText: label }).first();
      if (isMobile) await link.scrollIntoViewIfNeeded();
      await link.click();
      await expect.poll(() => new URL(page.url()).pathname, label).toBe(basePath + sub);
      await expect(page.locator('.topnav a[aria-current=page]')).toHaveText(label);
    }
  },
  'P-04': async ({ page }) => {
    const titles = new Map();
    for (const p of ALL_PAGES) {
      await open(page, p);
      const meta = await page.evaluate(() => ({
        title: document.title,
        desc: document.querySelector('meta[name=description]')?.getAttribute('content') ?? '',
        canonical: document.querySelector('link[rel=canonical]')?.getAttribute('href') ?? '',
      }));
      expect.soft(meta.title, `${p} title`).not.toBe('');
      expect.soft(meta.desc.length, `${p} description`).toBeGreaterThan(30);
      expect.soft(meta.canonical, `${p} canonical`).toMatch(/^https?:\/\//);
      expect.soft(titles.has(meta.title), `${p} title duplicates ${titles.get(meta.title)}`).toBe(false);
      titles.set(meta.title, p);
    }
  },
  'P-05': async ({ page }) => {
    for (const p of TOOL_PATHS) {
      await open(page, p);
      await page.waitForLoadState('load');
      await expectSaneOutputs(page, p || 'calculator');
    }
  },
  'P-06': async ({ page, request }) => {
    const links = new Set();
    for (const p of ['tools/', 'industrial/']) {
      await page.goto(p);
      for (const href of await page.locator('a.tool-card').evaluateAll((as) => as.map((a) => a.href))) links.add(href);
    }
    for (const href of links) {
      const res = await request.get(href);
      expect.soft(res.status(), href).toBe(200);
    }
    await page.goto('tools/');
    expect(await page.locator('a.tool-card').count()).toBe(TOOL_PATHS.length);
  },
});

runArea('layout', {
  'L-01': async ({ page }) => {
    for (const p of ALL_PAGES) {
      await open(page, p);
      await page.waitForLoadState('load');
      const { sw, vw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: window.innerWidth }));
      expect.soft(sw, `${p || '/'} scrollWidth ${sw} > viewport ${vw}`).toBeLessThanOrEqual(vw + 1);
    }
  },
  'L-02': async ({ page }) => {
    for (const p of ALL_PAGES) {
      await open(page, p);
      const unnamed = await page.evaluate(() => [...document.querySelectorAll('input, select, textarea')]
        .filter((el) => el.type !== 'hidden' && !el.hidden && el.offsetParent !== null)
        .filter((el) => !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || (el.id && document.querySelector(`label[for="${el.id}"]`)) || el.closest('label')))
        .map((el) => el.id || el.outerHTML.slice(0, 80)));
      expect.soft(unnamed, `${p || '/'} unnamed controls`).toEqual([]);
    }
  },
  'L-03': async ({ page }) => {
    for (const p of ALL_PAGES) {
      await open(page, p);
      const issues = await page.evaluate(() => [
        ...[...document.querySelectorAll('button')].filter((b) => !(b.textContent.trim() || b.getAttribute('aria-label') || b.getAttribute('title'))).map((b) => 'button ' + (b.id || b.outerHTML.slice(0, 60))),
        ...[...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).map((i) => 'img ' + i.src),
      ]);
      expect.soft(issues, `${p || '/'}`).toEqual([]);
    }
  },
  'L-04': async ({ page }) => {
    for (const p of ALL_PAGES) {
      await open(page, p);
      const s = await page.evaluate(() => ({
        h1: document.querySelectorAll('h1').length,
        dialogs: [...document.querySelectorAll('dialog')].filter((d) => !(d.getAttribute('aria-label') || d.getAttribute('aria-labelledby'))).map((d) => d.id),
      }));
      expect.soft(s.h1, `${p || '/'} h1`).toBe(1);
      expect.soft(s.dialogs, `${p || '/'} unnamed dialogs`).toEqual([]);
    }
  },
  'L-05': async ({ page }) => {
    await page.goto('tools/mtf/');
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.console')).toBeHidden();
    await expect(page.locator('.topbar')).toBeHidden();
    await expect(page.locator('.summary-strip').first()).toBeVisible();
  },
});
