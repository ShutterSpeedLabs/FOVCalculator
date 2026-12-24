# Release checklist

Tick every box in order. Stop at the first failure and fix it before continuing.

## 1. Code is ready

- [ ] All intended changes are committed; `git status` is clean.
- [ ] `npm install` done (after pulling dependency changes).

## 2. Automated gates (local)

- [ ] `npm test` — developer unit tests pass.
- [ ] `npm run check` — Astro type check: `0 errors`.
- [ ] `npm run build` — build completes.
- [ ] `npm run check:links` — all internal links resolve.
- [ ] `npm run check:seo` — metadata check passes.
- [ ] `npm run test:e2e` — developer browser tests pass.
- [ ] `npm run qa` — **release QA suite passes** (physics + all Chromium specs).
- [ ] For a major release: `npm run qa:full` — also phone viewport, Firefox and WebKit.
- [ ] If goldens changed on purpose: `git diff qa/golden` reviewed and every change explained (see README §4).

## 3. Manual checks

- [ ] `qa/BUG-HUNTING.md` sections 1–5 done in Chrome/Edge (about 20 minutes).
- [ ] Lighthouse on the calculator, one tool and `/report/`: accessibility ≥ 90, SEO ≥ 90.

## 4. Deploy — GitHub Pages

- [ ] Open a pull request; CI must be green (unit, type check, build & Lighthouse on every page, browser tests).
- [ ] Merge; the `Deploy` job in Actions succeeds.
- [ ] Live check: `QA_BASE_URL=https://shutterspeedlabs.github.io/FOVCalculator/ npm run qa` (or at least P-01, P-05, G-).

## 5. Deploy — Hostinger (https://fovlab.shutterspeedlabs.com)

Build for the subdomain root (PowerShell — Git Bash rewrites `/` into a Windows path):

```powershell
$env:SITE_URL = 'https://fovlab.shutterspeedlabs.com'; $env:SITE_BASE = '/'
npm run build
Remove-Item Env:SITE_URL; Remove-Item Env:SITE_BASE
```

- [ ] Check `dist/tools/mtf/index.html` has `<link rel="canonical" href="https://fovlab.shutterspeedlabs.com/tools/mtf/">`
      and stylesheets start with `/_astro/` (not `/FOVCalculator/`, not `C:/…`).
- [ ] Optional: test this build at the root before uploading
      (`$env:SITE_BASE='/'; npx astro preview --port 4323`, then `QA_BASE_URL=http://localhost:4323/`).
- [ ] Zip the **contents** of `dist/` (not the folder itself), including the hidden `.htaccess`:

```powershell
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory((Resolve-Path dist).Path, "$PWD\..\releases\fovlab-hostinger-<date>.zip", 'Optimal', $false)
```

- [ ] hPanel → **Websites → File Manager** → open the subdomain's folder (e.g. `public_html/fovlab`
      or `domains/fovlab.shutterspeedlabs.com/public_html`) → back up/delete the old files →
      **Upload** the zip → right-click → **Extract** into that folder → delete the zip.
- [ ] `.htaccess`, `index.html`, `404.html`, `sw.js` are directly in the folder (not in a subfolder).
- [ ] hPanel → **Security → SSL**: certificate active for the subdomain.
- [ ] Rebuild `dist/` for GitHub Pages afterwards (`npm run build` without the variables) so local tests use the right base.

## 6. After going live

- [ ] Open https://fovlab.shutterspeedlabs.com — calculator works, no console errors.
- [ ] `http://…` and `www.…` redirect to `https://fovlab.shutterspeedlabs.com`.
- [ ] `/does-not-exist/` shows the FOVLab 404 page.
- [ ] Theme toggle, search, one tool, `/report/` work; hard reload (Ctrl+Shift+R) shows the new version.
- [ ] Live QA: `$env:QA_BASE_URL='https://fovlab.shutterspeedlabs.com/'; npm run qa`.
