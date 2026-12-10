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

import { scriptedHands, mixHands, normalizeAngle, beatSecond } from '../../src/logic/clock.js';
test('scripted hands: minute turns 12× the hour, lands on 12 at whole hours', () => {
  const h = scriptedHands((3 / 12) * 2 * Math.PI, 1);
  expect(normalizeAngle(h.minute)).toBeCloseTo(0);
  expect(normalizeAngle(scriptedHands((3.5 / 12) * 2 * Math.PI, 1).minute)).toBeCloseTo(Math.PI);
});
test('mixHands blends real → scripted', () => {
  const out = {};
  mixHands({ hour: 0, minute: 0, second: 1 }, { hour: 2, minute: 4, second: 1 }, 0.5, out);
  expect(out).toEqual({ hour: 1, minute: 2, second: 1 });
});
test('normalizeAngle folds 2π to 0', () => {
  expect(normalizeAngle(2 * Math.PI)).toBe(0);
  expect(normalizeAngle(2 * Math.PI - 1e-7)).toBe(0);
  expect(normalizeAngle(-Math.PI / 2)).toBeCloseTo(1.5 * Math.PI);
});
test('beatSecond steps 5 times per second', () => {
  const step = (2 * Math.PI) / 60 / 5;
  expect(beatSecond(step * 2.7)).toBeCloseTo(step * 2);
});
