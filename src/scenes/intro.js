import * as THREE from 'three';
import gsap from 'gsap';
import { setScene } from '../state.js';

const v = new THREE.Vector3();

// Keep a DOM element on top of a 3D object's screen position (accessible hit areas).
export function projectToScreen(obj, camera, size, out = {}) {
  obj.getWorldPosition(v).project(camera);
  out.x = (v.x * 0.5 + 0.5) * size.w;
  out.y = (-v.y * 0.5 + 0.5) * size.h;
  out.visible = v.z < 1;
  return out;
}

// ①② Crown press → lid springs open. Clicks before `ready` and repeats are ignored.
export function runIntro({ stage, rig, audio, lidState, debug }) {
  const btn = document.getElementById('crown-hit');
  const hint = document.getElementById('intro-hint');
  const p = {};
  let glowT = 0;
  const follow = (dt, t) => {
    if (document.body.dataset.scene !== 'intro') return;
    projectToScreen(rig.crown, stage.camera, stage.size, p);
    // whole pixels only, so the hit area is 'stable' and doesn't jitter
    const tf = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
    if (btn.style.transform !== tf) btn.style.transform = tf;
    glowT += dt;
    if (!btn.disabled) rig.setCrownGlow(0.12 + 0.1 * Math.sin(t * 2.2));
  };
  stage.onFrame(follow);
  setScene('intro');
  btn.disabled = false;
  document.body.classList.add('ready');

  return new Promise((resolve) => {
    let pressed = false;
    btn.addEventListener('click', async () => {
      if (btn.disabled || pressed) return;
      pressed = true;
      btn.disabled = true;
      document.body.classList.remove('ready');
      await audio.unlock();
      audio.play('crown');
      rig.setCrownGlow(0);
      // crown dips in, then the spring releases the lid
      const crownY = rig.crown.position.y;
      const tl = gsap.timeline();
      tl.to(rig.crown.position, { y: crownY - 0.0006, duration: 0.09, ease: 'power2.in' })
        .to(rig.crown.position, { y: crownY, duration: 0.18, ease: 'power2.out' })
        .add(() => {
          if (debug) debug.lidOpenCount = (debug.lidOpenCount ?? 0) + 1;
          audio.play('lidOpen');
        }, 0.1)
        .to(lidState, { intro: 1, duration: 0.6, ease: 'back.out(1.6)' }, 0.1)
        .to(lidState, { head: 1, duration: 1.4, ease: 'power2.out' }, 0.7)
        .add(() => {
          audio.loop('tickLoop', { volume: 0.32 });
          resolve();
        }, 0.55);
    });
  });
}
