/* Reads the shared structure of a ToolLayout page: inputs, labels and results.
   Used by teacher tools and A/B comparison. */

export const textOf = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** Inputs that define the problem: the tool's fields and the System fields. */
export const allInputs = () => [...(document.querySelector('.console')?.querySelectorAll('input.field-input, select.field-input') ?? [])]
  .filter((el) => el.id && !el.closest('#teach-panel') && !el.classList.contains('preset-select'));

export const isSystem = (el) => el.id.startsWith('sys-');

/** The result cards in the summary strip. */
export const metrics = () => [...document.querySelectorAll('.dashboard .summary-strip .metric')];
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
