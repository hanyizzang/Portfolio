import * as THREE from 'three';

const MAX_DT = 0.1; // seconds; stops a jump after tab switches or stalls

// Fixed product-shot camera: long lens, straight on. The watch is placed in front of it
// in screen terms (logic/poses.js worldFor), so the page layout drives the 3D layout.
export const CAMERA = { fovDeg: 20, distance: 12 };

// Jewellery light box: a dark room with crisp softbox strips. Polished silver is only as good as
// what it reflects. On the gray page the dark room gives the metal edges darker than the paper
// and the strips give highlights brighter than it, so the watch separates from the backdrop.
function studioEnvironment(renderer) {
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(
    new THREE.SphereGeometry(20, 32, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.075, 0.076, 0.08), side: THREE.BackSide }),
  ));
  const panel = (w, h, x, y, z, intensity, color = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  panel(14, 3.4, 0, 9, 3, 2.0); // overhead softbox: long top highlight on the dome
  panel(16, 7, 0, 3, 14, 0.62, 0xeef0f4); // big front scrim: flat faces (dial, back) read as silver, not black
  panel(2.4, 12, -9, 1, 4, 2.3); // left strip
  panel(1.6, 12, 9.5, 0, 2, 1.6); // right strip (fill)
  panel(12, 2.4, 0, -8, 6, 0.8); // floor bounce (lights the open lid's inside)
  panel(4, 4, 3, 4, 10, 1.2, 0xfff6ea); // front key card, faint warmth
  panel(18, 2, 0, 2, -10, 1.5); // rim from behind
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(room, 0.02);
  pmrem.dispose();
  return rt;
}

// Soft drop shadow on the seamless wall behind the watch. The canvas is transparent, so the
// shadow darkens whatever the page shows underneath (paper, type), and vanishes on black.
function createShadow() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.34)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0.2)');
  grad.addColorStop(0.75, 'rgba(0,0,0,0.06)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }),
  );
  mesh.name = 'Shadow';
  mesh.renderOrder = -1;
  return mesh;
}

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  // 모바일 픽셀 비율 상한 1.5, 데스크톱 2
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.5 : 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA.fovDeg, 1, 0.1, 400);
  camera.position.set(0, 0, CAMERA.distance);
  scene.environment = studioEnvironment(renderer).texture;

  // Crisp spec glint the env can't give (it's prefiltered).
  const key = new THREE.DirectionalLight(0xffffff, 0.5);
  key.position.set(-3, 5, 6);
  scene.add(key);

  const shadow = createShadow();
  scene.add(shadow);

  const size = { w: 0, h: 0 };
  const frameCbs = [];

  function resize() {
    size.w = canvas.clientWidth || window.innerWidth;
    size.h = canvas.clientHeight || window.innerHeight;
    if (!size.w || !size.h) return;
    camera.aspect = size.w / size.h;
    camera.updateProjectionMatrix();
    renderer.setSize(size.w, size.h, false);
    dirty = true;
  }

  let dirty = true; // draw at least one frame after a resize or when asked
  let active = true; // false while the watch is off screen: callbacks still run, drawing stops
  let drewEmpty = false;
  new ResizeObserver(resize).observe(canvas);
  resize();

  const timer = new THREE.Timer();
  let paused = false;
  let raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    timer.update(now);
    const dt = Math.min(timer.getDelta(), MAX_DT);
    for (const cb of frameCbs) cb(dt, timer.getElapsed());
    // once the watch has left, draw one last (empty) frame and then rest
    if (active || dirty || !drewEmpty) {
      renderer.render(scene, camera);
      drewEmpty = !active;
      dirty = false;
    }
  }
  function sync() {
    const run = !paused && !document.hidden;
    if (run && !raf) {
      timer.reset();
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
    shadow,
    onFrame: (cb) => frameCbs.push(cb),
    set active(v) { active = v; },
    get active() { return active; },
    pause() { paused = true; sync(); },
    resume() { paused = false; dirty = true; sync(); },
    get paused() { return paused; },
  };
}
