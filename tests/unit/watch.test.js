import { test, expect } from 'vitest';
import { REQUIRED_NODES, validateWatch, createWatchRig } from '../../src/three/watch.js';
import { createPlaceholderWatch } from '../../src/three/placeholderWatch.js';

test('placeholder satisfies node contract', () => expect(validateWatch(createPlaceholderWatch())).toEqual([]));
test('validateWatch reports missing', () => {
  const g = createPlaceholderWatch(); g.getObjectByName('Lid').name = 'Lid.001';
  expect(validateWatch(g)).toEqual(['Lid']);
});
test('all nodes under PendulumPivot', () => {
  const g = createPlaceholderWatch(); const pivot = g.getObjectByName('PendulumPivot');
  for (const n of REQUIRED_NODES.filter(n => n !== 'PendulumPivot')) expect(pivot.getObjectByName(n)).toBeTruthy();
});
test('rig sets hand rotation clockwise', () => {
  const rig = createWatchRig(createPlaceholderWatch());
  rig.setHandAngles({ hour: Math.PI / 2, minute: 0, second: 0 });
  expect(rig.hands.hour.rotation.z).toBeCloseTo(-Math.PI / 2);
});
