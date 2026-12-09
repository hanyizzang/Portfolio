import { test, expect } from 'vitest';
import { pickTier } from '../../src/logic/quality.js';

test('touch caps dpr 1.5', () => expect(pickTier({ dpr: 3, isTouch: true, avgFrameMs: 10 }).pixelRatio).toBe(1.5));
test('desktop caps dpr 2', () => expect(pickTier({ dpr: 3, isTouch: false, avgFrameMs: 10 }).pixelRatio).toBe(2));
test('slow frames downgrade', () => {
  expect(pickTier({ dpr: 2, isTouch: true, avgFrameMs: 22 }).name).toBe('medium');
  expect(pickTier({ dpr: 2, isTouch: true, avgFrameMs: 35 })).toMatchObject({ name: 'low', pixelRatio: 1 });
});
