/* Reads the shared structure of a ToolLayout page: inputs, labels and results.
   Used by teacher tools and A/B comparison. */

export const textOf = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** Inputs that define the problem: the tool's fields and the System fields. */
export const allInputs = () => [...(document.querySelector('.console')?.querySelectorAll('input.field-input, select.field-input') ?? [])]
  .filter((el) => el.id && !el.closest('#teach-panel') && !el.classList.contains('preset-select'));

export const isSystem = (el) => el.id.startsWith('sys-');

/** The result cards in the summary strip. */
export const metrics = () => [...document.querySelectorAll('.dashboard .summary-strip:not(.an-stats) .metric')];
export const metricValue = (m) => m.querySelector('.v')?.textContent.trim() ?? '';
export const metricName = (m) => textOf(m.querySelector('.k'));

export function labelFor(el) {
  const field = el.closest('.field');
  const name = textOf(field?.querySelector('.field-label span')) || el.getAttribute('aria-label') || el.id;
  const unit = textOf(field?.querySelector('.field-label .badge'));
  return { name, unit };
}

/** Display value of an input (option text for selects). */
export const inputDisplay = (el) => (el.tagName === 'SELECT' ? textOf(el.selectedOptions[0]) : el.value);

/** Set a value and let the page react exactly as if the user typed it. */
export function setValue(el, value) {
  el.value = String(value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Current values of every problem input, to restore after an analysis. */
export const snapshot = () => new Map(allInputs().map((el) => [el, el.value]));
export function restore(snap) {
  for (const [el, value] of snap) if (el.value !== value) setValue(el, value);
}

/**
 * Run many what-if evaluations without persisting each one (no storage or URL
 * writes), then put every input back exactly as it was.
 */
export function batch(fn) {
  const snap = snapshot();
  document.documentElement.dataset.batch = '1';
  try {
    return fn();
  } finally {
    restore(snap);
    delete document.documentElement.dataset.batch;
  }
}

export const metricSignature = () => metrics().map(metricValue).join('|');

/** System fields this tool actually uses: perturb each one and watch the results. */
let relevantCache = null;
export function relevantSystemInputs() {
  if (relevantCache) return relevantCache;
  const base = metricSignature();
  const wasBatch = document.documentElement.dataset.batch;
  document.documentElement.dataset.batch = '1';
  relevantCache = allInputs().filter(isSystem).filter((el) => {
    const before = el.value;
    setValue(el, String(Number(before) * 1.37 + 1));
    const changed = metricSignature() !== base;
    setValue(el, before);
    return changed;
  });
  if (!wasBatch) delete document.documentElement.dataset.batch;
  return relevantCache;
}

/** Inputs that matter for analysis: the tool's numeric fields and the System fields it uses. */
export function analysisInputs() {
  const relevant = new Set(relevantSystemInputs());
  return allInputs().filter((el) => el.tagName === 'INPUT' && el.type !== 'checkbox' && (!isSystem(el) || relevant.has(el)));
}
