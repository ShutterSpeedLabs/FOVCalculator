# FOVLab release QA — runbook

This folder is a self-contained release test suite. Follow it step by step before
every production release. It is written so that a person or a smaller AI model
can run it without knowing the codebase.

| File | What it is |
|---|---|
| `README.md` | This runbook: how to run, read and update the tests |
| `CATALOGUE.md` | Every test case: ID, steps, expected result (generated) |
| `BUG-HUNTING.md` | Exploratory checks to do beyond the automated suite |
| `RELEASE-CHECKLIST.md` | The pre-release gate, including the Hostinger zip |
| `cases.mjs` | Source of truth for the test cases (edit this, then regenerate the catalogue) |
| `specs/` | Playwright browser tests (pages, calculator, features, inputs, golden) |
| `physics/` | Hand-calculated physics reference tests (node:test) |
| `golden/` | Recorded outputs of every tool for fixed inputs (one JSON per page) |
| `scripts/` | Golden updater and catalogue generator |
| `results/` | Run output (HTML report, JSON, screenshots, traces). Not committed. |

## 1. One-time setup

```bash
npm install
npx playwright install chromium firefox webkit
```

Requires Node 24+. The browsers are downloaded once into Playwright's cache.

## 2. Run the suite

Always build first: the suite tests the **production build**, not the dev server.

```bash
npm run build          # build the site into dist/
npm run qa             # physics tests + every browser test in Chromium (~5 min)
```

Optional, before a major release:

```bash
npm run qa:full        # Chromium + phone viewport + Firefox + WebKit (~15 min)
npm run qa:mobile      # phone viewport only
npm run qa:browsers    # Firefox + WebKit only
npm run qa:physics     # physics reference tests only (seconds)
```

Run one area or one case by name:

```bash
npx playwright test --config=qa/playwright.config.mjs --project=chromium-desktop -g "C-1"     # calculator cases C-10…C-19
npx playwright test --config=qa/playwright.config.mjs --project=chromium-desktop -g "F-12"    # one case
npx playwright test --config=qa/playwright.config.mjs --project=chromium-desktop golden       # all golden outputs
```

Test a deployed site instead of the local build (no build needed):

```powershell
$env:QA_BASE_URL = 'https://fovlab.shutterspeedlabs.com/'; npm run qa; Remove-Item Env:QA_BASE_URL
```

```bash
QA_BASE_URL=https://shutterspeedlabs.github.io/FOVCalculator/ npm run qa
```

## 3. Reading the result

- **Pass** — the last line says `N passed` and nothing failed. You may continue with `RELEASE-CHECKLIST.md`.
- **Fail** — each failure prints a number, the case ID and title (e.g. `C-07 Targets and custom target size`), then the reason.
  1. Look the ID up in `CATALOGUE.md` to see what the test checks and the expected result.
  2. Open the HTML report: `npm run qa:report`. Each failure has a screenshot and a trace
     (`npx playwright show-trace <path>` replays every step).
  3. Decide: **bug in the site** (fix the site) or **intended change** (update the test or golden, section 4).

How to read the common failure messages:

| Message | Meaning |
|---|---|
| `… differs from golden: metric "X": expected "A" but got "B"` | A tool now shows a different number. If you did not mean to change that tool's math or formatting, it is a bug. The message includes the URL that reproduces it. |
| `output contains "NaN"` / `"undefined"` | A calculation failed for that input (from the input fuzzing cases I-01/I-02); the message names the input and the value. |
| `console/page errors` / `JS error:` | The page threw a JavaScript exception — always a bug. |
| `Test timeout … exceeded` | Usually a click on an element that is hidden or missing (renamed id, collapsed section), or the computer is overloaded. Re-run that one test; if it passes alone, it was load. |
| `… is listed in qa/cases.mjs but has no implementation` | A case was added to `cases.mjs` without a test — implement it in the spec for its area. |

Numbers in golden comparisons may differ by 0.2 % or one unit in the last shown digit (browsers can round differently); anything larger fails.

## 4. After an intended change

You changed a formula, a default value, the formatting or added a tool on purpose:

```bash
npm run build
npm run qa:update-golden            # re-record every tool's outputs (Chromium)
npm run qa:update-golden -- -g mtf  # or only matching tools
git diff --stat qa/golden           # which tools changed
git diff qa/golden                  # every changed value
```

**Review the diff.** Every changed number must be explained by your change. If a tool
you did not touch changed, you found a regression — do not commit the golden update.
Then also update or add physics reference cases in `physics/reference.test.mjs` for
new formulas, and run `npm run qa:catalogue` if you edited `cases.mjs`.

New tools are covered automatically: they appear in `src/lib/catalog.js`, so the
page, outputs, fuzzing and golden tests pick them up. Record their golden file with
`npm run qa:update-golden -- -g <slug>`.

## 5. Adding a test case

1. Add an entry to `cases.mjs` (unique ID, area, title, steps, expected, optional tags).
2. Implement it under the same ID in the spec for that area (`specs/<area>.spec.mjs`
   or `physics/reference.test.mjs` for physics).
3. `npm run qa:catalogue` to regenerate `CATALOGUE.md`.

Tags: `@mobile` also runs on the phone viewport; `@chromium-only` is skipped in Firefox/WebKit.

## 6. What the suite covers

- **Pages:** every page loads (HTTP 200, one h1, no console errors), 404, navigation, SEO metadata, tool-card links.
- **Every tool's outputs:** all result cards, table cells and "Show working" steps are filled and sane;
  golden values for 3 input sets per tool (5,800+ values) and 4 calculator configurations.
- **Range calculator:** every button, chip, input, validation message, steppers, MRTD tables, CSV export, URL round-trip, overview chart, physics sanity.
- **Features:** search, tools hub, theme (including forced dark), share, PDF, System panel, presets, persistence, projects (save/open/export/import/delete), A/B, requirements, sensitivity, Monte Carlo, trade space, Show working, teaching tools, worksheets, student links, report, calculator analysis, keyboard, TTP models, offline.
- **Input fuzzing:** every numeric input on every page with 0, −1, 1e-9, 1e9, empty and text; every select option.
- **Layout & accessibility:** no horizontal scroll on phones, labelled controls, named buttons, heading structure, print layout.
- **Physics:** hand-calculated reference values for the core formulas.
- **Self-tests:** the fuzzer proves it detects an injected NaN; a deliberate 1 % formula change was confirmed to fail the golden test.
