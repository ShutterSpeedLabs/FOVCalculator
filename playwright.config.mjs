import { defineConfig } from '@playwright/test';

const use = {
  baseURL: 'http://localhost:4321/FOVCalculator/',
  trace: 'retain-on-failure',
};
// Locally use the installed Chrome; CI installs Playwright's own Chromium.
if (!process.env.CI) use.channel = 'chrome';

export default defineConfig({
  testDir: 'tests/e2e',
  // Several tests drive hundreds of model evaluations or launch extra browsers;
  // 30 s was too tight when the suite runs in parallel.
  timeout: 60000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use,
  webServer: {
    command: 'npm run preview -- --port 4321',
    url: 'http://localhost:4321/FOVCalculator/',
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});
