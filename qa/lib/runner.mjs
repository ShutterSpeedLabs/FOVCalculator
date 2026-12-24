/* Turns the cases of one area (qa/cases.mjs) into Playwright tests.
   A case with no implementation becomes a failing test, and an
   implementation with no case is an error — so the catalogue and the
   specs cannot drift apart. */
import { test } from '@playwright/test';
import { CASES, titleOf } from '../cases.mjs';

export function runArea(area, impls) {
  const cases = CASES.filter((cs) => cs.area === area);
  const known = new Set(cases.map((cs) => cs.id));
  const orphans = Object.keys(impls).filter((id) => !known.has(id));
  if (orphans.length) throw new Error(`Implementations without a case in qa/cases.mjs: ${orphans.join(', ')}`);
  for (const cs of cases) {
    const fn = impls[cs.id];
    test(titleOf(cs), fn ?? (async () => {
      throw new Error(`${cs.id} is listed in qa/cases.mjs but has no implementation in the ${area} spec.`);
    }));
  }
}
