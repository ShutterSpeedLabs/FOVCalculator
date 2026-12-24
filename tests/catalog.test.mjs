import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { TOOLS, CATEGORIES, TASKS, searchTools, normalize, toolsInSection } from '../src/lib/catalog.js';

test('catalog: every tool has a unique path and a known category', () => {
  const paths = TOOLS.map((t) => t.path);
  assert.equal(new Set(paths).size, paths.length);
  const keys = new Set(CATEGORIES.map((c) => c.key));
  for (const tool of TOOLS) assert.ok(keys.has(tool.category), tool.name);
});

test('catalog: covers every tool page that exists', () => {
  const fixed = readdirSync('src/pages/tools').filter((f) => f.endsWith('.astro') && f !== 'index.astro' && !f.startsWith('['))
    .map((f) => 'tools/' + f.replace('.astro', '') + '/');
  const slugsFrom = (file, prefix) => {
    const src = readFileSync(file, 'utf8');
    const list = src.match(/const slugs = \[([\s\S]*?)\];/)[1];
    return [...list.matchAll(/'([a-z0-9-]+)'/g)].map((m) => prefix + m[1] + '/');
  };
  const expected = [
    '',
    ...fixed,
    ...slugsFrom('src/pages/tools/[slug].astro', 'tools/'),
    ...slugsFrom('src/pages/industrial/[slug].astro', 'industrial/'),
  ].sort();
  assert.deepEqual(TOOLS.map((t) => t.path).sort(), expected);
});

test('catalog: tasks point at catalog tools', () => {
  const paths = new Set(TOOLS.map((t) => t.path));
  for (const task of TASKS) assert.ok(paths.has(task.path), task.label);
});

test('catalog: sections split EO/IR tools from industrial tools', () => {
  assert.equal(toolsInSection('tools').length + toolsInSection('industrial').length, TOOLS.length);
  assert.ok(toolsInSection('industrial').every((t) => t.path.startsWith('industrial/')));
});

test('search: normalizes accents and µ', () => {
  assert.equal(normalize('Étendue µm'), 'etendue um');
  assert.equal(searchTools('etendue')[0].path, 'tools/etendue/');
});

test('search: name and keyword matches rank first', () => {
  assert.equal(searchTools('mtf')[0].path, 'tools/mtf/');
  assert.equal(searchTools('gauge')[0].path, 'industrial/gauge-rr/');
  assert.equal(searchTools('stanag')[0].path, '');
  assert.equal(searchTools('lidar')[0].category === 'lasers' || searchTools('lidar')[0].category === 'system', true);
});

test('search: all words must match; empty query returns everything', () => {
  assert.equal(searchTools('').length, TOOLS.length);
  assert.deepEqual(searchTools('usaf zzzz'), []);
  const both = searchTools('laser safety');
  assert.equal(both[0].path, 'tools/laser-safety/');
});
