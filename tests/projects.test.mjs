import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeProject, parseProject, upsertProject, removeProject, readProjectList, encodeProject, decodeProject } from '../src/lib/projects.js';
import { SENSOR_PRESETS, LENS_PRESETS, matchSensorPreset } from '../src/lib/presets.js';

const sample = () => makeProject('Thermal study µ', {
  system: { width: 640, height: 512, pitch: 12, focal: 35, wavelength: 10, range: 5 },
  tools: { mtf: { 'mtf-fnumber': '2' }, 'fov-solver': { 'fs-wd': 500 } },
  calculator: '?res=640x512&pitch=12&fl=35,50',
}, new Date('2026-12-24T10:00:00Z'));

test('projects: a workspace round-trips through JSON and a share link', () => {
  const p = sample();
  assert.equal(p.tools['fov-solver']['fs-wd'], '500');
  assert.deepEqual(parseProject(JSON.stringify(p)), p);
  const link = encodeProject(p);
  assert.match(link, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeProject(link), p);
});

test('projects: untrusted input is validated and cleaned', () => {
  assert.throws(() => parseProject('{"format":"other"}'), /Not a FOVLab project/);
  assert.throws(() => parseProject({ format: 'fovlab-project', version: 9 }), /Unsupported/);
  assert.throws(() => decodeProject('!!!'));
  const dirty = parseProject({
    format: 'fovlab-project', version: 1, name: '<b>x</b>'.repeat(30),
    system: { width: -5, pitch: 'abc', focal: 50 },
    tools: { mtf: { 'mtf-fnumber': '2', '<script>': 'x', obj: { a: 1 } }, 'Bad Key': { a: '1' } },
    calculator: 'javascript:alert(1)',
  });
  assert.equal(dirty.name.length, 80);
  assert.equal(dirty.system.width, 640); // invalid → default
  assert.equal(dirty.system.focal, 50);
  assert.deepEqual(dirty.tools, { mtf: { 'mtf-fnumber': '2' } });
  assert.equal(dirty.calculator, '');
});

test('projects: requirements and result snapshots round-trip and are sanitised', () => {
  const p = makeProject('Req', {
    system: {},
    requirements: { 'tools/mtf/': [{ metric: 'MTF at Nyquist', op: '>=', value: '0.1' }], 'evil/path': [{ metric: 'x' }] },
    results: { 'tools/mtf/': { title: 'MTF budget', at: '2026-12-24T10:00:00Z', inputs: [{ name: 'f-number', value: '2', unit: 'f/#' }], results: [{ name: 'Cut-off', value: '1.750' }], requirements: [{ metric: 'MTF at Nyquist', op: '>=', value: '0.1', current: '0.051', pass: false, margin: -0.49 }] } },
  });
  assert.deepEqual(Object.keys(p.requirements), ['tools/mtf/']);
  const snap = p.results['tools/mtf/'];
  assert.equal(snap.requirements[0].value, '0.1');
  assert.equal(snap.requirements[0].current, '0.051');
  assert.equal(snap.requirements[0].pass, false);
  assert.deepEqual(decodeProject(encodeProject(p)), p);
});

test('projects: list updates replace by name, newest first, and drop junk', () => {
  const a = sample();
  const b = { ...sample(), name: 'Second' };
  let list = upsertProject([], a);
  list = upsertProject(list, b);
  list = upsertProject(list, { ...a, savedAt: '2026-12-25T00:00:00.000Z' });
  assert.deepEqual(list.map((p) => p.name), ['Thermal study µ', 'Second']);
  assert.deepEqual(removeProject(list, 'Second').map((p) => p.name), ['Thermal study µ']);
  assert.equal(readProjectList(JSON.stringify([a, { junk: true }, 5])).length, 1);
  assert.deepEqual(readProjectList('not json'), []);
});

test('presets: unique ids, sane values, named sensors cite a source', () => {
  const ids = [...SENSOR_PRESETS, ...LENS_PRESETS].map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const p of SENSOR_PRESETS) {
    assert.ok(Number.isInteger(p.width) && Number.isInteger(p.height) && p.pitch > 0 && p.wavelength > 0, p.id);
    if (p.group === 'Named sensors') assert.ok(p.source, p.id + ' needs a source');
  }
  assert.equal(matchSensorPreset({ width: 640, height: 512, pitch: 12, wavelength: 10 }).id, 'lwir-640-12');
  assert.equal(matchSensorPreset({ width: 641, height: 512, pitch: 12, wavelength: 10 }), null);
});
