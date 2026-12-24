/* =====================================================================
   FOVLab release test cases — the single source of truth.
   Every case here is implemented by a spec (by id) and listed in
   CATALOGUE.md (run `npm run qa:catalogue` after editing this file).
   A guard test fails if a case has no implementation.

   Fields: id · area · title · steps · expected · tags (optional)
   Tags:   @mobile         also runs on the phone viewport
           @chromium-only  skipped in Firefox/WebKit (needs a Chromium feature)
   Golden-output cases (G-…) are generated per tool from src/lib/catalog.js.
   ===================================================================== */

const c = (id, area, title, steps, expected, tags = '') => ({ id, area, title, steps, expected, tags });

export const CASES = [
  /* ---------------- Pages & navigation ---------------- */
  c('P-01', 'pages', 'Every page loads without errors', 'Open every static page and every tool page.', 'HTTP 200, exactly one <h1>, no console errors or uncaught exceptions.', '@mobile'),
  c('P-02', 'pages', 'Unknown URL serves the 404 page', 'Open /does-not-exist/.', 'HTTP 404 and an <h1> containing "404".'),
  c('P-03', 'pages', 'Primary navigation works', 'Click Calculator, Tools, Industrial, Report and Method in the header.', 'Each link opens its page and is marked aria-current="page".', '@mobile'),
  c('P-04', 'pages', 'SEO metadata on every page', 'Read <title>, meta description and canonical link on every page.', 'All present, non-empty; titles unique.'),
  c('P-05', 'pages', 'Every tool renders complete outputs', 'Open every tool page with default inputs.', 'Every result card, table cell and "Show working" step is filled; no "NaN", "undefined", "[object Object]" anywhere.', '@mobile'),
  c('P-06', 'pages', 'Tool cards link to live pages', 'Collect every tool-card link on /tools/ and /industrial/.', 'Every link returns HTTP 200; the /tools/ hub lists every catalog tool.'),

  /* ---------------- Range calculator ---------------- */
  c('C-01', 'calculator', 'Resolution buttons', 'Click each array-resolution button.', 'Button becomes selected, URL res= updates, the FOV table changes.'),
  c('C-02', 'calculator', 'Pixel-pitch buttons', 'Click each pitch button.', 'Button becomes selected, URL pitch= updates, IFOV in the FOV table changes.'),
  c('C-03', 'calculator', 'Custom resolution validation', 'Choose Custom resolution; type "abc", then "800x600".', '"abc" shows an error and a warning instead of results; "800x600" clears the error and computes.'),
  c('C-04', 'calculator', 'Custom pitch validation', 'Choose Custom pitch; type 0.01, 150, then "12 1/2".', 'Out-of-range values show an error; the fraction 12 1/2 is accepted (12.5 µm).'),
  c('C-05', 'calculator', 'Lens selection: select all / clear all', 'Click "Select all", then "Clear all".', 'All lens chips checked → one FOV row per lens; none → warning "select at least one lens".'),
  c('C-06', 'calculator', 'Add and remove a custom focal length', 'Type "35 1/2" and Add; then remove the chip with ×.', 'A 35.5 mm chip appears selected with its own FOV row; removing it removes the row.'),
  c('C-07', 'calculator', 'Targets and custom target size', 'Select each target chip; select Custom with size "abc", then 3.', 'Each target adds rows; invalid custom size shows an error; 3 m is accepted.'),
  c('C-08', 'calculator', 'Criteria model switch', 'Switch STANAG ↔ Johnson legacy.', 'Hints and the summary change (1/3/6 vs 1/4/6.4 line pairs); recognition line pairs in the criteria table change 3 ↔ 4.'),
  c('C-09', 'calculator', 'Probability 50 / 70 / 90 %', 'Click each probability.', 'Selected value is highlighted; for every task R90 < R70 < R50.'),
  c('C-10', 'calculator', 'Task set D/R/I ↔ D/O/R/I', 'Switch task set.', 'D/O/R/I adds an Orientation row to the criteria table and a column to the range table.'),
  c('C-11', 'calculator', 'Atmosphere options', 'Click every atmosphere option; Custom with 0.05 then 3.5 km.', 'Summary transmission changes for each; custom 0.05 shows an error; 3.5 gives σ = 1.118 km⁻¹.'),
  c('C-12', 'calculator', 'ΔT₀ and background steppers', 'Click + and − on ΔT₀ and background.', 'Values change by the step (0.1 K / 1 K) and ranges recompute.'),
  c('C-13', 'calculator', 'Measured MRTD table', 'Switch MRTD method to Measured; make a ΔT decrease with frequency.', 'A warning about non-decreasing MRTD appears instead of results.'),
  c('C-14', 'calculator', 'NETD validation and MRTD generation', 'Type NETD 0, then 0.03 and click Generate.', 'NETD 0 shows an error; 0.03 regenerates both MRTD tables and ranges change.'),
  c('C-15', 'calculator', 'Shareable URL round trip', 'Configure several options, copy the URL, open it in a new page.', 'All selections and values are restored and the results are identical.'),
  c('C-16', 'calculator', 'CSV export', 'Click CSV.', 'A file fov-dri-range-matrix.csv downloads with a header and one row per target × lens × task.'),
  c('C-17', 'calculator', 'Range overview for all targets', 'Select 2 targets × 2 lenses; switch the overview to one target.', 'All targets: 12 bars (D/R/I); single target: 6; choice saved in URL (ct).'),
  c('C-18', 'calculator', 'STANAG report card', 'Read the report card.', 'Detection > recognition > identification; transmission and FOV shown.'),
  c('C-19', 'calculator', 'Physics sanity', 'Compare ranges: longer lens, bigger target, worse atmosphere.', 'Longer lens and bigger target increase range; fog decreases it.'),
  c('C-20', 'calculator', 'Calculator remembers last configuration', 'Open with a configuration URL, then open the calculator without a query.', 'The last configuration is restored.'),

  /* ---------------- Features ---------------- */
  c('F-01', 'features', 'Header search', 'Press /, type "etendue", Enter; press Ctrl+K then Escape.', 'Dialog opens with task suggestions; typing filters; Enter opens Étendue; Escape closes.', '@mobile'),
  c('F-02', 'features', 'Tools hub filter', 'Type "laser"; click a category chip; type "zzzz".', 'Fewer cards; URL q=/cat= update; empty message for no match.', '@mobile'),
  c('F-03', 'features', 'Theme toggle persists', 'Click light, reload, open another page; click dark.', 'data-theme follows the click and survives reloads and navigation.', '@mobile'),
  c('F-04', 'features', 'Light theme survives forced dark mode', 'Launch Chromium with forced dark, choose light.', 'Rendered background is light (not repainted dark).', '@chromium-only'),
  c('F-05', 'features', 'Share copies the page URL', 'Click Share.', 'Clipboard contains the current URL including its query.', '@chromium-only'),
  c('F-06', 'features', 'PDF button prints', 'Click PDF.', 'window.print() is called.'),
  c('F-07', 'features', 'System configuration is shared', 'Set System focal 50 on one tool; open another tool.', 'Derived IFOV line updates; the other tool shows focal 50.'),
  c('F-08', 'features', 'Sensor and lens presets', 'Pick Boson 640 and 75 mm presets; then edit pitch.', 'System fields fill; source note shown; editing switches the preset to Custom.'),
  c('F-09', 'features', 'Per-tool settings persist; URL wins', 'Change a tool input, reload; open the tool with a different value in the URL.', 'Reload keeps the value; the URL value overrides the saved one.'),
  c('F-10', 'features', 'Projects: save, open, export, import, delete', 'Save a project, change inputs, open it; export and re-import it; delete it.', 'Opening restores inputs; export downloads JSON that re-imports; delete removes it.'),
  c('F-11', 'features', 'A/B comparison', 'Pin as A, change an input, Restore A, Clear.', 'Table shows A, B and % change; restore puts A back; clear hides the panel.'),
  c('F-12', 'features', 'Requirements & margins', 'Add a requirement on a result; make it fail; reload.', 'Card shows ✓/✗ badge with margin; the requirement survives reload.'),
  c('F-13', 'features', 'Sensitivity analysis', 'Run sensitivity on mm per pixel (FOV solver).', 'Tornado chart; elasticities ≈ +1 (pitch, distance) and −1 (focal); inputs restored.'),
  c('F-14', 'features', 'Monte Carlo analysis', 'Run 200 samples with a limit.', 'Histogram; mean within 3 % of nominal; yield in %; inputs restored.'),
  c('F-15', 'features', 'Trade space', 'Run an 8×8 trade; click a cell.', '64 cells; clicking loads that design into the inputs.'),
  c('F-16', 'features', 'Show working', 'Open the panel on a tool; reload.', 'Every step shows numbers; the panel remembers it was open.'),
  c('F-17', 'features', 'Teaching tools toggle and random problem', 'Show teaching tools; click New random problem.', 'Panel appears; results change.'),
  c('F-18', 'features', 'Worksheet with answer key', 'Generate a 3-problem worksheet.', '3 problems + 3 answer-key sections with working; inputs restored afterwards.'),
  c('F-19', 'features', 'Student assignment link', 'Open ?teach=1; answer one right and one wrong; reveal. Then ?teach=1&explore=1.', 'Givens locked; ✓/✗ and score; reveal shows results; explore leaves inputs editable.'),
  c('F-20', 'features', 'Design-review report', 'Use two tools with a requirement; open /report/; download Word.', 'Compliance summary, one section per tool in catalog order, .doc download named from the cover.'),
  c('F-21', 'features', 'Analysis on the range calculator', 'Add a requirement on STANAG identification range; run sensitivity.', 'Badge on the report card; focal length has positive elasticity, NETD negative.'),
  c('F-22', 'features', 'Keyboard operation', 'Arrow keys in a segmented control; Tab through the header.', 'Arrow moves selection with a roving tabindex; focus is visible.'),
  c('F-23', 'features', 'TTP model switch', 'Switch the TTP tool to the CTF chain; dim the display; add turbulence.', 'R50 changes; dimmer display and stronger turbulence shorten it.'),
  c('F-24', 'features', 'Offline (service worker)', 'Visit a page, go offline, reload.', 'The page still loads from the service worker.', '@chromium-only'),

  /* ---------------- Inputs (fuzzing) ---------------- */
  c('I-01', 'inputs', 'Edge values on every numeric input', 'On every tool, set each numeric input to 0, −1, 1e-9, 1e9, empty and "abc".', 'No JS errors; no NaN/undefined/[object Object] in any result, table or working step.'),
  c('I-02', 'inputs', 'Every select option', 'On every tool, choose every option of every select.', 'Outputs stay complete and sane for every option.'),

  /* ---------------- Layout & accessibility ---------------- */
  c('L-01', 'layout', 'No horizontal overflow on phones', 'Open every page at phone width.', 'Page width ≤ viewport width (no sideways scrolling).', '@mobile'),
  c('L-02', 'layout', 'Every form control has an accessible name', 'Inspect every input/select/textarea on every page.', 'Each has a <label for>, aria-label or aria-labelledby.'),
  c('L-03', 'layout', 'Buttons and images are named', 'Inspect every button and image.', 'Every button has text or aria-label; every <img> has alt.'),
  c('L-04', 'layout', 'Heading and dialog structure', 'Inspect headings and dialogs on every page.', 'One <h1>; every <dialog> has an accessible name.'),
  c('L-05', 'layout', 'Print layout', 'Emulate print media on a tool page.', 'Input console and header are hidden; results remain visible.'),

  /* ---------------- Physics reference values (qa/physics) ---------------- */
  c('X-01', 'physics', 'FOV, IFOV and mm/px geometry', 'node --test qa/physics', 'Matches hand-calculated values.'),
  c('X-02', 'physics', 'Diffraction: Airy disk and image-plane cut-off', 'node --test qa/physics', 'Airy = 2.44λN, cut-off = 1/(λN).'),
  c('X-03', 'physics', 'Thin lens and depth of field', 'node --test qa/physics', 'Textbook values for image distance, magnification and hyperfocal distance.'),
  c('X-04', 'physics', 'Planck and band radiance', 'node --test qa/physics', 'Wien peak 9.66 µm at 300 K; σT⁴ total; band contrast magnitudes.'),
  c('X-05', 'physics', 'SNR and dynamic range', 'node --test qa/physics', 'Shot/read/dark noise budget and DR in dB match hand calculation.'),
  c('X-06', 'physics', 'Atmosphere (Koschmieder)', 'node --test qa/physics', 'σ = 3.912/V; τ = e^(−σR).'),
  c('X-07', 'physics', 'STANAG range intersection', 'node --test qa/physics', 'ΔT₀e^(−σR) equals MRTDav(nR/H) at the solved range; fast MRTDav equals bisection.'),
  c('X-08', 'physics', 'MTF components', 'node --test qa/physics', 'Diffraction MTF at v = 0.5 and detector sinc at Nyquist match closed forms.'),
  c('X-09', 'physics', 'GIQE 4/5, NETD, athermalization', 'node --test qa/physics', 'Published-coefficient hand calculations.'),
  c('X-10', 'physics', 'TTP probability function', 'node --test qa/physics', 'TTPF(V = V50) = 0.5 with E = 1.51 + 0.24·V/V50.'),
  c('X-11', 'physics', 'Machine-vision formulas', 'node --test qa/physics', 'Gauge R&R (6σ), USAF 1951, ROI payback, line-scan rate.'),
  c('X-12', 'physics', 'Number formatting and answer checking', 'node --test qa/physics', 'formatNumber and checkAnswer behave as documented.'),
];

export const AREAS = {
  pages: 'Pages & navigation',
  calculator: 'Range calculator',
  features: 'Features',
  inputs: 'Inputs (fuzzing)',
  layout: 'Layout & accessibility',
  physics: 'Physics reference values',
  golden: 'Golden outputs',
};

/** Playwright title for a case: id, title and tags (tags drive project filtering). */
export const titleOf = (cs) => `${cs.id} ${cs.title}${cs.tags ? ' ' + cs.tags : ''}`;
