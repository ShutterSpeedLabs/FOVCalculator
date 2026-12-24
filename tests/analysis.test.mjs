import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gaussian, samplePerturbed, percentile, summarize, yieldFraction, histogram, tornado, linspace, requirementStatus } from '../src/lib/analysis.js';
import { seededRandom } from '../src/lib/teach.js';

test('analysis: Gaussian samples have mean 0 and σ 1', () => {
  const rng = seededRandom(3);
  const s = summarize(Array.from({ length: 20000 }, () => gaussian(rng)));
  assert.ok(Math.abs(s.mean) < 0.03, 'mean ' + s.mean);
  assert.ok(Math.abs(s.std - 1) < 0.03, 'std ' + s.std);
  assert.ok(Math.abs(s.p95 - 1.645) < 0.06, 'p95 ' + s.p95);
});

test('analysis: tolerance bands — normal is 3σ and clipped, uniform fills the band', () => {
  const rng = seededRandom(9);
  const normal = Array.from({ length: 20000 }, () => samplePerturbed(100, 3, rng));
  const sn = summarize(normal);
  assert.ok(sn.min >= 97 && sn.max <= 103);
  assert.ok(Math.abs(sn.std - 1) < 0.05, 'σ = tol/3 = 1, got ' + sn.std);
  const uniform = Array.from({ length: 20000 }, () => samplePerturbed(100, 3, rng, 'uniform'));
  const su = summarize(uniform);
  assert.ok(Math.abs(su.std - 6 / Math.sqrt(12)) < 0.05, 'uniform σ = 2a/√12');
  assert.equal(samplePerturbed(0, 5, rng), 0);
});

test('analysis: percentiles, summary, yield and histogram', () => {
  const v = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  assert.equal(percentile(v, 50), 5.5);
  assert.equal(percentile(v, 0), 1);
  assert.equal(percentile(v, 100), 10);
  const s = summarize([...v, NaN, Infinity]);
  assert.equal(s.n, 10);
  assert.equal(s.mean, 5.5);
  assert.equal(yieldFraction(v, '>=', 8), 0.3);
  assert.equal(yieldFraction(v, '<=', 8), 0.8);
  const h = histogram(v, 5);
  assert.deepEqual(h.counts, [2, 2, 2, 2, 2]);
  assert.equal(h.edges.length, 6);
  assert.deepEqual(histogram([4, 4, 4], 3).counts.reduce((a, b) => a + b, 0), 3);
});

test('analysis: tornado sorts by swing and reports elasticity', () => {
  // y = a² · b: elasticity 2 for a, 1 for b.
  const base = 100;
  const rows = tornado(base, [
    { name: 'b', low: 90, high: 110, stepPct: 10 },
    { name: 'a', low: 81, high: 121, stepPct: 10 },
    { name: 'flat', low: 100, high: 100, stepPct: 10 },
  ]);
  assert.deepEqual(rows.map((r) => r.name), ['a', 'b', 'flat']);
  assert.ok(Math.abs(rows[0].elasticity - 2) < 1e-9);
  assert.ok(Math.abs(rows[1].elasticity - 1) < 1e-9);
});

test('analysis: linspace and requirement margins', () => {
  assert.deepEqual(linspace(0, 10, 3), [0, 5, 10]);
  const l = linspace(1, 100, 3, true);
  assert.ok(Math.abs(l[1] - 10) < 1e-9);
  assert.deepEqual(requirementStatus(2.5, '>=', 2), { pass: true, margin: 0.25 });
  assert.deepEqual(requirementStatus(0.06, '<=', 0.05).pass, false);
  assert.ok(Math.abs(requirementStatus(0.04, '<=', 0.05).margin - 0.2) < 1e-12);
  assert.equal(requirementStatus(Infinity, '>=', 2).pass, true);
  assert.equal(requirementStatus(NaN, '>=', 2).pass, null);
});
