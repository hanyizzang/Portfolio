// Dev utility: screenshots of every journey label, desktop + mobile.
// node scripts/shots.mjs [outDir] [labels,comma,separated]   (dev server must be running)
import { chromium, devices } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] ?? 'test-results/shots';
const only = process.argv[3]?.split(',');
const base = process.env.SHOTS_URL ?? 'http://localhost:5173/Portfolio/';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [name, opts] of [['desktop', { viewport: { width: 1440, height: 900 } }], ['mobile', { ...devices['iPhone 13'] }]]) {
  const page = await (await browser.newContext(opts)).newPage();
  page.on('console', (m) => m.type() === 'error' && console.log(`[${name}] console:`, m.text()));
  page.on('pageerror', (e) => console.log(`[${name}] pageerror:`, e.message));
  await page.goto(`${base}?debug&skipintro`);
  await page.waitForFunction(() => document.body.dataset.scene === 'hero', null, { timeout: 30000 });
  await page.waitForTimeout(1200);
  const labels = only ?? ['hero', 'about', 'zoom', 'record-0', 'record-1', 'flip', 'back', 'end'];
  for (const label of labels) {
    await page.evaluate((l) => window.__debug.journey.goToLabel(l, { instant: true }), label);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/${name}-${label}.png` });
  }
  await page.close();
}
await browser.close();
console.log('saved to', out);
