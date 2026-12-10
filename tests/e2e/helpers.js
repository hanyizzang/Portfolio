import { expect } from '@playwright/test';

export function expectColor(actual, expected, tol = 3) {
  expect(actual, 'color sample missing').toBeTruthy();
  actual.forEach((v, i) => expect(Math.abs(v - expected[i]), `channel ${i}: ${actual} vs ${expected}`).toBeLessThanOrEqual(tol));
}

export async function bootHero(page, query = '') {
  await page.goto(`./?debug&skipintro${query}`);
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'hero', { timeout: 30000 });
}
