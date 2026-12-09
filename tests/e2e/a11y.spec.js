import { test, expect } from '@playwright/test';
import { records } from '../../src/data/records.js';

test('reduced motion: no pendulum swing, journey still navigable', async ({ browser }) => {
  const page = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage();
  await page.goto('./?debug&skipintro');
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'hero', { timeout: 30000 });
  const a = await page.evaluate(() => window.__debug.pendulumTheta());
  await page.waitForTimeout(1000);
  expect(Math.abs((await page.evaluate(() => window.__debug.pendulumTheta())) - a)).toBeLessThan(0.001);
  await page.evaluate(() => window.__debug.journey.goToRecord(2, { instant: true }));
  await expect(page.locator('body')).toHaveAttribute('data-record', '2');
});

test('keyboard reaches crown and starts', async ({ page }) => {
  await page.goto('./?debug');
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'intro', { timeout: 30000 });
  await page.keyboard.press('Tab');
  await expect(page.locator('#crown-hit')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'hero');
});

test('no webgl shows fallback list', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'fallback');
  await expect(page.locator('.fallback a')).toHaveCount(records.length);
});
