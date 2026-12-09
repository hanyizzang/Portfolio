import { test, expect } from 'vitest';
import { createPendulum, stepPendulum, nudge } from '../../src/logic/pendulum.js';

const run = (p, seconds) => { for (let t = 0; t < seconds; t += 1 / 60) stepPendulum(p, 1 / 60); return p; };
const amp = (p, seconds) => { let m = 0; for (let t = 0; t < seconds; t += 1 / 60) { stepPendulum(p, 1 / 60); m = Math.max(m, Math.abs(p.theta)); } return m; };

test('decays', () => expect(amp(run(createPendulum(), 10), 3)).toBeLessThan(0.2));
test('never fully stops (floor)', () => expect(amp(run(createPendulum(), 120), 3)).toBeGreaterThan(0.02));
test('huge dt is clamped', () => {
  const p = createPendulum();
  stepPendulum(p, 5);
  expect(Math.abs(p.theta)).toBeLessThanOrEqual(0.45 + 1e-6);
  expect(Number.isFinite(p.omega)).toBe(true);
  const ref = createPendulum();
  stepPendulum(ref, 1 / 30);
  expect(p.theta).toBeCloseTo(ref.theta, 12);
  expect(p.omega).toBeCloseTo(ref.omega, 12);
});
test('nudge adds swing', () => {
  const p = run(createPendulum(), 120);
  nudge(p, 1.0);
  expect(amp(p, 2)).toBeGreaterThan(0.1);
});
