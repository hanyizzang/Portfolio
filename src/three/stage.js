import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { pickTier } from '../logic/quality.js';

const MAX_DT = 0.1; // seconds; stops a jump after tab switches or stalls

// Velvet backdrop: #0A0C14 (tokens --color-bg) with a soft pool of light behind the watch
// and a two-scale fibre grain. uLight = light centre in viewport fractions (y up).
function backdrop() {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      uniforms: {
        uRes: { value: new THREE.Vector2(1, 1) },
        uLight: { value: new THREE.Vector2(0.5, 0.55) },
        uRadius: { value: 0.55 },
        uGlow: { value: 1 },
      },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform vec2 uRes; uniform vec2 uLight; uniform float uRadius; uniform float uGlow;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
          vec2 uv = gl_FragCoord.xy / uRes;
          vec2 d = (uv - uLight) * vec2(uRes.x / uRes.y, 1.0);
          float pool = exp(-dot(d, d) / (uRadius * uRadius)) * uGlow;
          vec3 bg = vec3(10.0, 12.0, 20.0) / 255.0;          // --color-bg
          vec3 lit = vec3(27.0, 32.0, 50.0) / 255.0;          // navy velvet sheen
          vec3 col = mix(bg, lit, pool * 0.85);
          float fibre = hash(floor(gl_FragCoord.xy * vec2(0.5, 1.5))) * 0.6 + hash(gl_FragCoord.xy) * 0.4;
          col += (fibre - 0.5) * (4.0 / 255.0) * (0.6 + pool);
          gl_FragColor = vec4(pow(max(col, 0.0), vec3(2.2)), 1.0); // sRGB design values → linear
          #include <colorspace_fragment>
        }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -1;
  m.name = 'Backdrop';
  return m;
}

// Jewellery light box: a dark room with crisp softbox strips. Polished silver is only
// as good as what it reflects — strips give long clean highlights, the dark gives contrast.
function studioEnvironment(renderer) {
  const room = new THREE.Scene();
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(20, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0x07080c, side: THREE.BackSide }),
  );
  room.add(shell);
  const panel = (w, h, x, y, z, intensity, color = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  panel(14, 3.2, 0, 9, 3, 2.4); // overhead strip: long top highlight on the dome
  panel(16, 7, 0, 3, 14, 0.55, 0xe8ecf6); // big soft front scrim: flat faces (the back) read as silver, not black
  panel(2.2, 12, -9, 1, 4, 2.4); // left strip
  panel(1.6, 12, 9.5, 0, 2, 1.6); // right strip (fill)
  panel(12, 2.4, 0, -8, 6, 1.4, 0xd6dcff); // floor bounce, cool (lights the open lid's inside)
  panel(4, 4, 3, 4, 10, 1.2, 0xfff4e6); // front key card, faint warmth
  panel(18, 2, 0, 2, -10, 1.4); // rim from behind
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(room, 0.02);
  pmrem.dispose();
  return rt;
}

export function createStage(canvas, { useHdr = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const bg = backdrop();
  scene.add(bg);
  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 300) // long lens: less distortion, product-shot look;
  camera.position.set(0, 0, 10);

  // Crisp spec glint the env can't give (it's prefiltered).
  const key = new THREE.DirectionalLight(0xffffff, 0.9);
  key.position.set(-3, 5, 6);
  scene.add(key);

  const size = { w: 0, h: 0 };
  const frameCbs = [];
  const resizeCbs = [];
  const afterCbs = [];
  let tier = null;
  let composer = null;
  let bloom = null;

  scene.environment = studioEnvironment(renderer).texture;
  if (useHdr) {
    new HDRLoader().load(`${import.meta.env.BASE_URL}env/studio.hdr`, (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromEquirectangular(tex).texture;
      pm.dispose();
      tex.dispose();
    });
  }

  function buildComposer() {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(size.w, size.h), 0.12, 0.35, 0.97);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  function applySize() {
    renderer.setSize(size.w, size.h, false);
    composer?.setPixelRatio(renderer.getPixelRatio());
    composer?.setSize(size.w, size.h);
    const buf = renderer.getDrawingBufferSize(new THREE.Vector2());
    bg.material.uniforms.uRes.value.copy(buf);
  }

  function setTier(t) {
    tier = t;
    renderer.setPixelRatio(t.pixelRatio);
    if (t.name === 'high' && !composer) buildComposer();
    applySize();
    for (const cb of resizeCbs) cb(size); // drawing-buffer size changed
  }

  function resize() {
    size.w = canvas.clientWidth || window.innerWidth;
    size.h = canvas.clientHeight || window.innerHeight;
    if (!size.w || !size.h) return;
    camera.aspect = size.w / size.h;
    camera.updateProjectionMatrix();
    applySize();
    for (const cb of resizeCbs) cb(size);
  }
  // Observe the canvas itself: also catches viewport emulation and layout changes.
  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize', resize);
  resize();
  setTier(pickTier({
    dpr: window.devicePixelRatio || 1,
    isTouch: matchMedia('(pointer: coarse)').matches,
    avgFrameMs: 16, // optimistic start; measured and downgraded in the hero (Task 11)
  }));

  // Main frame (optionally into a render target, for debug sampling).
  function render(target = null) {
    if (target) {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    } else if (composer && tier.name === 'high') {
      composer.render();
    } else {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }
    for (const cb of afterCbs) cb(target);
    renderer.setRenderTarget(null);
  }

  const clock = new THREE.Timer();
  let paused = false;
  let raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    clock.update(now);
    const dt = Math.min(clock.getDelta(), MAX_DT);
    const t = clock.getElapsed();
    for (const cb of frameCbs) cb(dt, t);
    render();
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
    backdrop: bg,
    get tier() { return tier; },
    setTier,
    render,
    onFrame: (cb) => frameCbs.push(cb),
    onResize: (cb) => resizeCbs.push(cb),
    onAfterRender: (cb) => afterCbs.push(cb),
    pause() { paused = true; sync(); },
    resume() { paused = false; sync(); },
    get paused() { return paused; },
  };
}
