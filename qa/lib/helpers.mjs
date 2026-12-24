/* Shared helpers for the QA specs. Everything reads the generic page structure
   that every FOVLab tool page uses, so new tools are covered automatically:
     inputs   .console input.field-input / select.field-input (ids: tool inputs + sys-*)
     results  .dashboard .summary-strip:not(.an-stats) .metric  (.k label, .v value)
     table    #x-table or the first table.data in the dashboard
     working  [data-ex] (one per step of "Show working") */
import { expect } from '@playwright/test';
import { TOOLS } from '../../src/lib/catalog.js';

/** Every page with a calculator, from the site catalog ('' = range calculator). */
export const TOOL_PATHS = TOOLS.map((t) => t.path);
export const TOOL_PAGES = TOOLS.filter((t) => t.path !== '');
export const STATIC_PAGES = ['', 'tools/', 'industrial/', 'method/', 'privacy/', 'report/'];

/** Collect console errors and uncaught exceptions for a page. */
export function watchErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  return errors;
}

/** Fresh state: clear storage so earlier tests can't leak saved inputs. */
export async function freshPage(page) {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('qa-cleared')) {
      localStorage.clear();
      sessionStorage.setItem('qa-cleared', '1');
    }
  });
}

/** Read everything a tool page outputs. */
export async function readOutputs(page) {
  return page.evaluate(() => {
    const txt = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const metrics = [...document.querySelectorAll('.dashboard .summary-strip:not(.an-stats) .metric')]
      .map((m) => ({ k: txt(m.querySelector('.k')), v: txt(m.querySelector('.v')) }));
    const tableEl = document.getElementById('x-table')?.closest('table') ?? document.querySelector('.dashboard table.data');
    const table = tableEl ? [...tableEl.querySelectorAll('tbody tr')].map((r) => [...r.querySelectorAll('td')].map(txt)) : [];
    const working = [...document.querySelectorAll('[data-ex]')].map(txt);
    return { metrics, table, working };
  });
}

/** Read the problem inputs (tool + System) with their constraints. */
export async function readInputs(page) {
  return page.evaluate(() => [...document.querySelectorAll('.console input.field-input, .console select.field-input')]
    .filter((el) => el.id && !el.closest('#teach-panel') && !el.classList.contains('preset-select'))
    .map((el) => ({
      id: el.id,
      tag: el.tagName,
      type: el.type,
      value: el.value,
      min: el.min, max: el.max, step: el.step,
      options: el.tagName === 'SELECT' ? [...el.options].map((o) => o.value) : [],
    })));
}

/** Set an input exactly as a user would (fires the input event the page listens to). */
export async function setInput(page, id, value) {
  await page.evaluate(([i, v]) => {
    const el = document.getElementById(i);
    el.value = String(v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, [id, value]);
}

/** Text that must never appear in rendered results. */
export const BAD_TEXT = /NaN|undefined|\[object Object\]|null(?![a-z])/;

/** Assert a page's outputs are complete and sane. */
export async function expectSaneOutputs(page, where = '') {
  const out = await readOutputs(page);
  for (const m of out.metrics) {
    expect.soft(m.v, `${where} metric "${m.k}" is empty`).not.toBe('');
    expect.soft(m.v, `${where} metric "${m.k}" shows "${m.v}"`).not.toMatch(BAD_TEXT);
  }
  for (const row of out.table) for (const c of row) expect.soft(c, `${where} table cell "${c}"`).not.toMatch(BAD_TEXT);
  for (const [i, w] of out.working.entries()) {
    expect.soft(w, `${where} working step ${i + 1} not filled`).not.toBe('—');
    expect.soft(w, `${where} working step ${i + 1} shows "${w}"`).not.toMatch(BAD_TEXT);
  }
  return out;
}

/**
 * Compare two rendered strings: words must match exactly; numbers may differ by
 * a relative tolerance (browsers can round the last digit differently).
 */
export function sameText(actual, expected, relTol = 2e-3) {
  const tok = (s) => String(s).replace(/,(?=\d{3})/g, '').match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?|[^\d\s-]+|-/gi) ?? [];
  const a = tok(actual), e = tok(expected);
  if (a.length !== e.length) return false;
  return a.every((x, i) => {
    const nx = Number(x), ne = Number(e[i]);
    if (Number.isFinite(nx) && Number.isFinite(ne) && /\d/.test(x) && /\d/.test(e[i])) {
      return nx === ne || Math.abs(nx - ne) <= Math.max(Math.abs(ne) * relTol, 1e-12) || Math.abs(nx - ne) <= unitInLast(e[i]);
    }
    return x === e[i];
  });
}
/** One unit in the last shown decimal place, e.g. "0.1714" → 0.0001. */
function unitInLast(s) {
  const d = (String(s).split('.')[1] ?? '').replace(/e.*/i, '').length;
  return 10 ** -d * 1.0001;
}
