import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against the real app: Angular on :4200 talking to the
 * NestJS API on :3000 (which needs its database).
 *
 *   E2E_PASSWORD=<admin password> npm run e2e
 *
 * Both servers are started for you unless they are already running.
 * Optional: E2E_USER (default admin@pharmora.in), E2E_BASE_URL, E2E_API_URL.
 */
const baseURL = process.env['E2E_BASE_URL'] ?? 'http://localhost:4200';
const apiURL = process.env['E2E_API_URL'] ?? 'http://localhost:3000/api';

export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/.results',
  fullyParallel: false,
  workers: 1,
  retries: process.env['CI'] ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { outputFolder: 'e2e/.report', open: 'never' }]],
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL,
    storageState: 'e2e/.auth/admin.json',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: [
    {
      command: 'npm run start:dev',
      cwd: '../backend',
      url: `${apiURL}/health`,
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: 'npm start',
      url: baseURL,
      reuseExistingServer: true,
      timeout: 180_000,
    },
  ],
});
