import { defineConfig, devices } from '@playwright/test';

/**
 * Local machines without the bundled Playwright browser can run against an installed
 * browser channel (e.g. `PLAYWRIGHT_CHANNEL=msedge npm run e2e`). CI leaves it unset and
 * uses the Playwright-managed Chromium.
 */
const browserChannel = process.env['PLAYWRIGHT_CHANNEL'];

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  workers: process.env['CI'] ? 2 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:3001',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(browserChannel ? { channel: browserChannel } : {}),
      },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3001',
    reuseExistingServer: !process.env['CI'],
    timeout: 120 * 1000,
  },
});
