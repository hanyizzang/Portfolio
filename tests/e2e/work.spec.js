import { test, expect } from '@playwright/test';
import { records } from '../../src/data/records.js';
import { bootHero } from './helpers.js';

test('click record opens work url and back restores record', async ({ page }) => {
  await bootHero(page);
  await page.evaluate(() => window.__debug.journey.goToRecord(1, { instant: true }));
  await page.locator('.record-layer[data-index="1"] .record-open').click();
  await expect(page).toHaveURL(new RegExp(`/work/${records[1].slug}/$`));
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'work');
  await page.goBack();
  await expect(page.locator('body')).toHaveAttribute('data-record', '1');
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'record');
});

test('direct entry skips intro', async ({ page }) => {
  await page.goto(`./work/${records[1].slug}/`);
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'work');
  await expect(page.locator('h1')).toHaveText(records[1].title);
});

test('direct entry back button lands on the record', async ({ page }) => {
  await page.goto(`./work/${records[2].slug}/?debug`);
  await page.locator('.work-back').click();
  await expect(page.locator('body')).toHaveAttribute('data-record', '2', { timeout: 30000 });
  await expect(page).toHaveURL(/\/Portfolio\/(\?debug)?$/);
});

test('unknown slug shows 404', async ({ page }) => {
  await page.goto('./work/nope/');
  await expect(page.locator('[data-404]')).toBeVisible();
});
