import { test } from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import { TOOLS } from '../src/lib/catalog.js';
import { INDUSTRIAL_EXPLAIN } from '../src/lib/explain/industrial.js';
import { EXTENDED_EXPLAIN } from '../src/lib/explain/extended.js';
import { CORE_EXPLAIN } from '../src/lib/explain/core.js';

const stepsFor = (path) => {
  if (path === '') return CORE_EXPLAIN.calculator;
  const [section, slug] = path.replace(/\/$/, '').split('/');
  return section === 'industrial' ? INDUSTRIAL_EXPLAIN[slug] : EXTENDED_EXPLAIN[slug] ?? CORE_EXPLAIN[slug];
};

test('explain: every catalog tool has step-by-step working', () => {
  const missing = TOOLS.filter((t) => !(stepsFor(t.path)?.length >= 2)).map((t) => t.path || '(calculator)');
  assert.deepEqual(missing, []);
});

test('explain: every formula typesets with KaTeX and every step is described', () => {
  const failures = [];
  for (const group of [INDUSTRIAL_EXPLAIN, EXTENDED_EXPLAIN, CORE_EXPLAIN]) {
    for (const [slug, steps] of Object.entries(group)) {
      steps.forEach((step, i) => {
        if (!step.what?.trim()) failures.push(slug + ' #' + i + ': no description');
        try { katex.renderToString(step.tex, { throwOnError: true }); } catch (e) { failures.push(slug + ' #' + i + ': ' + e.message); }
      });
    }
  }
  assert.deepEqual(failures, []);
});
