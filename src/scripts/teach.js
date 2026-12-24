/* Teacher tools on every ToolLayout page.
   Teacher side: random problems, student links, worksheets with answer keys.
   Student side (?teach=1): answer boxes with auto-check, locked givens, reveal.
   Generic: it reads the shared page structure (fields, metrics, working). */
import { seededRandom, randomValue, checkAnswer, teachSettings, assignmentSearch } from '../lib/teach.js';
import { toast } from './toast.js';

const console_ = document.querySelector('.console');
const allInputs = () => [...(console_?.querySelectorAll('input.field-input, select.field-input') ?? [])]
  .filter((el) => el.id && !el.closest('#teach-panel'));
const isSystem = (el) => el.id.startsWith('sys-');
const metrics = () => [...document.querySelectorAll('.dashboard .summary-strip .metric')];
const metricValue = (m) => m.querySelector('.v')?.textContent.trim() ?? '';
const textOf = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

function labelFor(el) {
  const field = el.closest('.field');
  const name = textOf(field?.querySelector('.field-label span')) || el.getAttribute('aria-label') || el.id;
  const unit = textOf(field?.querySelector('.field-label .badge'));
  return { name, unit };
}

function setValue(el, value) {
  el.value = String(value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

const snapshot = () => new Map(allInputs().map((el) => [el, el.value]));
function restore(snap) {
  for (const [el, value] of snap) if (el.value !== value) setValue(el, value);
}

const metricSignature = () => metrics().map(metricValue).join('|');

/** System fields this tool actually uses: perturb each one and watch the results. */
let relevantCache = null;
function relevantSystemInputs() {
  if (relevantCache) return relevantCache;
  const base = metricSignature();
  relevantCache = allInputs().filter(isSystem).filter((el) => {
    const before = el.value;
    setValue(el, String(Number(before) * 1.37 + 1));
    const changed = metricSignature() !== base;
    setValue(el, before);
    return changed;
  });
  return relevantCache;
}

const SENSORS = [[320, 240], [640, 480], [640, 512], [1280, 1024], [1920, 1080], [2448, 2048]];
const PITCHES = [2.2, 3.45, 5, 7.5, 10, 12, 15, 17];
const FOCALS = [8, 12, 16, 25, 35, 50, 75, 100, 150];
const pick = (list, rng) => list[Math.floor(rng() * list.length)];

function randomizeSystem(rng, baseline, relevant) {
  const has = (id) => relevant.some((el) => el.id === id);
  const byId = (id) => relevant.find((el) => el.id === id);
  if (has('sys-width') || has('sys-height')) {
    const [w, h] = pick(SENSORS, rng);
    if (has('sys-width')) setValue(byId('sys-width'), w);
    if (has('sys-height')) setValue(byId('sys-height'), h);
  }
  if (has('sys-pitch')) setValue(byId('sys-pitch'), pick(PITCHES, rng));
  if (has('sys-focal')) setValue(byId('sys-focal'), pick(FOCALS, rng));
  if (has('sys-wl')) {
    // Stay in the same spectral band as the teacher's setting.
    const wl = Number(baseline.get(byId('sys-wl')));
    setValue(byId('sys-wl'), pick(wl < 2 ? [0.45, 0.55, 0.65, 0.85, 1.06] : wl < 6 ? [3.5, 4, 4.5] : [8.5, 10, 11], rng));
  }
  if (has('sys-range')) setValue(byId('sys-range'), randomValue({ value: Number(baseline.get(byId('sys-range'))) || 5, min: 0.1, step: 0.1 }, rng));
}

function randomizeTool(rng) {
  for (const el of allInputs().filter((e) => !isSystem(e))) {
    if (el.tagName === 'SELECT') {
      setValue(el, pick([...el.options], rng).value);
      continue;
    }
    const num = (v) => (v === '' || v == null ? undefined : Number(v));
    const def = num(el.defaultValue) ?? num(el.value) ?? 0;
    setValue(el, randomValue({ value: def, min: num(el.min), max: num(el.max), step: num(el.step) }, rng));
  }
}

/** A displayed result that makes a poor exercise: infinite, missing or not a number. */
const degenerate = (text) => /^-?∞|^—$|NaN|undefined/.test(text.trim());

/** Random problem; re-rolls (up to 12 times) when any result is degenerate,
 *  e.g. a signal outside the filter passband or focus beyond the hyperfocal. */
function randomProblem(rng, baseline) {
  const relevant = relevantSystemInputs();
  for (let attempt = 0; attempt < 12; attempt++) {
    randomizeSystem(rng, baseline, relevant);
    randomizeTool(rng);
    if (!metrics().some((m) => degenerate(metricValue(m)))) return;
  }
}

function readProblem() {
  const relevant = new Set(relevantSystemInputs());
  const givens = allInputs().filter((el) => !isSystem(el) || relevant.has(el)).map((el) => {
    const { name, unit } = labelFor(el);
    const value = el.tagName === 'SELECT' ? textOf(el.selectedOptions[0]) : el.value;
    return { name, value, unit: el.tagName === 'SELECT' ? '' : unit };
  });
  const answers = metrics().map((m) => ({ name: textOf(m.querySelector('.k')), value: metricValue(m), note: textOf(m.querySelector('.s:not([id])')) }));
  const working = [...document.querySelectorAll('.explain-steps li')].map((li) => ({
    what: textOf(li.querySelector('.ex-what')),
    tex: li.querySelector('.ex-tex')?.innerHTML ?? '',
    num: textOf(li.querySelector('.ex-num')),
  }));
  return { givens, answers, working };
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function worksheetHtml(problems, seed) {
  const title = textOf(document.querySelector('.page-head h1'));
  const date = new Date().toLocaleDateString();
  const head = (sub) => '<header class="ws-head"><div><h1>' + esc(title) + '</h1><p>' + sub + '</p></div><p class="ws-meta">FOVLab · set ' + seed + ' · ' + esc(date) + '</p></header>';
  let html = head('Worksheet · ' + problems.length + ' problems · Name: ____________________');
  problems.forEach((p, i) => {
    html += '<section class="ws-problem"><h2>Problem ' + (i + 1) + '</h2><table class="ws-givens"><tbody>' +
      p.givens.map((g) => '<tr><th>' + esc(g.name) + '</th><td>' + esc(g.value) + (g.unit ? ' ' + esc(g.unit) : '') + '</td></tr>').join('') +
      '</tbody></table><p class="ws-find">Find:</p><ol class="ws-blanks">' +
      p.answers.map((a) => '<li><span>' + esc(a.name) + (a.note ? ' <em>(' + esc(a.note) + ')</em>' : '') + '</span><span class="ws-line"></span></li>').join('') +
      '</ol></section>';
  });
  html += '<div class="ws-break"></div>' + head('Answer key with worked solutions');
  problems.forEach((p, i) => {
    html += '<section class="ws-problem ws-key"><h2>Problem ' + (i + 1) + '</h2><ul class="ws-answers">' +
      p.answers.map((a) => '<li><span>' + esc(a.name) + '</span><strong>' + esc(a.value) + '</strong></li>').join('') + '</ul>' +
      (p.working.length ? '<ol class="ws-working">' + p.working.map((w) => '<li><span class="ws-what">' + esc(w.what) + '</span><span class="ws-tex">' + w.tex + '</span><span class="ws-num">' + esc(w.num) + '</span></li>').join('') + '</ol>' : '') +
      '</section>';
  });
  return html;
}

function printWorksheet(count) {
  const seed = Math.floor(Math.random() * 90000) + 10000;
  const rng = seededRandom(seed);
  const snap = snapshot();
  const problems = [];
  try {
    for (let i = 0; i < count; i++) {
      randomProblem(rng, snap);
      problems.push(readProblem());
    }
  } finally {
    restore(snap);
  }
  let sheet = document.getElementById('worksheet');
  if (!sheet) {
    sheet = document.createElement('div');
    sheet.id = 'worksheet';
    sheet.className = 'worksheet';
    document.querySelector('main')?.append(sheet);
  }
  sheet.innerHTML = worksheetHtml(problems, seed);
  document.getElementById('teach-sheet-note').textContent = 'Last worksheet: set ' + seed + ' (' + count + ' problems).';
  document.body.classList.add('print-worksheet');
  const done = () => { document.body.classList.remove('print-worksheet'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
  setTimeout(done, 1000); // browsers without afterprint
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

/* ---------------- Teacher side ---------------- */
function initTeacher() {
  document.getElementById('teach-random')?.addEventListener('click', () => {
    randomProblem(seededRandom(Math.floor(Math.random() * 2 ** 31)), snapshot());
    toast('New random problem');
  });
  document.getElementById('teach-link')?.addEventListener('click', async () => {
    const explore = document.getElementById('teach-explore')?.checked ?? false;
    const tolerancePct = Number(document.getElementById('teach-tol')?.value) || 2;
    const url = window.location.origin + window.location.pathname + assignmentSearch(window.location.search, { explore, tolerancePct });
    if (await copy(url)) toast('Student link copied');
    else window.prompt('Copy this student link:', url);
  });
  document.getElementById('teach-sheet')?.addEventListener('click', () => {
    printWorksheet(Number(document.getElementById('teach-count')?.value) || 5);
  });
}

/* ---------------- Student side ---------------- */
function initStudent({ locked, tolerancePct }) {
  document.body.classList.add('teach-student');
  const banner = document.getElementById('teach-banner');
  if (banner) banner.hidden = false;
  const tolEl = document.getElementById('teach-tol-note');
  if (tolEl) tolEl.textContent = '±' + tolerancePct + ' %';
  if (locked) {
    for (const el of allInputs()) {
      if (el.tagName === 'SELECT') el.disabled = true; else el.readOnly = true;
      el.classList.add('teach-locked');
    }
    const note = document.getElementById('teach-lock-note');
    if (note) note.textContent = 'The givens are set by your teacher.';
  }
  const boxes = metrics().map((m) => {
    const name = textOf(m.querySelector('.k'));
    const wrap = document.createElement('div');
    wrap.className = 'teach-answer';
    wrap.innerHTML = '<input type="text" inputmode="decimal" autocomplete="off" placeholder="your answer"><span class="teach-mark" aria-live="polite"></span>';
    const input = wrap.querySelector('input');
    input.setAttribute('aria-label', 'Your answer: ' + name);
    m.querySelector('.v')?.after(wrap);
    return { m, input, mark: wrap.querySelector('.teach-mark') };
  });
  const score = document.getElementById('teach-score');
  const check = () => {
    let right = 0;
    for (const b of boxes) {
      const res = checkAnswer(b.input.value, metricValue(b.m), tolerancePct);
      b.mark.textContent = res.kind === 'empty' ? '' : res.correct ? '✓' : '✗';
      b.mark.className = 'teach-mark ' + (res.kind === 'empty' ? '' : res.correct ? 'ok' : 'bad');
      b.m.classList.toggle('teach-ok', res.correct);
      if (res.correct) right++;
    }
    if (score) score.textContent = right + ' / ' + boxes.length + ' correct' + (right === boxes.length ? ' — well done!' : '');
  };
  document.getElementById('teach-check')?.addEventListener('click', check);
  boxes.forEach((b) => b.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); }));
  document.getElementById('teach-reveal')?.addEventListener('click', () => {
    document.body.classList.add('teach-revealed');
    const panel = document.getElementById('explain-panel');
    if (panel) panel.open = true;
    check();
  });
  // In explore mode, a changed given invalidates earlier marks.
  if (!locked) allInputs().forEach((el) => el.addEventListener('input', () => {
    boxes.forEach((b) => { b.mark.textContent = ''; b.m.classList.remove('teach-ok'); });
    if (score) score.textContent = '';
  }));
}

const settings = teachSettings(window.location.search);
if (console_) {
  if (settings.student) initStudent(settings);
  else initTeacher();
}
