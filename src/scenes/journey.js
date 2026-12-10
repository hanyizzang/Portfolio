import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { buildLabels, sceneAt, recordAt, sectionAt } from '../logic/journey.js';
import { posesFor, lerpPose, cameraForPose, POSE_ORDER } from '../logic/framing.js';
import { handAngles, hourSlots, scriptedHands, mixHands, beatSecond } from '../logic/clock.js';
import { setScene, setRecord } from '../state.js';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

const v = new THREE.Vector3();

// ④⑤⑥⑦ The master timeline (spec §8): camera pose, hands, DOM layers and sound cues all
// hang off one scrubbed timeline. Scroll is the only clock; state S is what it animates.
export function createJourney({ stage, rig, audio, records, headline, engraving, lidState, reducedMotion, nav }) {
  const L = buildLabels(records.length);
  const slots = hourSlots(records.length).map((h) => (h / 12) * Math.PI * 2); // unwrapped: XII = 2π
  const n = records.length;
  const last = L[`record-${n - 1}`];
  const S = { pose: 0, heroW: 1, head: 1, handMix: 0, hour: slots[0], reveal: 0, lid: 1 };
  const canvas = stage.renderer.domElement;
  const about = document.getElementById('about');
  const contact = document.getElementById('contact');
  const restart = document.getElementById('restart');
  const layers = [...document.querySelectorAll('.record-layer')];
  const caseNode = rig.root.getObjectByName('Case');

  const scroller = document.getElementById('scroll');
  scroller.style.height = `${(L.end + 1) * 100}vh`;

  const tl = gsap.timeline({ defaults: { ease: 'none' }, paused: true });

  // Camera moves; with reduced motion they become a quick cut hidden by a crossfade.
  const movePose = (to, at, dur) => {
    if (!reducedMotion) { tl.to(S, { pose: to, duration: dur, ease: 'power3.inOut' }, at); return; }
    const mid = at + dur / 2;
    tl.to(canvas, { opacity: 0, duration: 0.15 }, mid - 0.15)
      .to(S, { pose: to, duration: 0.01 }, mid)
      .to(canvas, { opacity: 1, duration: 0.15 }, mid + 0.02);
  };
  const fadeIn = (el, at, dur = 0.35) => tl.fromTo(el, { autoAlpha: 0, y: reducedMotion ? 0 : 36 }, { autoAlpha: 1, y: 0, duration: dur, ease: 'power2.out', immediateRender: false }, at);
  const fadeOut = (el, at, dur = 0.3) => tl.to(el, { autoAlpha: 0, y: reducedMotion ? 0 : -28, duration: dur, ease: 'power2.in' }, at);

  // HOME → ABOUT: pendulum settles first, then the camera moves (never zoom while swinging).
  tl.to(S, { heroW: 0, duration: 0.35, ease: 'power2.out' }, 0)
    .to(S, { head: 0, duration: 0.4, ease: 'power1.in' }, 0);
  movePose(1, 0.3, 0.9);
  fadeIn(about, L.about - 0.45, 0.45);
  tl.from(about.querySelectorAll('.about-inner > *'), { y: reducedMotion ? 0 : 24, opacity: 0, duration: 0.3, stagger: 0.03, ease: 'power2.out', immediateRender: false }, L.about - 0.4);

  // ABOUT → WORKS: zoom into the dial; hands sweep back from now to the first record's hour.
  fadeOut(about, L.about + 0.25);
  movePose(2, L.about + 0.35, 0.85);
  tl.to(S, { handMix: 1, duration: 0.9, ease: 'power2.inOut' }, L.about + 0.4);

  layers.forEach((layer, i) => {
    const at = L[`record-${i}`];
    fadeIn(layer, at - 0.35);
    if (i < n - 1) {
      fadeOut(layer, at + 0.25);
      tl.to(S, { hour: slots[i + 1], duration: L[`record-${i + 1}`] - at - 0.35, ease: 'power2.inOut' }, at + 0.3);
    } else {
      fadeOut(layer, at + 0.25);
    }
  });

  // CONTACT: the watch turns over, the camera fills the frame with the back, the graver writes.
  movePose(3, last + 0.4, 1.1);
  fadeIn(contact, L.back - 0.9, 0.3);
  tl.to(S, { reveal: 1, duration: 0.85 }, L.back - 0.9);

  // END: back to the front, hands return to now, lid snaps shut.
  fadeOut(contact, L.back + 0.25, 0.25);
  movePose(4, L.back + 0.2, 0.9);
  tl.to(S, { handMix: 0, duration: 0.8, ease: 'power2.inOut' }, L.back + 0.3)
    .to(S, { lid: 0, duration: 0.2, ease: 'power3.in' }, L.back + 0.95);
  fadeIn(restart, L.back + 1.0, 0.3);
  tl.set({}, {}, L.end); // pin the duration to the last label

  for (const [name, t] of Object.entries(L)) tl.addLabel(name, t);

  let navigating = false;
  const labelPs = () => Object.values(L).map((t) => t / L.end).sort((a, b) => a - b);
  const nearestP = (p) => labelPs().reduce((a, b) => (Math.abs(b - p) < Math.abs(a - p) ? b : a));
  let settled = 0; // progress of the label the journey last came to rest on
  const st = ScrollTrigger.create({
    trigger: scroller,
    start: 'top top',
    end: 'bottom bottom',
    animation: tl,
    scrub: reducedMotion ? true : 1,
    snap: {
      // One gesture = one step: compare the real progress with the label we last settled on
      // (ScrollTrigger's `value` is velocity-projected and overshoots after jumps). A flick that
      // already passed labels stops at the first label at or beyond it — records are never skipped
      // past the point the user actually scrolled to.
      snapTo: (value, self) => {
        if (navigating) return value; // programmatic scroll owns the position
        const cur = self?.progress ?? value;
        if (Math.abs(cur - settled) < 0.003) return settled;
        const ps = labelPs();
        return cur > settled ? (ps.find((p) => p >= cur - 0.003) ?? 1) : ([...ps].reverse().find((p) => p <= cur + 0.003) ?? 0);
      },
      onComplete: (self) => { settled = nearestP(self.progress); },
      duration: { min: 0.3, max: 0.9 }, delay: 0.12, ease: 'power2.inOut',
    },
  });


  // ---- state → scene ----
  let active = false;
  let scene = null;
  let rec = null;
  let section = null;
  let lastReveal = 0;
  let revealMoved = 0;
  let lidPrev = 1;

  function syncState() {
    if (!active) return;
    const t = tl.time();
    const s = sceneAt(t, L);
    // compare with the DOM, not a cache: the work page sets the scene behind our back
    if (s !== document.body.dataset.scene) { scene = s; setScene(s); }
    const r = recordAt(t, L);
    if (String(r ?? '') !== (document.body.dataset.record ?? '') || r !== rec) {
      if (r !== null && rec !== null) audio.play('handTick', { throttleMs: 80 });
      if (r !== null && rec === null) audio.play('handTick', { throttleMs: 80 });
      rec = r;
      setRecord(r);
      nav?.setRecord(r);
    }
    const sec = sectionAt(t, L);
    if (sec !== section) { section = sec; nav?.setSection(sec); }
    if (Math.abs(S.reveal - lastReveal) > 1e-4) revealMoved = performance.now();
    lastReveal = S.reveal;
    if (S.lid < 0.15 && lidPrev >= 0.15) audio.play('lidClose', { throttleMs: 400 });
    if (S.lid > 0.85 && lidPrev <= 0.85) audio.play('lidOpen', { throttleMs: 400 });
    lidPrev = S.lid;
  }
  tl.eventCallback('onUpdate', syncState);

  // ---- per frame: resolve the pose for the current viewport ----
  const hands = { hour: 0, minute: 0, second: 0 };
  function apply() {
    const { w, h } = stage.size;
    const poses = posesFor(w / h);
    const i = Math.min(Math.floor(S.pose), POSE_ORDER.length - 2);
    const pose = lerpPose(poses[POSE_ORDER[i]], poses[POSE_ORDER[i + 1]], S.pose - i);
    const cam = cameraForPose(pose, stage.camera.fov);
    stage.camera.position.set(0, 0, cam.d);
    stage.camera.setViewOffset(w, h, cam.offX * w, cam.offY * h, w, h);
    rig.root.rotation.y = pose.yaw;
    rig.setLidOpen(lidState.intro * S.lid);

    const real = handAngles(new Date());
    real.second = beatSecond(real.second);
    mixHands(real, scriptedHands(S.hour, real.second), S.handMix, hands);
    rig.setHandAngles(hands);

    headline?.setOpacity(S.head * lidState.head);
    headline?.setRise(reducedMotion ? 0 : (1 - S.head) * 0.04);
    engraving?.setReveal(S.reveal);

    // light pool follows the case on screen
    caseNode.getWorldPosition(v).project(stage.camera);
    stage.backdrop.material.uniforms.uLight.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5 + 0.05);
    stage.backdrop.material.uniforms.uRadius.value = 0.3 + pose.r * 0.9;

    // graver sound only while the engraving is actually being written
    const writing = active && S.reveal > 0.01 && S.reveal < 0.99 && performance.now() - revealMoved < 160;
    if (writing) audio.loop('engrave', { volume: 0.5, fadeMs: 120 });
    else audio.stop('engrave', 220);
  }
  stage.onFrame(apply);
  apply();

  // ---- navigation ----
  const scrollFor = (t) => st.start + (t / L.end) * (st.end - st.start);
  function goToLabel(label, { instant = false } = {}) {
    const y = scrollFor(L[label]);
    if (instant) {
      gsap.killTweensOf(window);
      navigating = false;
      window.scrollTo(0, y);
      st.update?.();
      ScrollTrigger.update();
      const tw = st.getTween?.();
      tw?.progress?.(1);
      tl.time(L[label]);
      settled = L[label] / L.end;
      syncState();
      apply();
      return Promise.resolve();
    }
    const dist = Math.abs(window.scrollY - y) / window.innerHeight;
    navigating = true;
    gsap.killTweensOf(window);
    return new Promise((resolve) => gsap.to(window, {
      scrollTo: { y, autoKill: false },
      duration: reducedMotion ? 0.01 : Math.min(2.4, Math.max(0.9, dist * 0.32)),
      ease: 'power2.inOut',
      onComplete: () => { navigating = false; settled = L[label] / L.end; resolve(); },
      onInterrupt: () => { navigating = false; settled = nearestP(st.progress); resolve(); },
    }));
  }

  return {
    timeline: tl,
    labels: L,
    state: S,
    start() { active = true; syncState(); },
    goToLabel,
    goToRecord: (i, opts) => goToLabel(`record-${i}`, opts),
    progressLabel() {
      const t = tl.time();
      return Object.entries(L).reduce((a, b) => (Math.abs(b[1] - t) < Math.abs(a[1] - t) ? b : a))[0];
    },
    refresh() { ScrollTrigger.refresh(); },
    destroy() { st.kill(); tl.kill(); },
  };
}
