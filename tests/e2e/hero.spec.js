import { test, expect } from '@playwright/test';
import { expectColor, bootHero } from './helpers.js';

test('text over watch is dark, off watch is silver', async ({ page }) => {
  await bootHero(page, '&freeze=0');
  await page.waitForTimeout(300);
  const { over, off } = await page.evaluate(() => window.__debug.sampleHeadline());
  expectColor(over, [10, 12, 20]); // #0A0C14
  expectColor(off, [201, 204, 211]); // #C9CCD3
});

test('mask follows resize', async ({ page }) => {
  await bootHero(page);
  await page.setViewportSize({ width: 800, height: 600 });
  await expect.poll(() => page.evaluate(() => window.__debug.headlineMaskSize)).toEqual([400, 300]);
});

test('hands show current time', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 0, 1, 15, 0, 0));
  await bootHero(page);
  expect(await page.evaluate(() => window.__debug.handAngles().hour)).toBeCloseTo(Math.PI / 2, 2);
});
