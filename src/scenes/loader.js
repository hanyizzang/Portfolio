import { loadWatch, createWatchRig } from '../three/watch.js';

// ⓪ Loading: a 2D dial whose second hand sweeps one turn as the 3D watch arrives.
// Resolves once the watch is loaded, shaders compiled and the hand has finished its lap.
export async function runLoader({ stage, slowload = 0, url, reducedMotion = false }) {
  const el = document.getElementById('loader');
  const ticks = el.querySelector('.loader-ticks');
  const hand = el.querySelector('.loader-hand');
  const count = el.querySelector('.loader-count span');
  const lines = [];
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const major = i % 5 === 0;
    const r0 = major ? 84 : 90;
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('x1', Math.sin(a) * r0);
    l.setAttribute('y1', -Math.cos(a) * r0);
    l.setAttribute('x2', Math.sin(a) * 100);
    l.setAttribute('y2', -Math.cos(a) * 100);
    if (major) l.classList.add('major');
    ticks.append(l);
    lines.push(l);
  }

  let target = 0;
  let shown = 0;
  let resolveLap;
  const lap = new Promise((r) => { resolveLap = r; });
  const t0 = performance.now();
  let last = t0;
  (function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    const timeCap = slowload ? Math.min(1, (now - t0) / slowload) : 1;
    const goal = Math.min(target, timeCap);
    // the hand ticks forward like a real seconds hand, never backwards
    shown = Math.min(goal, shown + Math.max(0.0, (goal - shown) * Math.min(1, dt * 6)) + dt * 0.02);
    const sec = reducedMotion ? shown * 60 : Math.floor(shown * 60 * 5) / 5;
    hand.style.transform = `rotate(${sec * 6}deg)`;
    lines.forEach((l, i) => l.classList.toggle('passed', i < sec));
    const pct = Math.round(shown * 100);
    count.textContent = String(pct).padStart(2, '0');
    el.setAttribute('aria-valuenow', pct);
    if (shown >= 0.999 && target >= 1) { resolveLap(); return; }
    requestAnimationFrame(tick);
  })(t0);

  const T = performance.now();
  const root = await loadWatch(url, stage.renderer, (p) => { target = Math.max(target, p * 0.8); });
  target = Math.max(target, 0.8);
  const tLoad = performance.now();
  stage.scene.add(root);
  const rig = createWatchRig(root);
  try { await stage.renderer.compileAsync(stage.scene, stage.camera); } catch { /* compile on first frame instead */ }
  target = 1;
  console.debug('[loader] load', Math.round(tLoad - T), 'ms, compile', Math.round(performance.now() - tLoad), 'ms');
  await lap;
  el.classList.add('done');
  return rig;
}
