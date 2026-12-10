import { test, expect } from '@playwright/test';
import { records } from '../../src/data/records.js';
import { bootHero } from './helpers.js';

const canvasOpacity = (page) => page.evaluate(() => getComputedStyle(window.__debug.stage.renderer.domElement).opacity);
const axisFormed = (page) => page.evaluate(() => document.getElementById('works-axis').dataset.formed === 'true');

test('each record shows the axis with its own hour numeral', async ({ page }) => {
  await bootHero(page);
  const seen = new Set();
  for (let i = 0; i < records.length; i++) {
    await page.evaluate((i) => window.__debug.journey.goToRecord(i, { instant: true }), i);
    await expect(page.locator('body')).toHaveAttribute('data-record', String(i));
    expect(await axisFormed(page)).toBe(true);
    seen.add(await page.locator('#works-axis .wa-numeral').textContent());
  }
  expect(seen.size).toBe(records.length);
});

test('fast scroll lands on correct record', async ({ page }) => {
  await bootHero(page);
  const vh = page.viewportSize().height;
  await page.mouse.move(200, 200);
  await page.mouse.wheel(0, vh * 6);
  await page.mouse.wheel(0, -vh * 2);
  await expect(page.locator('body')).toHaveAttribute('data-record', /\d/, { timeout: 5000 });
  await expect.poll(() => axisFormed(page), { timeout: 8000 }).toBe(true);
  expect(await page.evaluate(() => window.__debug.audioPlays('handTick'))).toBeLessThan(10);
});

test('jump to a record forms the axis and hides the 3D hands', async ({ page }) => {
  await bootHero(page);
  await page.evaluate(() => window.__debug.journey.goToRecord(2, { instant: true }));
  await expect(page.locator('body')).toHaveAttribute('data-record', '2');
  expect(await axisFormed(page)).toBe(true);
  expect(await page.evaluate(() => window.__debug.handsVisible())).toBe(false);
  await expect.poll(() => canvasOpacity(page)).toBe('0');
  await page.evaluate(() => window.__debug.journey.goToLabel('about', { instant: true }));
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'about');
  expect(await page.evaluate(() => window.__debug.handsVisible())).toBe(true);
  await expect.poll(() => canvasOpacity(page)).toBe('1');
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('works-axis')).opacity)).toBe('0');
});

test('leaving the last record for contact restores the watch', async ({ page }) => {
  await bootHero(page);
  await page.evaluate((n) => window.__debug.journey.goToRecord(n - 1, { instant: true }), records.length);
  await page.evaluate(() => window.__debug.journey.goToLabel('back', { instant: true }));
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'back');
  expect(await page.evaluate(() => window.__debug.handsVisible())).toBe(true);
  await expect.poll(() => canvasOpacity(page)).toBe('1');
});

test('dial nav jumps to record', async ({ page }) => {
  await bootHero(page);
  await page.getByRole('button', { name: records[2].title, exact: true }).click();
  await expect(page.locator('body')).toHaveAttribute('data-record', '2', { timeout: 8000 });
});

test('top nav reaches about, works and contact', async ({ page }) => {
  await bootHero(page);
  for (const [name, scene] of [['About', 'about'], ['Works', 'record'], ['Contact', 'back'], ['Home', 'hero']]) {
    await page.locator('.nav-link', { hasText: name }).click();
    await expect(page.locator('body')).toHaveAttribute('data-scene', scene, { timeout: 8000 });
    await expect(page.locator(`.nav-link[aria-current="true"]`)).toContainText(name);
  }
});
