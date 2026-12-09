import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: 'http://localhost:5173/Portfolio/' },
  projects: [
    { name: 'Desktop Chrome', use: { ...devices['Desktop Chrome'] } },
    // iPhone 13 defaults to webkit; run on chromium so only chromium is installed.
    { name: 'iPhone 13', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173/Portfolio/',
    reuseExistingServer: !process.env.CI,
  },
});
