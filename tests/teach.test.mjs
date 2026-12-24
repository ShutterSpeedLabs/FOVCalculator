import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seededRandom, niceRound, randomValue, parseDisplayedNumber, checkAnswer, teachSettings, assignmentSearch } from '../src/lib/teach.js';

test('teach: seeded random is reproducible and in [0, 1)', () => {
  const a = seededRandom(42), b = seededRandom(42), c = seededRandom(7);
  const xs = Array.from({ length: 50 }, a);
  assert.deepEqual(xs, Array.from({ length: 50 }, b));
  assert.notDeepEqual(xs, Array.from({ length: 50 }, c));
  assert.ok(xs.every((x) => x >= 0 && x < 1));
});

test('teach: nice rounding', () => {
  assert.equal(niceRound(347), 300);
  assert.equal(niceRound(0.0123), 0.012);
  assert.equal(niceRound(-48), -50);
  assert.equal(niceRound(7.1), 8);
  assert.equal(niceRound(0), 0);
});

test('teach: random values stay realistic, within limits and on whole steps', () => {
  const rng = seededRandom(1);
  for (let i = 0; i < 300; i++) {
    const wd = randomValue({ value: 500, min: 1, step: 10 }, rng);
    assert.ok(wd >= 250 * 0.8 && wd <= 1000 * 1.25 && wd % 10 === 0, 'working distance ' + wd);
    const tri = randomValue({ value: 30, min: 1, max: 89, step: 1 }, rng);
    assert.ok(tri >= 1 && tri <= 89 && Number.isInteger(tri), 'angle ' + tri);
    const neg = randomValue({ value: 5, min: -100, step: 0.5 }, rng);
    assert.ok(neg >= 2 && neg <= 12, 'height ' + neg);
    const zero = randomValue({ value: 0, min: 0, step: 1 }, rng);
    assert.ok(zero >= 0 && zero <= 10, 'zero default ' + zero);
    const group = randomValue({ value: 2, min: -2, max: 9, step: 1 }, rng);
    assert.ok(group >= -2 && group <= 9 && Number.isInteger(group), 'group ' + group);
  }
});

test('teach: parses the numbers FOVLab displays', () => {
  assert.equal(parseDisplayedNumber('120,000 parts/h'), 120000);
  assert.equal(parseDisplayedNumber('0.00583 mm'), 0.00583);
  assert.ok(Math.abs(parseDisplayedNumber('5.83×10⁻⁷ W') - 5.83e-7) < 1e-20);
  assert.equal(parseDisplayedNumber('6.02×10²³'), 6.02e23);
  assert.equal(parseDisplayedNumber('−3.5 K'), -3.5);
  assert.equal(parseDisplayedNumber('109.7 × 82.3 mm'), 109.7);
  assert.equal(parseDisplayedNumber('∞'), Infinity);
  assert.equal(parseDisplayedNumber('infinity'), Infinity);
  assert.equal(parseDisplayedNumber('Inf m'), Infinity);
  assert.equal(checkAnswer('inf', '∞ m', 2).correct, true);
  assert.ok(Number.isNaN(parseDisplayedNumber('fail')));
});

test('teach: answer checking with tolerance and words', () => {
  assert.equal(checkAnswer('109.5', '109.7 mm', 2).correct, true);
  assert.equal(checkAnswer('105', '109.7 mm', 2).correct, false);
  assert.equal(checkAnswer('105', '109.7 mm', 5).correct, true);
  assert.equal(checkAnswer('5.8e-7', '5.83×10⁻⁷', 2).correct, true);
  assert.equal(checkAnswer('120000', '120,000', 1).correct, true);
  assert.equal(checkAnswer('Fail', 'fail', 2).correct, true);
  assert.equal(checkAnswer('acceptable', 'fail', 2).correct, false);
  assert.equal(checkAnswer('', '1.0', 2).kind, 'empty');
  assert.equal(checkAnswer('0', '0.00', 2).correct, true);
});

test('teach: student-mode settings round-trip through the URL', () => {
  const search = assignmentSearch('?fs-wd=500&res=640x480', { explore: false, tolerancePct: 5 });
  const s = teachSettings(search);
  assert.deepEqual(s, { student: true, locked: true, tolerancePct: 5 });
  assert.match(search, /fs-wd=500/);
  assert.deepEqual(teachSettings(assignmentSearch(search, { explore: true, tolerancePct: 2 })), { student: true, locked: false, tolerancePct: 2 });
  assert.deepEqual(teachSettings('?tol=999'), { student: false, locked: true, tolerancePct: 2 });
});
