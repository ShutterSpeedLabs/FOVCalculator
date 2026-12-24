/* GOLDEN OUTPUTS — every tool page and the range calculator, for fixed inputs.
   Each input set is a URL (tools read their inputs and the System config from the
   query string), so anyone can open it and see the expected numbers.
   Compare:  npm run qa -- golden
   Re-record after an INTENDED change:  npm run qa:update-golden   (then review the git diff!) */
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOOL_PAGES, readInputs, readOutputs, sameText, watchErrors, BAD_TEXT } from '../lib/helpers.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const GOLDEN_DIR = path.join(here, '..', 'golden');
const UPDATE = process.env.UPDATE_GOLDEN === '1';
const goldenFile = (p) => path.join(GOLDEN_DIR, (p || 'calculator').replace(/\/$/, '').replace(/\//g, '__') + '.json');

/** Shifted value for a numeric input, respecting min/max/step. */
function shifted(inp, factor) {
  const v = Number(inp.value);
  if (!Number.isFinite(v)) return inp.value;
  let x = v === 0 ? (Number(inp.step) || 1) * (factor > 1 ? 2 : 1) : v * factor;
  const step = Number(inp.step);
  if (Number.isFinite(step) && step >= 1 && Number.isInteger(step)) x = Math.round(x / step) * step;
  if (inp.min !== '' && Number.isFinite(Number(inp.min))) x = Math.max(Number(inp.min), x);
  if (inp.max !== '' && Number.isFinite(Number(inp.max))) x = Math.min(Number(inp.max), x);
  return String(Number(x.toPrecision(6)));
}

const SYSTEM_SETS = {
  high: { res: '1280x1024', pitch: '15', focal: '50', wl: '4', range: '3' },
  low: { res: '320x240', pitch: '17', focal: '19', wl: '10', range: '1.2' },
};

async function buildSets(page, toolPath) {
  await page.goto(toolPath);
  await page.waitForLoadState('load');
  const inputs = (await readInputs(page)).filter((i) => !i.id.startsWith('sys-'));
  const set = (name, factor, optionShift, sys) => {
    const q = new URLSearchParams(sys);
    for (const inp of inputs) {
      if (inp.tag === 'SELECT') {
        const i = inp.options.indexOf(inp.value);
        q.set(inp.id, inp.options[(i + optionShift + inp.options.length) % inp.options.length]);
      } else q.set(inp.id, shifted(inp, factor));
    }
    return { name, url: toolPath + '?' + q.toString() };
  };
  return [
    { name: 'defaults', url: toolPath },
    set('shifted-up', 1.5, 1, SYSTEM_SETS.high),
    set('shifted-down', 0.6, -1, SYSTEM_SETS.low),
  ];
}

function compare(actual, expected, label) {
  const diffs = [];
  const cmp = (a, e, where) => { if (!sameText(a, e)) diffs.push(`${where}: expected "${e}" but got "${a}"`); };
  expected.metrics.forEach((m, i) => cmp(actual.metrics[i]?.v ?? '(missing)', m.v, `metric "${m.k}"`));
  if (actual.metrics.length !== expected.metrics.length) diffs.push(`metric count ${actual.metrics.length} ≠ ${expected.metrics.length}`);
  expected.table.forEach((row, r) => row.forEach((c, k) => cmp(actual.table[r]?.[k] ?? '(missing)', c, `table row ${r + 1} col ${k + 1}`)));
  if (actual.table.length !== expected.table.length) diffs.push(`table rows ${actual.table.length} ≠ ${expected.table.length}`);
  expected.working.forEach((w, i) => cmp(actual.working[i] ?? '(missing)', w, `working step ${i + 1}`));
  expect(diffs, `${label} differs from golden:\n  ` + diffs.slice(0, 15).join('\n  ')).toEqual([]);
}

test.describe('golden outputs — tool pages', () => {
  for (const tool of TOOL_PAGES) {
    test(`G-${tool.path} ${tool.name}`, async ({ page }) => {
      const errors = watchErrors(page);
      const file = goldenFile(tool.path);
      let golden = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
      const sets = UPDATE || !golden ? await buildSets(page, tool.path) : golden.sets.map(({ name, url }) => ({ name, url }));
      const recorded = [];
      for (const s of sets) {
        await page.goto(s.url);
        await page.waitForLoadState('load');
        const out = await readOutputs(page);
        for (const m of out.metrics) expect.soft(m.v, `${s.name}: metric "${m.k}"`).not.toMatch(BAD_TEXT);
        if (UPDATE || !golden) recorded.push({ ...s, ...out });
        else compare(out, golden.sets.find((g) => g.name === s.name), `${tool.path} [${s.name}] (${s.url})`);
      }
      if (UPDATE || !golden) {
        test.skip(test.info().project.name !== 'chromium-desktop', 'goldens are recorded in Chromium only');
        fs.mkdirSync(GOLDEN_DIR, { recursive: true });
        golden = { page: tool.path, name: tool.name, recordedWith: 'chromium', sets: recorded };
        fs.writeFileSync(file, JSON.stringify(golden, null, 2) + '\n');
      }
      expect(errors, 'console/page errors').toEqual([]);
    });
  }
});

/* ---------------- Range calculator ---------------- */
const CALC_SETS = [
  { name: 'stanag-default', url: '' },
  { name: 'stanag-multi', url: '?res=640x512&pitch=17&fl=25,50,100&t=HumanHeight,SmallVehicle,Stanag&mode=stanag&p=70&tsk=dori&mm=calculated&netd=0.04&atm=10&dt0=2&bg=288' },
  { name: 'johnson-legacy', url: '?res=1280x1024&pitch=12&fl=35,75&t=HumanWidth,Custom&ts=1.2&mode=legacy&p=90&tsk=dri&mm=calculated&netd=0.05&atm=off&dt0=3&bg=300' },
  { name: 'stanag-limited-custom-vis', url: '?res=384x288&pitch=10&fl=13,70&t=Stanag&mode=stanag&p=50&tsk=dri&mm=calculated&netd=0.08&atm=custom&vis=3.5&dt0=1.5&bg=290' },
];

async function readCalculator(page) {
  return page.evaluate(() => {
    const txt = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const rows = (sel) => [...document.querySelectorAll(sel + ' tbody tr')].map((r) => [...r.querySelectorAll('td')].map(txt));
    return {
      metrics: [...document.querySelectorAll('#summary-strip .metric')].map((m) => ({ k: txt(m.querySelector('.k')), v: txt(m.querySelector('.v')) })),
      table: [...rows('#result'), ...rows('#ranges-content'), ...rows('#criteria-content'),
        ...[...document.querySelectorAll('#report-content .report-item')].map((r) => [txt(r.querySelector('.k')), txt(r.querySelector('.v'))]),
        ...[...document.querySelectorAll('#chart-content .ov-bar title')].map((t) => [txt(t)])],
      working: [...document.querySelectorAll('[data-ex]')].map(txt),
    };
  });
}

test('G-calculator range calculator (4 configurations)', async ({ page }) => {
  const errors = watchErrors(page);
  const file = goldenFile('');
  let golden = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  const recorded = [];
  for (const s of CALC_SETS) {
    await page.goto(s.url || './');
    await page.waitForLoadState('load');
    await expect(page.locator('#ranges-content table')).toBeVisible();
    const out = await readCalculator(page);
    if (UPDATE || !golden) recorded.push({ ...s, ...out });
    else compare(out, golden.sets.find((g) => g.name === s.name), `calculator [${s.name}] (${s.url || '/'})`);
  }
  if (UPDATE || !golden) {
    test.skip(test.info().project.name !== 'chromium-desktop', 'goldens are recorded in Chromium only');
    fs.mkdirSync(GOLDEN_DIR, { recursive: true });
    golden = { page: '', name: 'EO/IR range performance', recordedWith: 'chromium', sets: recorded };
    fs.writeFileSync(file, JSON.stringify(golden, null, 2) + '\n');
  }
  expect(errors, 'console/page errors').toEqual([]);
});
