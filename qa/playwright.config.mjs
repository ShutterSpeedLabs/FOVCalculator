/* FOVLab release QA suite — Playwright configuration.
   Run from the project root:  npm run qa            (Chromium desktop)
                               npm run qa:full       (+ mobile, Firefox, WebKit)
   Test another build or the live site:  QA_BASE_URL=https://…/FOVCalculator/ npm run qa
   See qa/README.md for the full runbook. */
import { defineConfig, devices } from '@playwright/test';

const external = process.env.QA_BASE_URL;
const baseURL = external ?? 'http://localhost:4322/FOVCalculator/';

export default defineConfig({
  testDir: './specs',
  outputDir: './results/artifacts',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: './results/report', open: 'never' }],
    ['json', { outputFile: './results/results.json' }],
  ],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // Baseline: everything runs here.
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1400, height: 900 } } },
    // Phone layout: page, layout and interaction specs (tagged @mobile).
    { name: 'mobile', use: { ...devices['Pixel 7'] }, grep: /@mobile/ },
    // Other engines: everything except Chromium-only checks (tagged @chromium-only).
    { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1400, height: 900 } }, grepInvert: /@chromium-only/ },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1400, height: 900 } }, grepInvert: /@chromium-only/ },
  ],
  // Serve the production build (npm run build first). Skipped when QA_BASE_URL is set.
  webServer: external ? undefined : {
    command: 'npx astro preview --port 4322',
    cwd: '..',
    url: 'http://localhost:4322/FOVCalculator/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
