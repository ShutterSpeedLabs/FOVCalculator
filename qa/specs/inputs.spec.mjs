/* Input fuzzing on every page (cases I-…). Runs inside the page for speed:
   set a value, let the page react, scan every output for bad text, restore. */
import { test, expect } from '@playwright/test';
import { runArea } from '../lib/runner.mjs';
import { TOOL_PATHS, watchErrors } from '../lib/helpers.mjs';

const EDGE_VALUES = ['0', '-1', '1e-9', '1e9', '', 'abc'];

/** In-page fuzz: returns a list of human-readable problems. */
async function fuzzPage(page, mode) {
  return page.evaluate(([edge, mode]) => {
    const BAD = /NaN|undefined|\[object Object\]/;
    const problems = [];
    let checked = 0;
    const errors = [];
    const onErr = (e) => errors.push(e.message || String(e));
    window.addEventListener('error', onErr);
    const outputsText = () => [...document.querySelectorAll('.dashboard .summary-strip:not(.an-stats) .metric .v, .dashboard table.data td, [data-ex], #result, #report-content')]
      .map((el) => el.textContent).join(' | ');
    const fire = (el) => { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
    const inputs = [...document.querySelectorAll('.console input.field-input, .console select.field-input')]
      .filter((el) => el.id && !el.closest('#teach-panel') && !el.classList.contains('preset-select') && !el.closest('.mrtd'));
    for (const el of inputs) {
      const original = el.value;
      const values = mode === 'selects'
        ? (el.tagName === 'SELECT' ? [...el.options].map((o) => o.value) : [])
        : (el.tagName === 'SELECT' ? [] : edge);
      for (const v of values) {
        errors.length = 0;
        checked++;
        el.value = v;
        fire(el);
        const text = outputsText();
        const m = text.match(BAD);
        if (m) problems.push(`#${el.id} = "${v}" → output contains "${m[0]}" near "${text.slice(Math.max(0, m.index - 40), m.index + 20)}"`);
        if (errors.length) problems.push(`#${el.id} = "${v}" → JS error: ${errors.join('; ')}`);
      }
      el.value = original;
      fire(el);
    }
    window.removeEventListener('error', onErr);
    return { problems, checked };
  }, [EDGE_VALUES, mode]);
}

async function fuzzAll(page, mode) {
  test.setTimeout(15 * 60_000);
  const all = [];
  let checked = 0;
  for (const p of TOOL_PATHS) {
    const errors = watchErrors(page);
    await page.goto(p || './');
    await page.waitForLoadState('load');
    const { problems, checked: n } = await fuzzPage(page, mode);
    checked += n;
    await page.waitForTimeout(100); // let deferred handlers (analysis, snapshots) run
    all.push(...problems.map((x) => `${p || 'calculator'}: ${x}`), ...errors.map((e) => `${p || 'calculator'}: ${e}`));
    page.removeAllListeners('pageerror');
    page.removeAllListeners('console');
  }
  test.info().annotations.push({ type: 'checked', description: `${checked} input/value combinations on ${TOOL_PATHS.length} pages` });
  expect(checked, 'fuzzing exercised inputs').toBeGreaterThan(TOOL_PATHS.length);
  expect(all, `${all.length} problems:\n` + all.slice(0, 40).join('\n')).toEqual([]);
}

// Negative control: proves the fuzzer detects a page that renders NaN.
test('fuzzer detects an injected NaN (self-test)', async ({ page }) => {
  await page.goto('tools/mtf/');
  await page.evaluate(() => {
    const el = document.getElementById('mtf-fnumber');
    el.addEventListener('input', () => { if (el.value === '-1') document.getElementById('mtf-cutoff').textContent = 'NaN'; });
  });
  const { problems } = await fuzzPage(page, 'numbers');
  expect(problems.some((x) => x.includes('#mtf-fnumber = "-1"') && x.includes('NaN'))).toBe(true);
});

runArea('inputs', {
  'I-01': async ({ page }) => fuzzAll(page, 'numbers'),
  'I-02': async ({ page }) => fuzzAll(page, 'selects'),
});
