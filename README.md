![FOVLab EO/IR sensor performance calculator](public/og-image.png)

# FOVLab · EO/IR Sensor Performance Calculator

A scientific web tool for electro-optical / infrared sensor range performance,
built on **STANAG 4347 Ed.1** (Annex A/B MRTD intersection) with a **Johnson criteria**
legacy mode. Field of view, IFOV, D/R/I ranges and a printable STANAG report are
computed entirely in the browser.

**Live:** https://shutterspeedlabs.github.io/FOVCalculator/

## Features

- **FOV / IFOV** for any array resolution, detector pitch and multiple focal lengths
- **STANAG 4347** nominal static detection / recognition / identification ranges
  (Annex A contrast intersection, Annex B average MRTD, 1/3/6 line pairs @ 50%)
- **Johnson legacy** criteria (1 / 4 / 6.4 line pairs) for historical comparison
- **MRTD** from measured H/V curves or calculated from NETD + sampling MTF,
  with a log–log curve plot
- Multi-target and multi-lens comparison chart, consolidated range matrix and
  τ = exp(−σR) transmission column
- **Shareable URLs** that encode the full configuration, plus each tool's settings
- Exports: **PDF** (print), **CSV** range matrix
- **Tool suite** (`/tools/`) sharing one System configuration (sensor, lens,
  wavelength, range) across pages, with per-tool settings remembered:
  - **MTF budget** — diffraction × detector × motion MTF, MTF50, contrast at Nyquist
  - **Atmospheric transmission** — Koschmieder extinction, τ vs range, dB
  - **Laser / LiDAR link budget** — spot size, received power, electrons, SNR, max range
  - **Data rate & storage** — raw/compressed bitrate, frame size, capture storage
  - **Motion blur & stabilization** — blur in pixels, max exposure, motion MTF
  - **Lens & imaging equation** — image distance, magnification, image height
  - **Stops, pupils & f-number** — entrance pupil, working f/#, NA, relative light
  - **Étendue & optical invariant** — throughput, cone solid angle, coupling
  - **Diffraction & resolution** — Airy disk, Rayleigh, Dawes, cut-off, pixel sampling
  - **Depth of field & focus** — hyperfocal, near/far limits, total DoF
  - **Sensor format & coverage** — physical size, diagonal, image-circle coverage, FOV
  - **Blackbody & band radiance** — Planck, Wien peak, band integration, in-band fraction
  - **Radiometric chain** — radiance → irradiance → photons → electrons → well fill
  - **Exposure, SNR & dynamic range** — shot/dark/read noise budget, DR in dB and bits
  - **Photometry ↔ radiometry** — V(λ), luminous efficacy, lux ↔ W/m², lumens ↔ watts
  - **Gaussian beam propagation** — Rayleigh range, expansion, divergence, focused waist

  The laser/LiDAR link budget also covers pulse trains: PRF, pulse averaging and
  square versus Gaussian waveforms.
- Dark / light themes, responsive layout, keyboard and screen-reader friendly
- **PWA**: installable and works offline (service worker)
- No backend, no database, no cookies, no third-party requests at runtime

## Method in one line

The nominal range is where the atmosphere-attenuated target contrast equals the
average MRTD required at that range:

```
ΔT₀ · e^(−σR) = MRTDav( n · R / H )
```

solved numerically by bisection. Full derivation, assumptions and references are on
the site at `/method/` ([source](src/pages/method.astro)).

## Development

Requires Node 24+.

```bash
npm install
npm run dev      # http://localhost:4321/FOVCalculator/
npm test         # unit tests for the math engine (node:test)
npm run test:e2e # Playwright browser tests (run `npm run build` first)
npm run build    # static output in dist/ plus per-page OG cards
npm run preview  # serve the production build
```

## Project structure

```
src/
  lib/math.js          pure calculation engine (no DOM) + unit-tested
  lib/tools.js         pure math for the tool suite (MTF, atmosphere, link budget, data rate, motion, optics)
  lib/persist.js       per-tool settings store helpers
  lib/system.js        shared System configuration (localStorage + URL)
  lib/url.js           normalised base path helper
  scripts/calculator.js  DOM wiring, charts, exports, share links
  scripts/system-panel.js  shared System configuration panel
  scripts/tool-settings.js  restores and saves each tool's inputs
  scripts/theme.js     shared dark/light toggle for every page
  scripts/tool-*.js    one controller per tool page
  components/          Logo, Icon, Header, Footer, SystemPanel
  layouts/BaseLayout.astro  head/meta/OG/JSON-LD/PWA registration
  layouts/ToolLayout.astro  shell for tool pages (inputs / results / method)
  pages/index.astro    calculator
  pages/method.astro   methodology, assumptions, references, FAQ
  pages/tools/         tools index and one page per tool
  styles/global.css    design system (dark + light, print)
public/                favicon, PWA icons, manifest, service worker, OG image
tests/math.test.mjs    engine tests
tests/tools.test.mjs   tool math and system config tests
scripts/generate-assets.mjs  regenerates PNG icons and the OG card via sharp
```

## Deployment

Pushing to `main` runs tests and `astro check`, builds the site, checks internal
links and runs a Lighthouse audit, then deploys `dist/` to GitHub Pages via
`.github/workflows/static.yml`. Repository settings → Pages → Source must be
**GitHub Actions**.

### Analytics (optional)

No analytics ships by default. To enable the privacy-friendly GoatCounter counter,
set a repository variable `GOATCOUNTER_SITE` (Settings → Variables) or export
`PUBLIC_GOATCOUNTER_SITE` for a local build (see `.env.example`). GoatCounter is
cookie-free and counts page views only; the method page documents this.

### Hostinger (target: https://fovlab.shutterspeedlabs.com/)

The Astro config reads the host from the environment, so one repo builds for both:

- GitHub Pages (mirror): defaults, base `/FOVCalculator`.
- Hostinger: `SITE_URL=https://fovlab.shutterspeedlabs.com SITE_BASE=/`.

The `hostinger` job in `static.yml` builds the root variant and uploads `dist/`
over FTP. Configure it once:

1. In Hostinger hPanel, create the subdomain `fovlab`, set its document root to
   a folder (e.g. `public_html/fovlab`) and enable the free SSL certificate.
2. Create an FTP account (or use the main one) and note host, user and password.
3. In GitHub → Settings → Secrets and variables → Actions, add the secrets
   `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD` and the variable
   `FTP_SERVER_DIR` (e.g. `public_html/fovlab/`, with a trailing slash).

`public/.htaccess` is deployed with the build: custom 404, HTTPS/www redirects,
caching, compression and security headers (Apache/LiteSpeed only, ignored by
GitHub Pages).

The GitHub Pages mirror stays live at the project path above.

## Standards & references

- STANAG 4347 (Ed. 1), 18 July 1995 — *Definition of Nominal Static Range Performance for Thermal Imaging Systems*
- Johnson, J. (1958) — Analysis of image forming systems
- Lloyd, J. M. (1975) — *Thermal Imaging Systems*
- Vollmerhausen, R. & Jacobs, E. (2004) — TTP metric, US Army NVESD
- Born, M. & Wolf, E. (1999) — *Principles of Optics* (Airy, Rayleigh, Sparrow criteria)
- Koschmieder, H. (1924) — Theorie der horizontalen Sichtweite
- CIE 018:2019 / CIE 017:2020 — photopic V(λ) and photometric quantities
- ISO 12233 — spatial-frequency response (MTF) conventions

## Disclaimer

This tool is an engineering aid. It does not replace laboratory MRTD measurement,
spectral atmospheric modelling or formal acceptance testing. 70% / 90% values are
non-STANAG TTPF extensions.

© ShutterSpeed Labs
