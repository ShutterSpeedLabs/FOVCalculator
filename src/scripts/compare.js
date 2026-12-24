/* A/B comparison on any ToolLayout page: pin the current design as A,
   change inputs (B follows them live) and compare every result. */
import { parseDisplayedNumber } from '../lib/teach.js';
import { formatNumber } from '../lib/format.js';
import { allInputs, metrics, metricName, metricValue, labelFor, inputDisplay, setValue } from './page-model.js';

const panel = document.getElementById('ab-panel');
const bar = document.getElementById('ab-bar');
const body = document.getElementById('ab-results');
const status = document.getElementById('ab-status');
const inputsNote = document.getElementById('ab-inputs');
const KEY = 'fov-ab:' + window.location.pathname;

let pinned = null;

const capture = () => ({
  inputs: allInputs().map((el) => ({ id: el.id, value: el.value, display: inputDisplay(el), ...labelFor(el) })),
  results: metrics().map((m) => ({ name: metricName(m), value: metricValue(m) })),
});

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** "+12.3 %" style change between two displayed values, or a word change. */
function change(a, b) {
  if (a === b) return { text: 'same', cls: 'ab-same' };
  const x = parseDisplayedNumber(a);
  const y = parseDisplayedNumber(b);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { text: 'changed', cls: '' };
  const diff = y - x;
  const pct = x !== 0 ? (diff / Math.abs(x)) * 100 : NaN;
  const sign = diff > 0 ? '+' : '';
  return {
    text: sign + formatNumber(diff, 3) + (Number.isFinite(pct) ? ' (' + sign + formatNumber(pct, 1) + ' %)' : ''),
    cls: diff > 0 ? 'ab-up' : diff < 0 ? 'ab-down' : 'ab-same',
  };
}

function render() {
  if (!pinned) return;
  const now = capture();
  body.innerHTML = now.results.map((r, i) => {
    const a = pinned.results[i]?.value ?? '—';
    const c = change(a, r.value);
    return '<tr><td>' + esc(r.name) + '</td><td>' + esc(a) + '</td><td>' + esc(r.value) + '</td><td class="' + c.cls + '">' + esc(c.text) + '</td></tr>';
  }).join('');
  const changed = now.inputs.filter((x) => {
    const a = pinned.inputs.find((p) => p.id === x.id);
    return a && a.value !== x.value;
  }).map((x) => {
    const a = pinned.inputs.find((p) => p.id === x.id);
    return x.name + ': ' + a.display + ' → ' + x.display + (x.unit ? ' ' + x.unit : '');
  });
  inputsNote.textContent = changed.length ? 'Changed since A — ' + changed.join(' · ') : 'No inputs changed yet: edit any input to create design B.';
}

function pin(snapshot) {
  pinned = snapshot;
  try { sessionStorage.setItem(KEY, JSON.stringify(pinned)); } catch { /* ignore */ }
  panel.hidden = false;
  bar.classList.add('pinned');
  status.textContent = 'Design A pinned. Change inputs to see B.';
  render();
}

function clear() {
  pinned = null;
  try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
  panel.hidden = true;
  bar.classList.remove('pinned');
  status.textContent = 'Compare two designs: pin this one as A, then change any input.';
}

if (panel && bar && body) {
  document.getElementById('ab-pin')?.addEventListener('click', () => pin(capture()));
  document.getElementById('ab-swap')?.addEventListener('click', () => pin(capture()));
  document.getElementById('ab-clear')?.addEventListener('click', clear);
  document.getElementById('ab-restore')?.addEventListener('click', () => {
    if (!pinned) return;
    for (const saved of pinned.inputs) {
      const el = document.getElementById(saved.id);
      if (el && el.value !== saved.value) setValue(el, saved.value);
    }
  });
  // Renderers run on the same input event; read the results after them.
  const console_ = document.querySelector('.console');
  console_?.addEventListener('input', () => setTimeout(render, 0));
  console_?.addEventListener('change', () => setTimeout(render, 0)); // presets
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (saved?.results) setTimeout(() => pin(saved), 0);
  } catch { /* ignore */ }
}
