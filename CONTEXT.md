# FOVLab — project context

## Product
Free, fully static EO/IR and camera system design calculators for engineers, students and
integration teams. Deployed on GitHub Pages.

- Live: https://shutterspeedlabs.github.io/FOVCalculator/
- Repo: https://github.com/ShutterSpeedLabs/FOVCalculator
- Brand: FOVLab (blue/cyan). © ShutterSpeed Labs.

## Stack
- Astro 7 (static output), vanilla JS modules, no framework, no backend, no database.
- Fonts: Inter Variable + JetBrains Mono via @fontsource.
- PWA: manifest + service worker (network-first navigations, cache-first hashed assets).
- Analytics: optional GoatCounter via PUBLIC_GOATCOUNTER_SITE (none by default).
- Deploy: `.github/workflows/static.yml` → tests + astro check → build → link check + SEO check + Lighthouse (20 pages) → GitHub Pages (dist/).

## Layout of the code
- `src/lib/math.js` — pure EO/IR engine (STANAG 4347, Johnson, MRTD).
- `src/lib/tools.js` — pure math for the whole tool suite (optical foundations,
  system performance, radiometry/photometry, beams, link budget).
- `src/lib/system.js` — shared System configuration (localStorage + URL).
- `src/lib/persist.js` — per-tool settings store + URL merge helpers.
- `src/scripts/calculator.js` — calculator controller (charts, exports, share URL).
- `src/scripts/theme.js` — dark/light toggle for every page.
- `src/scripts/system-panel.js` + `src/components/SystemPanel.astro` — shared config panel.
- `src/scripts/tool-settings.js` — restores/saves each tool's inputs (URL wins over storage).
- `src/layouts/ToolLayout.astro` — shell for every tool page.
- `src/pages/index.astro` (calculator), `method.astro`, `tools/*.astro`.
- `tests/*.test.mjs` — node:test; 58 unit tests + 7 Playwright E2E tests passing.
- `src/lib/tools2.js` + `tool-extra.js` + `pages/tools/[slug].astro` — the 16 extended tools (one dynamic route, shared System config).
- `scripts/generate-assets.mjs` — regenerates icons, favicon.ico and OG card with sharp.
- `scripts/check-links.mjs` / `scripts/check-seo.mjs` — build-output gates for internal links and metadata.

## User decisions
- Astro rebuild, full redesign, all feature upgrades, privacy-friendly analytics.
- Fully static; no Node server or MySQL (GitHub Pages cannot run them).
- Keep dark + light themes.
- Minimal, compact, data-dense UI; hero removed; two-column layout.
- Tools: separate pages under one nav, shared System configuration, static architecture.
- Remove the TXT download option (kept Share, PDF, CSV).
- Link-budget defaults stay illustrative; LiDAR variants live on the link-budget page.
- Per-tool settings: persist in localStorage AND the URL; all five follow-up tasks
  (URL state, analytics, more standards, polish/docs, deploy) were requested.

## Done
- v2 Astro migration, SEO/OG/sitemap/robots/PWA/JSON-LD, docs page, tests + CI.
- Minimal redesign; full tool catalog: calculator + 16 tool pages
  (pack D system performance, pack A optical foundations, packs B/C radiometry,
  photometry and beams), all sharing one System configuration.
- Per-tool settings persistence + per-tool URL state.
- Optional GoatCounter analytics (env/repo variable), privacy note on the method page.
- Standards additions: MTF in lp/mm at the image plane, numerically computed
  Sparrow criterion, wavelength-scaled Dawes limit, expanded references.
- Validation: 36 unit tests, 19 pages, browser checks on every page (no console
  errors), input fuzzing, URL round-trips, persistence, theme toggle, CSV export,
  share fallback, structural accessibility audit.
- Subdomain prep: fovlab.shutterspeedlabs.com config was tried and reverted because DNS is
  not configured yet (root-base build broke the github.io deployment). The new sensor-chain
  logo, custom 404, privacy page, offline link checker, CI gate (tests, astro check,
  internal links, Lighthouse), Dependabot and pinned Actions stayed.
- Bug/SEO/quality pass: header actions on every page, per-page canonical URLs, URL and
  empty-input edge cases, per-page schema, noindex 404, shared input helper, dead code removed.
- Test and CI hardening: 42 unit tests, SEO build check, Lighthouse on all 20 pages via LHCI;
  Actions pinned and bumped to current majors; Dependabot; branch protection on `main`;
  Pages source switched to GitHub Actions; vulnerability alerts enabled.
- Release v2.0.0, Astro 7.5.3, Hostinger root-build + FTP job + .htaccess, per-page OG cards,
  Playwright E2E (7 tests), keyboard segmented controls, performance pass (~8× faster compute).
- Extended catalog: 16 more tools (aperture finder, rolling shutter, bit-depth, binning, CRA,
  TTP curves, thermal contrast, turbulence, spectral bands, laser safety, LiDAR density,
  Strehl, stereo depth, SWaP, slanted edge, projected area) — 37 pages, 58 unit tests.

## Next
- Provide the GoatCounter site code, then set the `GOATCOUNTER_SITE` repository variable.
- Subdomain move to fovlab.shutterspeedlabs.com is pending DNS: add the CNAME
  record, set the domain in Pages settings, then drop `base` and update `site`.
- Dependabot TypeScript 7 PR is on hold until Astro supports it.
- Possible future work: richer target sets, spectral atmosphere model, more exports.
