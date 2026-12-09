import { test, expect } from '@playwright/test';
import { profile } from '../../src/data/profile.js';
import { bootHero } from './helpers.js';

test('back reveals engraving and copies email', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await bootHero(page);
  await page.evaluate(() => window.__debug.journey.goToLabel('back', { instant: true }));
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'back');
  await page.locator('.copy-email').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(profile.email);
  await expect(page.locator('#toast')).toHaveText('Copied');
});

test('end closes lid and restart returns to hero', async ({ page }) => {
  await bootHero(page);
  await page.evaluate(() => window.__debug.journey.goToLabel('end', { instant: true }));
  expect(await page.evaluate(() => window.__debug.lidOpen())).toBeLessThan(0.01);
  await page.getByRole('button', { name: '처음으로' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'hero');
});

test('intro text fits circle on mobile', async ({ page }) => {
  await bootHero(page);
  expect(await page.evaluate(() => window.__debug.engraving.overflow)).toBe(false);
});
