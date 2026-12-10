import * as THREE from 'three';

// Hero headline drawn over the watch. The watch silhouette is rendered into a half-size
// mask target each frame; the overlay picks --color-silver off the watch and
// --color-overlap-text on it (spec §5 ③). Text is rasterised with the page fonts on a 2D
// canvas at drawing-buffer resolution, so Korean and any font work the same.
const SILVER = [201, 204, 211]; // --color-silver
const DARK = [10, 12, 20]; // --color-overlap-text

export function createHeadline(stage, rig, text) {
  const { renderer, scene, camera } = stage;
  const mask = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const buf = new THREE.Vector2();

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uText: { value: tex },
      uMask: { value: mask.texture },
      uRes: { value: new THREE.Vector2(1, 1) },
      uOpacity: { value: 1 },
      uRise: { value: 0 },
      uSilver: { value: new THREE.Vector3(...SILVER.map((v) => v / 255)) },
      uDark: { value: new THREE.Vector3(...DARK.map((v) => v / 255)) },
    },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uText; uniform sampler2D uMask; uniform vec2 uRes;
      uniform float uOpacity; uniform float uRise; uniform vec3 uSilver; uniform vec3 uDark;
      void main() {
        vec2 uv = gl_FragCoord.xy / uRes;
        float a = texture2D(uText, uv - vec2(0.0, uRise)).a;
        float m = smoothstep(0.35, 0.65, texture2D(uMask, uv).r);
        gl_FragColor = vec4(mix(uSilver, uDark, m), a * uOpacity);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const overlay = new THREE.Scene();
  overlay.add(quad);
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  let current = text;
  let visible = true;
  const hidden = document.createElement('p'); // h1 belongs to the work page when it's open
  hidden.className = 'visually-hidden';
  hidden.setAttribute('role', 'heading');
  hidden.setAttribute('aria-level', '1');
  hidden.textContent = text;
  document.body.prepend(hidden);

  function draw() {
    renderer.getDrawingBufferSize(buf);
    const W = buf.x;
    const H = buf.y;
    canvas.width = W;
    canvas.height = H;
    ctx.clearRect(0, 0, W, H);
    const portrait = W / H < 0.85;
    // Portrait: break after the comma into two big lines.
    const lines = portrait && current.includes(', ') ? current.split(/(?<=,) /) : [current];
    const family = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() || 'serif';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    let size = H * 0.2;
    ctx.font = `italic 400 ${size}px ${family}`;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    size *= Math.min((W * (portrait ? 0.86 : 0.8)) / widest, (H * (portrait ? 0.11 : 0.19)) / size);
    ctx.font = `italic 400 ${size}px ${family}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${-size * 0.02}px`;
    const lh = size * 0.92;
    const baseY = H * (portrait ? 0.78 : 0.79) - (lines.length - 1) * lh;
    lines.forEach((l, i) => ctx.fillText(l, W / 2, baseY + i * lh));
    tex.needsUpdate = true;
    material.uniforms.uRes.value.set(W, H);
  }

  function resize({ w, h }) {
    mask.setSize(Math.round(w * 0.5), Math.round(h * 0.5));
    draw();
  }
  stage.onResize(resize);
  resize(stage.size);
  document.fonts?.ready.then(draw);

  // Glass is see-through: behind the lid window the room is dark, so it must not count as watch.
  const glass = [];
  scene.traverse((o) => { if (o.isMesh && o.material?.name === 'Glass') glass.push(o); });

  function renderMask() {
    for (const g of glass) g.visible = false;
    const bgVisible = stage.backdrop.visible;
    stage.backdrop.visible = false;
    const prevBg = scene.background;
    scene.background = null;
    scene.overrideMaterial = white;
    renderer.setRenderTarget(mask);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    scene.background = prevBg;
    stage.backdrop.visible = bgVisible;
    for (const g of glass) g.visible = true;
  }

  stage.onAfterRender((target) => {
    if (!visible || material.uniforms.uOpacity.value <= 0.001) return;
    renderMask();
    renderer.setRenderTarget(target);
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.render(overlay, ortho);
    renderer.autoClear = auto;
  });

  // Debug: read two glyph-interior pixels, one over the watch and one off it.
  function sample() {
    renderer.getDrawingBufferSize(buf);
    const W = buf.x;
    const H = buf.y;
    const glyph = ctx.getImageData(0, 0, W, H).data;
    const mw = mask.width;
    const mh = mask.height;
    const m = new Uint8Array(mw * mh * 4);
    renderMask();
    renderer.readRenderTargetPixels(mask, 0, 0, mw, mh, m);
    const solid = (x, y) => [0, 2, -2].every((dx) => [0, 2, -2].every((dy) => glyph[((y + dy) * W + (x + dx)) * 4 + 3] === 255));
    const maskAt = (x, y) => m[((Math.floor(((H - 1 - y) / H) * mh)) * mw + Math.floor((x / W) * mw)) * 4];
    let over = null;
    let off = null;
    for (let y = 8; y < H - 8 && !(over && off); y += 1) {
      for (let x = 8; x < W - 8 && !(over && off); x += 1) {
        if (!solid(x, y)) continue;
        const mv = [maskAt(x, y), maskAt(x + 6, y), maskAt(x - 6, y), maskAt(x, y + 6), maskAt(x, y - 6)];
        if (!over && mv.every((v) => v === 255)) over = [x, y];
        if (!off && mv.every((v) => v === 0)) off = [x, y];
      }
    }
    const rt = new THREE.WebGLRenderTarget(W, H);
    stage.render(rt);
    const px = new Uint8Array(4);
    const read = (p) => {
      if (!p) return null;
      renderer.readRenderTargetPixels(rt, p[0], H - 1 - p[1], 1, 1, px);
      return [px[0], px[1], px[2]];
    };
    const out = { over: read(over), off: read(off) };
    rt.dispose();
    return out;
  }

  return {
    get maskSize() { return [mask.width, mask.height]; },
    setText(t) { current = t; hidden.textContent = t; draw(); },
    setVisible(v) { visible = v; },
    setOpacity(v) { material.uniforms.uOpacity.value = v; },
    setRise(v) { material.uniforms.uRise.value = v; },
    sample,
    dispose() { mask.dispose(); tex.dispose(); material.dispose(); hidden.remove(); },
  };
}
