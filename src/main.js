import './styles/tokens.css';
import './styles/base.css';
import { setScene } from './state.js';

setScene('loading');

if (new URLSearchParams(location.search).has('debug')) {
  // Temporary showcase until the journey (Task 6+) owns the stage.
  const [{ createStage }, { loadWatch, createWatchRig }, { handAngles }, { fitDistance }] = await Promise.all([
    import('./three/stage.js'),
    import('./three/watch.js'),
    import('./logic/clock.js'),
    import('./logic/framing.js'),
  ]);
  const stage = createStage(document.getElementById('stage'));
  const rig = createWatchRig(await loadWatch(`${import.meta.env.BASE_URL}models/watch.glb`, stage.renderer));
  stage.scene.add(rig.root);
  // Frame the case body (bow to case bottom ≈ 2.0 × 2.7, centred 0.35 up), not the pivot.
  const frame = ({ w, h }) => {
    stage.camera.position.set(0, 0.35, fitDistance({ fovDeg: stage.camera.fov, aspect: w / h, width: 2.3, height: 2.8 }));
  };
  stage.onResize(frame);
  frame(stage.size);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  rig.root.rotation.y = -0.35; // three-quarter view catches the HDRI highlights
  stage.onFrame((dt, t) => {
    rig.setHandAngles(handAngles(new Date()));
    if (!still) rig.root.rotation.y = -0.35 + Math.sin(t * 0.4) * 0.25;
  });
  window.__debug = { stage, rig, handAngles: () => ({ hour: -rig.hands.hour.rotation.z, minute: -rig.hands.minute.rotation.z, second: -rig.hands.second.rotation.z }) };
}
