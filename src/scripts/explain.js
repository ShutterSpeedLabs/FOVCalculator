/* Fill the "Show working" steps rendered by components/Explain.astro.
   Each value is either a string, or [substitution, result] which renders as
   "substitution = **result**". Text only (no HTML), so input is safe. */

/**
 * @param {Array<string | [string, string]>} values one entry per step, in order
 */
export function explain(values) {
  const slots = document.querySelectorAll('[data-ex]');
  slots.forEach((slot, i) => {
    const value = values[i];
    slot.replaceChildren();
    if (value === undefined) { slot.textContent = '—'; return; }
    if (Array.isArray(value)) {
      const [substitution, result] = value;
      slot.append(document.createTextNode(substitution + ' = '));
      const strong = document.createElement('strong');
      strong.textContent = result;
      slot.append(strong);
    } else {
      slot.textContent = value;
    }
  });
}
