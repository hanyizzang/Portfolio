import { createPendulum, stepPendulum, nudge } from '../logic/pendulum.js';
import { projectToScreen } from './intro.js';

// The chain is long (pivot far above the frame), so the physics angle is scaled down
// for display: a gentle sway of the case rather than a full swing.
const VISUAL = 0.085;

// ③ Pendulum. weight() (0..1, from the journey) fades the swing out before the zoom.
export function startHero({ stage, rig, freeze = null, reducedMotion = false, weight = () => 1 }) {
  const p = createPendulum({ theta0: 0.5, length: 1.35, damping: 0.22, floor: 0.06 });
  if (reducedMotion) { p.theta = 0.03; p.omega = 0; }
  if (freeze !== null) { p.theta = freeze; p.omega = 0; }
  const still = reducedMotion || freeze !== null;
  let running = true;

  // Desktop: sweeping the pointer across the watch gives it a push.
  const fine = matchMedia('(pointer: fine)').matches;
  const scr = {};
  let lastX = null;
  let lastT = 0;
  const onMove = (e) => {
    const now = performance.now();
    if (lastX !== null && !still && weight() > 0.9) {
      const vx = (e.clientX - lastX) / Math.max(now - lastT, 1); // px/ms
      projectToScreen(rig.root, stage.camera, stage.size, scr);
      const near = Math.abs(e.clientX - scr.x) < stage.size.h * 0.22 && Math.abs(e.clientY - scr.y) < stage.size.h * 0.3;
      if (near && Math.abs(vx) > 1.2) nudge(p, Math.sign(vx) * Math.min(Math.abs(vx) * 0.25, 0.9));
    }
    lastX = e.clientX;
    lastT = now;
  };
  if (fine) window.addEventListener('pointermove', onMove, { passive: true });

  stage.onFrame((dt) => {
    if (!running) return;
    if (!still) stepPendulum(p, dt);
    rig.pivot.rotation.z = p.theta * VISUAL * weight();
  });

  return {
    theta: () => p.theta,
    stop() { running = false; window.removeEventListener('pointermove', onMove); },
  };
}
