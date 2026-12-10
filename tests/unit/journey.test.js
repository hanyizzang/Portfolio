import { test, expect } from 'vitest';
import { cameraForPose, lerpPose, posesFor, POSE_ORDER } from '../../src/logic/framing.js';
import { buildLabels, sceneAt, recordAt, sectionAt, SECTIONS } from '../../src/logic/journey.js';

test('cameraForPose: radius fraction and screen offset', () => {
  const c = cameraForPose({ r: 0.25, cx: 0.7, cy: 0.5 }, 30);
  // visible half height at d must be R / (2 r) * 2 = 1 / (2 * 0.25) * ... → 2 units
  expect(c.d * Math.tan((15 * Math.PI) / 180)).toBeCloseTo(2);
  expect(c.offX).toBeCloseTo(-0.2);
  expect(c.offY).toBeCloseTo(0);
});

test('lerpPose interpolates every field', () => {
  const p = lerpPose({ r: 0, cx: 0, cy: 0, yaw: 0, lid: 0 }, { r: 1, cx: 1, cy: 1, yaw: 2, lid: 1 }, 0.5);
  expect(p).toEqual({ r: 0.5, cx: 0.5, cy: 0.5, yaw: 1, lid: 0.5 });
});

test('posesFor has every pose for portrait and landscape', () => {
  for (const a of [0.46, 1.78]) {
    const ps = posesFor(a);
    for (const k of POSE_ORDER) expect(ps[k], `${k}@${a}`).toBeTruthy();
    expect(ps.back.yaw).toBeCloseTo(Math.PI);
  }
});

test('labels in order with one record label per record', () => {
  const L = buildLabels(4);
  expect(Object.keys(L)).toEqual(['hero', 'about', 'zoom', 'record-0', 'record-1', 'record-2', 'record-3', 'flip', 'back', 'end']);
  const times = Object.values(L);
  expect(times.every((t, i) => i === 0 || t > times[i - 1])).toBe(true);
});

test('scene, record and section mapping', () => {
  const L = buildLabels(3);
  expect(sceneAt(L.hero, L)).toBe('hero');
  expect(sceneAt(L.about, L)).toBe('about');
  expect(sceneAt(L.zoom, L)).toBe('zoom');
  expect(sceneAt(L['record-1'], L)).toBe('record');
  expect(sceneAt(L.back, L)).toBe('back');
  expect(sceneAt(L.end, L)).toBe('end');
  expect(recordAt(L['record-2'] + 0.3, L)).toBe(2);
  expect(recordAt(L.hero, L)).toBe(null);
  expect(sectionAt(L.hero, L)).toBe('home');
  expect(sectionAt(L.about, L)).toBe('about');
  expect(sectionAt(L['record-0'], L)).toBe('works');
  expect(sectionAt(L.back, L)).toBe('contact');
  expect(SECTIONS.map((s) => s.id)).toEqual(['home', 'about', 'works', 'contact']);
});

test('works pose pushes through the dial; records start later', () => {
  expect(POSE_ORDER).toEqual(['hero', 'about', 'dial', 'works', 'back', 'end']);
  for (const a of [0.46, 1.78]) expect(posesFor(a).works.r).toBeGreaterThan(posesFor(a).dial.r * 3);
  expect(buildLabels(4)['record-0']).toBe(3.0);
});
