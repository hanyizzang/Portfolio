import { test, expect } from 'vitest';
import { axisTargets, morphSegment, spinAngles, segmentEnds } from '../../src/logic/axis.js';

test('landscape axis: hour up 30%, minute spans full height', () => {
  const { hour, minute } = axisTargets(1440, 900);
  expect(hour).toMatchObject({ cx: 720, cy: 450, angle: 0, tail: 0 });
  expect(hour.len).toBeCloseTo(270);
  expect(minute).toMatchObject({ cx: 720, cy: 450, angle: Math.PI, len: 450, tail: 450 });
});

test('portrait axis lies horizontal: hour to IX, minute spans full width', () => {
  const { hour, minute } = axisTargets(390, 844);
  expect(hour.angle).toBeCloseTo(-Math.PI / 2);
  expect(hour.len).toBeCloseTo(117);
  expect(minute.angle).toBeCloseTo(Math.PI / 2);
  expect(minute.len + minute.tail).toBeCloseTo(390);
});

test('morphSegment takes the short way round', () => {
  const a = { cx: 0, cy: 0, angle: 0.1, len: 10, tail: 0 };
  const b = { cx: 10, cy: 20, angle: 2 * Math.PI - 0.1, len: 30, tail: 4 };
  const m = morphSegment(a, b, 0.5);
  expect(m.angle).toBeCloseTo(0);
  expect(m).toMatchObject({ cx: 5, cy: 10, len: 20, tail: 2 });
  expect(morphSegment(a, b, 0)).toEqual(a);
});

test('spin: hour one turn, minute two turns per record', () => {
  expect(spinAngles(1)).toEqual({ hour: 2 * Math.PI, minute: 4 * Math.PI });
  expect(spinAngles(0.5).minute).toBeCloseTo(2 * Math.PI);
});

test('segmentEnds: angle 0 points up the screen', () => {
  const e = segmentEnds({ cx: 100, cy: 100, angle: 0, len: 50, tail: 10 });
  expect(e.x2).toBeCloseTo(100);
  expect(e.y2).toBeCloseTo(50);
  expect(e.y1).toBeCloseTo(110);
});

test('morphSegment cw always turns clockwise', () => {
  const a = { cx: 0, cy: 0, angle: 0.01, len: 1, tail: 0 };
  const b = { cx: 0, cy: 0, angle: Math.PI - 0.1 + 0.2, len: 1, tail: 0 }; // just past half a turn
  const ccwTie = { ...a, angle: -0.01 };
  expect(morphSegment(ccwTie, { ...b, angle: Math.PI }, 0.5, {}, true).angle).toBeGreaterThan(0);
  expect(morphSegment(a, b, 0.5, {}, true).angle).toBeGreaterThan(0.01);
});

test('axisTargets honours an explicit portrait flag (narrow landscape)', () => {
  const { minute } = axisTargets(700, 600, true);
  expect(minute.angle).toBeCloseTo(Math.PI / 2);
  expect(axisTargets(700, 600, false).minute.angle).toBeCloseTo(Math.PI);
});
