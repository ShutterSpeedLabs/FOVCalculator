import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatNumber, formatScientific } from '../src/lib/format.js';

test('format: plain decimals for small values instead of e-notation', () => {
  assert.equal(formatNumber(0.005831, 4), '0.00583');
  assert.equal(formatNumber(0.00001), '0.00001');
  assert.equal(formatNumber(-0.0042), '-0.0042');
});

test('format: fixed decimals in the normal range', () => {
  assert.equal(formatNumber(3.14159, 2), '3.14');
  assert.equal(formatNumber(70, 1), '70.0');
  assert.equal(formatNumber(0, 3), '0.000');
  assert.equal(formatNumber(1e-15, 2), '0.00');
});

test('format: grouped integers for large counts', () => {
  assert.equal(formatNumber(120000, 0), '120,000');
  assert.equal(formatNumber(12345.678, 2), '12,346');
  assert.equal(formatNumber(-250000), '-250,000');
});

test('format: ×10ⁿ outside 10⁻⁶ … 10⁹', () => {
  assert.equal(formatNumber(5.83e-7), '5.83×10⁻⁷');
  assert.equal(formatNumber(6.02e23), '6.02×10²³');
  assert.equal(formatScientific(-1.5e12), '-1.50×10¹²');
});

test('format: missing and infinite values', () => {
  assert.equal(formatNumber(NaN), '—');
  assert.equal(formatNumber(undefined), '—');
  assert.equal(formatNumber(Infinity), '∞');
  assert.equal(formatNumber(-Infinity), '-∞');
});
