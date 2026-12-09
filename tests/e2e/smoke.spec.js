import { test, expect } from '@playwright/test';

test('boots into loading scene', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'loading');
  await expect(page.locator('canvas#stage')).toBeVisible();
});
