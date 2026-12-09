import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  // Real GPU for WebGL (SwiftShader is ~10× slower and starves GSAP's ticker); few workers.
  workers: 2,
  timeout: 90000,
  expect: { timeout: 10000 },
  use: {
    baseURL: 'http://localhost:5173/Portfolio/',
    launchOptions: { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] },
  },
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
