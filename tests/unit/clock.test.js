import { test, expect } from 'vitest';
import { handAngles, hourSlots, angleForHour } from '../../src/logic/clock.js';

test('handAngles at 3:00:00', () => {
  const a = handAngles(new Date(2026, 0, 1, 15, 0, 0));
  expect(a.hour).toBeCloseTo(Math.PI / 2);
  expect(a.minute).toBeCloseTo(0);
});
test('hour hand includes minutes', () => {
  expect(handAngles(new Date(2026, 0, 1, 6, 30, 0)).hour).toBeCloseTo((6.5 / 12) * 2 * Math.PI);
});
test('hourSlots', () => {
  expect(hourSlots(4)).toEqual([3, 6, 9, 12]);
  expect(hourSlots(3)).toEqual([4, 8, 12]);
  expect(() => hourSlots(5)).toThrow();
});
test('angleForHour(12) is 0', () => expect(angleForHour(12)).toBe(0));
