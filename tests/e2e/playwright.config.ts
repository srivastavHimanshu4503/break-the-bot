/**
 * Playwright configuration (ADR-0012).
 *
 * Runs against the isolated stack in docker-compose.e2e.yml, which global setup starts and
 * global teardown removes. Tests run serially in one worker: the platform allows only one
 * live event at a time, so journeys that activate events cannot safely overlap.
 */
import { defineConfig, devices } from '@playwright/test';

import { FRONTEND_URL } from './support/env';

export default defineConfig({
  testDir: './specs',
  fullyParallel: false,
  workers: 1,
  forbidOnly: true,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  globalSetup: './support/global-setup.ts',
  globalTeardown: './support/global-teardown.ts',
  use: {
    baseURL: FRONTEND_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
