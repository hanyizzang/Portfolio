import { test, expect } from '@playwright/test';
import { records } from '../../src/data/records.js';
import { hourSlots } from '../../src/logic/clock.js';
import { bootHero } from './helpers.js';

test('scroll reaches each record with matching hour', async ({ page }) => {
  await bootHero(page);
  const slots = hourSlots(records.length);
  for (let i = 0; i < records.length; i++) {
    await page.evaluate((i) => window.__debug.journey.goToRecord(i, { instant: true }), i);
    await expect(page.locator('body')).toHaveAttribute('data-record', String(i));
    expect(await page.evaluate(() => window.__debug.handAngles().hour)).toBeCloseTo(((slots[i] % 12) / 12) * 2 * Math.PI, 2);
  }
});

test('fast scroll lands on correct record', async ({ page }) => {
  await bootHero(page);
  const vh = page.viewportSize().height;
  await page.mouse.move(200, 200);
  await page.mouse.wheel(0, vh * 6);
  await page.mouse.wheel(0, -vh * 2);
  await expect(page.locator('body')).toHaveAttribute('data-record', /\d/, { timeout: 5000 });
  await expect.poll(() => page.evaluate(() => {
    const i = Number(document.body.dataset.record);
    return Math.abs(window.__debug.handAngles().hour - window.__debug.hourForRecord(i));
  }), { timeout: 8000 }).toBeLessThan(0.01);
  expect(await page.evaluate(() => window.__debug.audioPlays('handTick'))).toBeLessThan(10);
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
