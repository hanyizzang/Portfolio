import { test, expect } from '@playwright/test';
import { records } from '../../src/data/records.js';
import { bootHero } from './helpers.js';

const toRecord = (page, i) => page.evaluate((i) => window.__debug.journey.goToRecord(i, { instant: true }), i);

test('next moves to the following record', async ({ page }) => {
  await bootHero(page);
  await toRecord(page, 1);
  const url = page.url();
  await page.locator('.record-layer[data-index="1"] .record-next-btn').click();
  await expect(page.locator('body')).toHaveAttribute('data-record', '2', { timeout: 8000 });
  expect(page.url()).toBe(url);
});

test('next on the last record goes to contact', async ({ page }) => {
  await bootHero(page);
  await toRecord(page, records.length - 1);
  await page.locator(`.record-layer[data-index="${records.length - 1}"] .record-next-btn`).click();
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'back', { timeout: 8000 });
});

test('cover image no longer opens the detail page', async ({ page }) => {
  await bootHero(page);
  await toRecord(page, 0);
  await page.locator('.record-layer[data-index="0"] .record-cover').click();
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'record');
  expect(page.url()).not.toContain('/work/');
});

test('cover sits left of the axis, text right', async ({ page }, info) => {
  test.skip(info.project.name !== 'Desktop Chrome', 'landscape layout only');
  await bootHero(page);
  await toRecord(page, 0);
  const layer = page.locator('.record-layer[data-index="0"]');
  await expect(layer).toBeVisible();
  const w = page.viewportSize().width;
  const cover = await layer.locator('.record-cover').boundingBox();
  const text = await layer.locator('.record-text').boundingBox();
  expect(cover.x + cover.width).toBeLessThanOrEqual(w / 2 - 40);
  expect(text.x).toBeGreaterThanOrEqual(w / 2 + 40);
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
