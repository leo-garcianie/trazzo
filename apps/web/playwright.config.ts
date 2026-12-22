import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
// The ones of apps/api/test/serve.ts
const API_URL = 'http://localhost:3101';
const AUTH_URL = 'http://localhost:3102';

/** The real app in a real browser, as people get it. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // They all share one API with its database in memory.
  workers: 4,
  expect: { timeout: 10_000 },
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    // The Chrome that is already there, also in GitHub: nothing to download.
    channel: 'chrome',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'computer', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'phone',
      use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } },
    },
  ],
  webServer: [
    {
      command: 'pnpm --filter api serve:test',
      url: `${API_URL}/api/v1/health`,
      timeout: 180_000,
    },
    {
      command: `pnpm build && pnpm start --port ${PORT}`,
      url: `http://localhost:${PORT}/login`,
      timeout: 180_000,
      env: {
        WEB_URL: `http://localhost:${PORT}`,
        API_URL,
        SUPABASE_URL: AUTH_URL,
        SUPABASE_PUBLISHABLE_KEY: 'only-for-tests',
      },
    },
  ],
});
