/* Header search: a modal combobox over the tool catalog.
   Opens with the header button, "/" or Ctrl/Cmd+K. The catalog is loaded on
   first open so pages that never search don't pay for it. */
import { BASE } from '../lib/url.js';

const dialog = document.getElementById('search-dialog');
const input = document.getElementById('search-input');
const list = document.getElementById('search-results');
const opener = document.getElementById('search-open');

let catalog = null;
let results = [];
let active = 0;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

async function load() {
  catalog ??= await import('../lib/catalog.js');
  return catalog;
}

function render() {
  const { searchTools, categoryLabel, TASKS, TOOLS } = catalog;
  const query = input.value.trim();
  if (query) {
    results = searchTools(query).slice(0, 12).map((t) => ({ href: BASE + t.path, title: t.name, meta: categoryLabel(t.category), text: t.text }));
  } else {
    const byPath = new Map(TOOLS.map((t) => [t.path, t]));
    results = TASKS.map((task) => ({ href: BASE + task.path, title: task.label, meta: 'Start here · ' + byPath.get(task.path).name, text: task.hint }));
  }
  active = Math.min(active, Math.max(0, results.length - 1));
  list.innerHTML = results.length
    ? (query ? '' : '<li class="search-group" role="presentation">Start with a task</li>') +
      results.map((r, i) =>
        '<li role="option" id="search-opt-' + i + '" aria-selected="' + (i === active) + '">' +
        '<a href="' + esc(r.href) + '" tabindex="-1"><span class="search-title">' + esc(r.title) + '</span>' +
        '<span class="search-meta">' + esc(r.meta) + '</span><span class="search-text">' + esc(r.text) + '</span></a></li>').join('')
    : '<li class="search-empty" role="presentation">No tool matches “' + esc(query) + '”. Try a quantity (SNR, MTF, FOV) or a component (lens, laser, encoder).</li>';
  input.setAttribute('aria-activedescendant', results.length ? 'search-opt-' + active : '');
}

function move(delta) {
  if (!results.length) return;
  active = (active + delta + results.length) % results.length;
  list.querySelectorAll('[role=option]').forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
  input.setAttribute('aria-activedescendant', 'search-opt-' + active);
  document.getElementById('search-opt-' + active)?.scrollIntoView({ block: 'nearest' });
}

async function open() {
  if (!dialog || dialog.open) return;
  dialog.showModal();
  input.select();
  await load();
  render();
}

function isTyping(target) {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

if (dialog && input && list) {
  opener?.addEventListener('click', open);
  document.getElementById('search-close')?.addEventListener('click', () => dialog.close());
  document.addEventListener('keydown', (event) => {
    const combo = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
    if (combo || (event.key === '/' && !isTyping(event.target) && !dialog.open)) {
      event.preventDefault();
      open();
    }
  });
  input.addEventListener('input', () => { active = 0; if (catalog) render(); });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); move(1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); move(-1); }
    else if (event.key === 'Enter' && results[active]) { event.preventDefault(); window.location.href = results[active].href; }
  });
  list.addEventListener('mousemove', (event) => {
    const li = event.target.closest('[role=option]');
    if (!li) return;
    const i = Number(li.id.replace('search-opt-', ''));
    if (i !== active) move(i - active);
  });
  // Clicking the backdrop (the dialog element itself, outside its content) closes it.
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => opener?.focus());
}
