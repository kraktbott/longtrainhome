import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// In a Claude cloud session Chrome is preinstalled; CI installs Playwright's own Chromium.
const local = process.env.CHROME_PATH ?? '/usr/bin/google-chrome';
const executablePath = !process.env.CI && existsSync(local) ? local : undefined;
// Set SITE_URL to run the same tests against the deployed site.
const site = process.env.SITE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: 0,
  timeout: 45_000,
  reporter: 'list',
  use: {
    baseURL: site ?? 'http://localhost:4173/',
    viewport: { width: 1280, height: 720 },
    launchOptions: {
      ...(executablePath ? { executablePath } : {}),
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
    },
  },
  ...(site ? {} : {
    webServer: { command: 'npm run build && npm run preview', port: 4173, reuseExistingServer: !process.env.CI, timeout: 60_000 },
  }),
});
