import { test, expect } from 'vitest';
import { fitDistance } from '../../src/logic/framing.js';

test('height-limited on wide screens', () => {
  const d = fitDistance({ fovDeg: 90, aspect: 2, width: 2, height: 2, margin: 1 });
  expect(d).toBeCloseTo(1);
});
test('width-limited on portrait screens', () => {
  const d = fitDistance({ fovDeg: 90, aspect: 0.5, width: 2, height: 2, margin: 1 });
  expect(d).toBeCloseTo(2);
});
