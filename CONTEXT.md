# FOVLab — project context

## Product
Free, fully static EO/IR and camera system design calculators for engineers, students and
integration teams. Deployed on GitHub Pages.

- Live: https://shutterspeedlabs.github.io/FOVCalculator/
- Repo: https://github.com/ShutterSpeedLabs/FOVCalculator
- Brand: FOVLab (blue/cyan). Designed by Puran Dhakrey, © ShutterSpeed Labs.

## Stack
- Astro 7 (static output), vanilla JS modules, no framework, no backend, no database.
- Fonts: Inter Variable + JetBrains Mono via @fontsource.
- PWA: manifest + service worker (network-first navigations, cache-first hashed assets).
- Deploy: `.github/workflows/static.yml` → tests → build → GitHub Pages (dist/).

## Layout of the code
- `src/lib/math.js` — pure EO/IR engine (STANAG 4347, Johnson, MRTD).
- `src/lib/tools.js` — pure math for the tool suite (MTF, atmosphere, link budget, data rate, motion).
- `src/lib/system.js` — shared System configuration (localStorage + URL).
- `src/scripts/calculator.js` — calculator controller (charts, exports, share URL, MRTD plot).
- `src/scripts/system-panel.js` + `src/components/SystemPanel.astro` — shared config panel.
- `src/layouts/ToolLayout.astro` — shell for every tool page.
- `src/pages/index.astro` (calculator), `method.astro`, `tools/*.astro`.
- `tests/*.test.mjs` — node:test; 21 tests passing.
- `scripts/generate-assets.mjs` — regenerates icons, favicon.ico and OG card with sharp.

## User decisions
- Astro rebuild, full redesign, all feature upgrades, privacy-friendly analytics placeholder.
- Fully static; no Node server or MySQL (GitHub Pages cannot run them).
- Keep dark + light themes.
- Minimal, compact, data-dense UI; hero removed; two-column layout.
- Tools: separate pages under one nav, shared System configuration, static architecture.
- Remove the TXT download option (kept Share, PDF, CSV).
- Build pack D (System performance) first.

## Done
- v2 Astro migration, SEO/OG/sitemap/robots/PWA/JSON-LD, docs page, tests + CI.
- Pushed and deployed twice (commits add701a, d6110e9).
- Minimal redesign committed locally (420cc45), not yet pushed.
- Tools infrastructure: nav, tools index, shared system config, ToolLayout.
- Pack D complete: MTF budget, atmospheric transmission, laser/LiDAR link budget,
  data rate & storage, motion blur & stabilization (pages + scripts).
- tools.test.mjs added (21 tests passing in total).
- All tool pages verified in the browser (no console errors, outputs populate,
  shared System config drives every page). Duplicate-ID collisions fixed on the
  atmosphere and link-budget pages. README updated.

- Per-tool settings persistence (src/lib/persist.js, src/scripts/tool-settings.js).
- Pack A complete: lens & imaging, stops/f-number, étendue & invariant, diffraction
  & resolution, depth of field, sensor format & coverage (6 pages + scripts).
- 28 unit tests passing; 14 pages build; all new pages verified in the browser.
- Pushed to remote branch `tools-suite` (main not pushed: a main push auto-deploys).

- Packs B and C complete: blackbody & band radiance, radiometric chain,
  exposure/SNR/dynamic range, photometry ↔ radiometry, Gaussian beam propagation.
- Link-budget extended with pulse train (PRF, averaging, square/Gaussian waveform).
- Theme toggle moved to a shared script (was calculator-only, dead on tool pages).
- The full catalog is now live: 17 tools. 34 unit tests, 19 pages, all verified.

## Next
- Merge/push `tools-suite` to main (deploys via the Pages workflow) when the user approves.
- Possible future work: per-tool URL state, analytics, more standards.

## Open questions
- Default laser/detector values for the link budget (currently illustrative engineering values).
- Whether tool-specific settings should also be encoded in the URL (only the System config is today).
- Which pack to build after D (A optical foundations was the catalog recommendation).
