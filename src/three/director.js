import * as THREE from 'three';
import { CAMERA } from './stage.js';
import { posesFor, buildKeys, poseAt, worldFor, isOnScreen } from '../logic/poses.js';
import { secondsOfDay, handAngles, beatSecond, mixHands } from '../logic/clock.js';

// The chain is long (pivot far above the frame), so the physics angle is scaled down
// for display: a gentle sway of the case rather than a full swing.
const SWAY = 0.022; // 좌우 흔들림 폭 (rad)
const FOLLOW = 7; // 1/s: how quickly the watch settles onto its scroll pose
const TILT = { yaw: 0.16, pitch: 0.09 }; // pointer parallax, radians at the viewport edge
const START_HANDS = handAngles(10 * 3600 + 10 * 60 + 30); // 10:10:30, the classic catalogue time

// Drives the watch from the page: scroll position → pose, pointer → tilt, time zone → hands.
export function createDirector({ stage, rig, utcOffset, reducedMotion, getScroll }) {
  const { root } = rig;
  stage.scene.add(root);

  const target = {};
  const pose = {};
  const world = {};
  const hands = {};
  const casePos = new THREE.Vector3();
  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const caseNode = root.getObjectByName('Case');
  // What the 2D dial (ui/dial.js) needs each frame, in CSS px: (cx, cy) = where the pose puts the
  // watch at rest, (hx, hy) = where the case really is (it sways), r = case radius,
  // sec = the second hand's angle as it appears on screen (degrees clockwise from 12).
  const screen = { visible: false, cx: 0, cy: 0, hx: 0, hy: 0, r: 0, sec: 0, hand: 0 };
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  // intro: 0 until the crown is pressed, then → 1 (lid, push-in, hands). Set from outside with gsap.
  const intro = { lid: 0, push: 0, hands: 0 };
  let waiting = false; // true while the page waits for the crown: it glows
  let keys = null;
  let lid = 0;
  let first = true;

  function measure() {
    const aspect = stage.size.w / stage.size.h;
    const P = posesFor(aspect);
    const doc = document.documentElement;
    const rect = (id) => {
      const el = document.getElementById(id);
      const top = el.getBoundingClientRect().top + window.scrollY;
      return { top, bottom: top + el.offsetHeight };
    };
    keys = buildKeys(P, {
      vh: window.innerHeight,
      max: Math.max(1, doc.scrollHeight - window.innerHeight),
      works: rect('works'),
      about: rect('about'),
      contact: rect('contact'),
    });
    first = true; // snap to the new layout instead of gliding across it
  }

  if (matchMedia('(pointer: fine)').matches && !reducedMotion) {
    window.addEventListener('pointermove', (e) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
  }

  stage.onFrame((dt, t) => {
    if (!keys) return;
    const y = getScroll();
    poseAt(keys, y, target);

    // Before the crown is pressed the watch hangs a little further away, lid shut.
    target.r *= 1 - 0.07 * (1 - intro.push);

    const k = first ? 1 : 1 - Math.exp(-FOLLOW * dt);
    for (const key in target) pose[key] = first ? target[key] : pose[key] + (target[key] - pose[key]) * k;
    first = false;

    stage.active = isOnScreen(pose);
    screen.visible = stage.active;
    if (!stage.active) return;

    worldFor(pose, { ...CAMERA, aspect: stage.size.w / stage.size.h }, world);
    root.position.set(world.x, world.y, 0);
    root.scale.setScalar(world.scale);

    pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 4);
    pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 4);
    root.rotation.set(pose.pitch + pointer.sy * TILT.pitch, pose.yaw + pointer.sx * TILT.yaw, 0);

    // 좌우로 천천히 흔들림 (한 번 오가는 데 6초쯤)
    rig.pivot.rotation.z = reducedMotion ? 0 : Math.sin(t * 1.05) * SWAY * pose.sway;

    if (waiting) rig.setCrownGlow(0.16 + 0.12 * Math.sin(t * 2.2));
    const lidGoal = Math.min(pose.lid, intro.lid);
    lid += (lidGoal - lid) * Math.min(1, dt * 5);
    if (Math.abs(lid - rig.lidOpen) > 1e-4) rig.setLidOpen(lid);

    const now = handAngles(secondsOfDay(Date.now(), utcOffset));
    if (!reducedMotion) now.second = beatSecond(now.second);
    rig.setHandAngles(intro.hands < 1 ? mixHands(START_HANDS, now, intro.hands, hands) : now);

    // shadow: down and to the right of the case, on the wall behind it
    caseNode.getWorldPosition(casePos);
    stage.shadow.position.set(casePos.x + world.scale * 0.22, casePos.y - world.scale * 0.3, -world.scale * 1.2);
    stage.shadow.scale.setScalar(world.scale * 3.4);

    // screen-space read-out for the 2D dial
    const { w, h } = stage.size;
    screen.cx = pose.cx * w;
    screen.cy = pose.cy * h;
    screen.r = pose.r * h;
    screen.hand = pose.hand * intro.push;
    const sh = rig.hands.second;
    sh.updateWorldMatrix(true, false);
    v0.set(0, 0, 0).applyMatrix4(sh.matrixWorld).project(stage.camera);
    v1.set(0, 0.02, 0).applyMatrix4(sh.matrixWorld).project(stage.camera);
    screen.hx = (v0.x * 0.5 + 0.5) * w;
    screen.hy = (-v0.y * 0.5 + 0.5) * h;
    screen.sec = Math.atan2((v1.x - v0.x) * w, (v1.y - v0.y) * h) * (180 / Math.PI);
  });

  return {
    intro,
    rig,
    measure,
    // the page is waiting for the crown to be pressed
    setWaiting(v) { waiting = v; if (!v) rig.setCrownGlow(0); },
    get pose() { return pose; },
    screen,
    get lid() { return lid; },
  };
}
