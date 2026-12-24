/* Re-record golden outputs after an INTENDED change, in Chromium only.
   Usage: npm run qa:update-golden            (all tools)
          npm run qa:update-golden -- mtf      (only tests whose title matches "mtf")
   Then REVIEW `git diff qa/golden` — every changed number must be explainable. */
import { spawnSync } from 'node:child_process';

const filter = process.argv.slice(2);
const r = spawnSync('npx', ['playwright', 'test', '--config=qa/playwright.config.mjs', '--project=chromium-desktop', 'golden', ...filter], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, UPDATE_GOLDEN: '1' },
});
console.log('\nGoldens re-recorded. Review the changes with:  git diff --stat qa/golden  and  git diff qa/golden');
process.exit(r.status ?? 1);
