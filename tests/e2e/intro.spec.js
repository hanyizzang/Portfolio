import { test, expect } from '@playwright/test';

test('crown ignores clicks before ready and double clicks', async ({ page }) => {
  await page.goto('./?debug&slowload=1500');
  await page.locator('#crown-hit').click({ force: true });
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'loading');
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'intro', { timeout: 30000 });
  await page.locator('#crown-hit').dblclick();
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'hero', { timeout: 5000 });
  expect(await page.evaluate(() => window.__debug.lidOpenCount)).toBe(1);
});

test('mute toggles with M and persists', async ({ page }) => {
  await page.goto('./?debug&skipintro');
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'hero', { timeout: 30000 });
  await page.keyboard.press('m');
  await expect(page.locator('#mute')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('#mute')).toHaveAttribute('aria-pressed', 'true');
});
