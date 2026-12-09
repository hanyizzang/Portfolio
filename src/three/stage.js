import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { pickTier } from '../logic/quality.js';

const MAX_DT = 0.1; // seconds; stops a jump after tab switches or stalls

// Velvet backdrop: #0A0C14 (tokens --color-bg) plus faint static grain.
const backdrop = () => {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: /* glsl */ `
        float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
          vec3 bg = vec3(10.0, 12.0, 20.0) / 255.0;
          gl_FragColor = vec4(bg + (hash(gl_FragCoord.xy) - 0.5) * (3.0 / 255.0), 1.0);
        }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -1;
  return m;
};

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.add(backdrop());
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  const size = { w: 0, h: 0 };
  const frameCbs = [];
  const resizeCbs = [];
  const pmrem = new THREE.PMREMGenerator(renderer);
  let hdr = null;
  let envSize = 0;
  let envRT = null;

  function buildEnv() {
    if (!hdr) return;
    // Equirect → cube at the tier's size, so PMREM resolution follows the tier.
    const cube = new THREE.WebGLCubeRenderTarget(envSize).fromEquirectangularTexture(renderer, hdr);
    envRT?.dispose();
    envRT = pmrem.fromCubemap(cube.texture);
    cube.dispose();
    scene.environment = envRT.texture;
  }

  function setTier(tier) {
    renderer.setPixelRatio(tier.pixelRatio);
    renderer.setSize(size.w, size.h, false);
    if (tier.envMapSize !== envSize) {
      envSize = tier.envMapSize;
      buildEnv();
    }
  }

  function resize() {
    size.w = canvas.clientWidth || window.innerWidth;
    size.h = canvas.clientHeight || window.innerHeight;
    if (!size.w || !size.h) return;
    camera.aspect = size.w / size.h;
    camera.updateProjectionMatrix();
    renderer.setSize(size.w, size.h, false);
    for (const cb of resizeCbs) cb(size);
  }
  // Observe the canvas itself: also catches viewport emulation and layout changes.
  new ResizeObserver(resize).observe(canvas);
  resize();
  setTier(pickTier({
    dpr: window.devicePixelRatio || 1,
    isTouch: matchMedia('(pointer: coarse)').matches,
    avgFrameMs: 16, // optimistic start; Task 11 measures and downgrades
  }));

  new HDRLoader().load(`${import.meta.env.BASE_URL}env/studio.hdr`, (tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    hdr = tex;
    buildEnv();
  });

  // Loop runs only while not paused and the tab is visible.
  const clock = new THREE.Timer();
  let paused = false;
  let raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    clock.update(now);
    const dt = Math.min(clock.getDelta(), MAX_DT);
    const t = clock.getElapsed();
    for (const cb of frameCbs) cb(dt, t);
    renderer.render(scene, camera);
  }
  function sync() {
    const run = !paused && !document.hidden;
    if (run && !raf) {
      clock.reset();
      raf = requestAnimationFrame(frame);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }
  document.addEventListener('visibilitychange', sync);
  sync();

  return {
    renderer,
    scene,
    camera,
    size,
    setTier,
    onFrame: (cb) => frameCbs.push(cb),
    onResize: (cb) => resizeCbs.push(cb),
    pause() { paused = true; sync(); },
    resume() { paused = false; sync(); },
  };
}
