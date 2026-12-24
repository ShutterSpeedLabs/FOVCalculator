/* Generates qa/CATALOGUE.md from qa/cases.mjs and the golden files.
   Usage: npm run qa:catalogue   (run after editing qa/cases.mjs or re-recording goldens) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CASES, AREAS } from '../cases.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const goldenDir = path.join(here, '..', 'golden');
const esc = (s) => String(s).replace(/\|/g, '\\|');

let md = `# FOVLab release test catalogue

Generated from \`qa/cases.mjs\` by \`npm run qa:catalogue\` — do not edit by hand.
Each case is implemented by the spec named in the area heading; \`npm run qa\` runs them all.
Tags: **@mobile** also runs on a phone viewport · **@chromium-only** skipped in Firefox/WebKit.

| Area | Cases | Spec |
|---|---|---|
`;
const specOf = { pages: 'specs/pages.spec.mjs', layout: 'specs/pages.spec.mjs', calculator: 'specs/calculator.spec.mjs', features: 'specs/features.spec.mjs', inputs: 'specs/inputs.spec.mjs', physics: 'physics/reference.test.mjs', golden: 'specs/golden.spec.mjs' };
const goldens = fs.existsSync(goldenDir) ? fs.readdirSync(goldenDir).filter((f) => f.endsWith('.json')).sort() : [];
for (const [area, label] of Object.entries(AREAS)) {
  const n = area === 'golden' ? goldens.length : CASES.filter((c) => c.area === area).length;
  md += `| ${label} | ${n} | \`qa/${specOf[area]}\` |\n`;
}
for (const [area, label] of Object.entries(AREAS)) {
  if (area === 'golden') continue;
  md += `\n## ${label}\n\n| ID | Test | Steps | Expected | Tags |\n|---|---|---|---|---|\n`;
  for (const c of CASES.filter((x) => x.area === area)) md += `| ${c.id} | ${esc(c.title)} | ${esc(c.steps)} | ${esc(c.expected)} | ${c.tags} |\n`;
}
md += `\n## Golden outputs\n\nEvery result card, table cell and "Show working" step is compared with the recorded value (numbers within 0.2 % or one unit in the last shown digit, to allow for browser rounding).\nOpen any URL below on the site and you should see exactly the recorded values in \`qa/golden/<file>\`.\n\n| Golden file | Page | Input sets (open these URLs) |\n|---|---|---|\n`;
for (const f of goldens) {
  const g = JSON.parse(fs.readFileSync(path.join(goldenDir, f), 'utf8'));
  const urls = g.sets.map((s) => `[${s.name}](${'../' + (s.url ? s.url.replace(/^\?/, '?') : '')})`).join(' · ');
  md += `| \`${f}\` | ${esc(g.name)} (\`/${g.page}\`) — ${g.sets.reduce((n, s) => n + s.metrics.length + s.table.flat().length + s.working.length, 0)} values | ${g.sets.map((s) => '`' + (s.url || '/') + '`').join('<br>')} |\n`;
  void urls;
}
fs.writeFileSync(path.join(here, '..', 'CATALOGUE.md'), md);
console.log(`CATALOGUE.md written: ${CASES.length} cases, ${goldens.length} golden files.`);
