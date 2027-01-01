import { defineConfig } from '@playwright/test';

process.env.NEXT_PUBLIC_APP_URL ||= 'http://localhost:9002';

/** One folder per feature group, one file per feature. Setup and rules: e2e/README.md */
export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/setup.ts',
  outputDir: 'test-results',
  // One at a time: the tests of a group share a database.
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.NEXT_PUBLIC_APP_URL,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    permissions: ['camera', 'microphone', 'clipboard-read', 'clipboard-write'],
    launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  },
  webServer: {
    command: 'npx next start -p 9002',
    url: 'http://localhost:9002/login',
    timeout: 60_000,
    reuseExistingServer: !process.env.CI,
  },
});
