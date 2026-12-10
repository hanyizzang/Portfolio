import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { buildLabels, sceneAt, recordAt, sectionAt } from '../logic/journey.js';
import { posesFor, lerpPose, cameraForPose, POSE_ORDER } from '../logic/framing.js';
import { handAngles, hourSlots, scriptedHands, mixHands, beatSecond } from '../logic/clock.js';
import { axisTargets, morphSegment, spinAngles } from '../logic/axis.js';
import { setScene, setRecord } from '../state.js';
import { roman } from '../ui/layers.js';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

const v = new THREE.Vector3();
const tip = new THREE.Vector3();

// ④⑤⑥⑦ The master timeline (spec §8): camera pose, hands, DOM layers and sound cues all
// hang off one scrubbed timeline. Scroll is the only clock; state S is what it animates.
export function createJourney({ stage, rig, audio, records, headline, engraving, lidState, reducedMotion, nav, axis }) {
  const L = buildLabels(records.length);
  const numerals = hourSlots(records.length).map(roman); // the record hours live on as the axis numeral
  const n = records.length;
  const last = L[`record-${n - 1}`];
  // hour: scripted hands meet at XII before they turn into the axis; axis: 3D hands → 2D lines morph;
  // axisOn: line opacity; spin: record index (the lines turn between records).
  const S = { pose: 0, heroW: 1, head: 1, handMix: 0, hour: Math.PI * 2, reveal: 0, lid: 1, axis: 0, axisOn: 0, spin: 0 };
  const canvas = stage.renderer.domElement;
  const about = document.getElementById('about');
  const contact = document.getElementById('contact');
  const restart = document.getElementById('restart');
  const layers = [...document.querySelectorAll('.record-layer')];
  const caseNode = rig.root.getObjectByName('Case');

  const scroller = document.getElementById('scroll');
  scroller.style.height = `${(L.end + 1) * 100}vh`;

  const tl = gsap.timeline({ defaults: { ease: 'none' }, paused: true });
  gsap.set(canvas, { '--dim': 0, '--cut': 1 });

  // Camera moves; with reduced motion they become a quick cut hidden by a crossfade.
  const movePose = (to, at, dur) => {
    if (!reducedMotion) { tl.to(S, { pose: to, duration: dur, ease: 'power3.inOut' }, at); return; }
    const mid = at + dur / 2;
    tl.to(canvas, { '--cut': 0, duration: 0.15 }, mid - 0.15)
      .to(S, { pose: to, duration: 0.01 }, mid)
      .to(canvas, { '--cut': 1, duration: 0.15 }, mid + 0.02);
  };
  const fadeIn = (el, at, dur = 0.35) => tl.fromTo(el, { autoAlpha: 0, y: reducedMotion ? 0 : 36 }, { autoAlpha: 1, y: 0, duration: dur, ease: 'power2.out', immediateRender: false }, at);
  const fadeOut = (el, at, dur = 0.3) => tl.to(el, { autoAlpha: 0, y: reducedMotion ? 0 : -28, duration: dur, ease: 'power2.in' }, at);

  // HOME → ABOUT: pendulum settles first, then the camera moves (never zoom while swinging).
  tl.to(S, { heroW: 0, duration: 0.35, ease: 'power2.out' }, 0)
    .to(S, { head: 0, duration: 0.4, ease: 'power1.in' }, 0);
  movePose(1, 0.3, 0.9);
  fadeIn(about, L.about - 0.45, 0.45);
  tl.from(about.querySelectorAll('.about-inner > *'), { y: reducedMotion ? 0 : 24, opacity: 0, duration: 0.3, stagger: 0.03, ease: 'power2.out', immediateRender: false }, L.about - 0.4);

  // ABOUT → WORKS: zoom into the dial, hands meet at XII, then the camera pushes through the dial
  // while the hands hand over to the 2D axis and the room goes dark (spec 2026-12-10 work layout).
  const r0 = L['record-0'];
  fadeOut(about, L.about + 0.25);
  movePose(2, L.about + 0.35, 0.6);
  if (reducedMotion) tl.set(S, { pose: 3 }, r0 - 0.2);
  else movePose(3, L.about + 0.95, 0.7);
  tl.to(S, { handMix: 1, duration: 0.9, ease: 'power2.inOut' }, L.about + 0.4);
  // the room is dark and the axis formed (2.65) before the first record unfolds (2.58 → 3.0)
  tl.to(canvas, { '--dim': 1, duration: 0.35, ease: 'power1.in' }, r0 - 0.75)
    .to(S, { axisOn: 1, duration: 0.1 }, r0 - 0.7)
    .to(S, { axis: 1, duration: reducedMotion ? 0.01 : 0.3, ease: 'power2.inOut' }, r0 - 0.65);

  // Records unfold from the axis and fold back into it. The cover wipes away from the axis
  // (leftwards; upwards on portrait where the axis lies across), text lines rise out of masks.
  // ponytail: orientation is read once; a rotate mid-visit keeps the old wipe direction until reload.
  const portraitMq = matchMedia('(max-width: 720px), (max-aspect-ratio: 85/100)'); // same query as layers.css
  const portrait = portraitMq.matches;
  const shut = portrait ? 'inset(100% 0% 0% 0%)' : 'inset(0% 0% 0% 100%)';
  const unfold = (layer, at) => {
    if (reducedMotion) return fadeIn(layer, at);
    const lines = layer.querySelectorAll('.line-in');
    tl.fromTo(layer, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01, immediateRender: false }, at)
      .fromTo(layer.querySelector('.record-cover'), { clipPath: shut }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.35, ease: 'power3.out', immediateRender: false }, at)
      .fromTo(lines, { yPercent: 110 }, { yPercent: 0, duration: 0.3, stagger: { amount: 0.1 }, ease: 'power3.out', immediateRender: false }, at + 0.02)
      .fromTo(layer.querySelectorAll('.record-rule, .record-next'), { opacity: 0 }, { opacity: 1, duration: 0.3, immediateRender: false }, at + 0.15);
  };
  const fold = (layer, at) => {
    if (reducedMotion) return fadeOut(layer, at);
    tl.to(layer.querySelectorAll('.line-in'), { yPercent: -110, duration: 0.25, stagger: 0.015, ease: 'power2.in' }, at)
      .to(layer.querySelector('.record-cover'), { clipPath: shut, duration: 0.3, ease: 'power2.in' }, at)
      .to(layer.querySelectorAll('.record-rule, .record-next'), { opacity: 0, duration: 0.2 }, at)
      .to(layer, { autoAlpha: 0, duration: 0.01 }, at + 0.3);
  };
  layers.forEach((layer, i) => {
    const at = L[`record-${i}`];
    // every unfold ends exactly on its label (0.42 long): a snapped stop never shows half a reveal.
    // The first starts as late as that allows so the axis has nearly formed.
    unfold(layer, at - 0.42);
    fold(layer, at + 0.2);
    if (i === n - 1) return;
    if (reducedMotion) tl.set(S, { spin: i + 1 }, at + 0.6);
    else tl.to(S, { spin: i + 1, duration: 0.35, ease: 'power2.inOut' }, at + 0.5); // turns once the record has folded
  });

  // CONTACT: the watch turns over, the camera fills the frame with the back, the graver writes.
  tl.to(S, { axisOn: 0, duration: 0.25 }, last + 0.3)
    .to(canvas, { '--dim': 0, duration: 0.3 }, last + 0.4);
  movePose(4, last + 0.4, 1.1);
  fadeIn(contact, L.back - 0.9, 0.3);
  tl.to(S, { reveal: 1, duration: 0.85 }, L.back - 0.9);

  // END: back to the front, hands return to now, lid snaps shut.
  fadeOut(contact, L.back + 0.25, 0.25);
  movePose(5, L.back + 0.2, 0.9);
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
    if (r !== null) axis?.setNumeral(numerals[r]);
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
    updateAxis(w, h);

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
  // ---- WORKS axis: project the 3D hands to screen px and morph them into the axis ----
  const handLen = (o) => {
    let m = 0;
    o.traverse((c) => {
      if (!c.geometry) return;
      c.geometry.computeBoundingBox();
      if (c !== o) return void (m = Math.max(m, c.position.y + c.geometry.boundingBox.max.y * c.scale.y));
      m = Math.max(m, c.geometry.boundingBox.max.y);
    });
    return m;
  };
  const lens = { hour: handLen(rig.hands.hour), minute: handLen(rig.hands.minute) };
  const seg = { hour: {}, minute: {} };
  const goal = { hour: {}, minute: {} };
  const out = { hour: {}, minute: {} };
  let targets = null;
  let tw = 0;
  let th = 0;
  function project(hand, len, w, h, o) {
    hand.getWorldPosition(v).project(stage.camera);
    tip.set(0, len, 0);
    hand.localToWorld(tip).project(stage.camera);
    o.cx = (v.x + 1) * 0.5 * w; o.cy = (1 - v.y) * 0.5 * h;
    const dx = (tip.x - v.x) * 0.5 * w;
    const dy = (v.y - tip.y) * 0.5 * h;
    o.angle = Math.atan2(dx, -dy); o.len = Math.hypot(dx, dy); o.tail = 0;
  }
  function updateAxis(w, h) {
    // ponytail: the 3D hands are switched off instead of fading their materials; the canvas fade
    // and the exactly overlaid SVG lines hide the cut. Fade materials if a seam ever shows.
    const on = S.axis > 0.001 && S.axisOn > 0.001;
    for (const k of ['hour', 'minute', 'second']) rig.hands[k].visible = !on;
    if (!axis) return;
    if (S.axisOn <= 0) { axis.update(out.hour, out.minute, { opacity: 0 }); return; }
    if (w !== tw || h !== th) { targets = axisTargets(w, h, portraitMq.matches); tw = w; th = h; }
    const spin = spinAngles(S.spin);
    for (const k of ['hour', 'minute']) {
      project(rig.hands[k], lens[k], w, h, seg[k]);
      Object.assign(goal[k], targets[k]);
      goal[k].angle += spin[k];
      morphSegment(seg[k], goal[k], S.axis, out[k], k === 'minute');
    }
    // start as thick and dark as the steel hands at this zoom, end as a 1px silver hairline
    const w0 = Math.max(3, seg.minute.len * 0.02);
    const f = S.spin % 1;
    axis.update(out.hour, out.minute, {
      opacity: S.axisOn,
      width: w0 + (1 - w0) * S.axis,
      tone: S.axis,
      formed: S.axis >= 0.999,
      anchor: targets.minute,
      numeralOpacity: S.axis * Math.max(0, 1 - Math.sin(Math.PI * f) * 4),
    });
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
