import * as THREE from 'three';
import { wrapToChords } from '../logic/engraveLayout.js';

const S = 2048; // canvas size
const R = S * 0.46; // usable circle radius on the canvas
const MAX_LINES = 16;

// ⑥ Back engraving (spec §5 ⑥). Name / intro / contacts laid out in a circle on a canvas,
// applied as a decal conformed to the Back surface. uReveal sweeps line by line, left to
// right, with a bright graver glow at the cutting edge — independent of glyph shapes, so
// Korean works the same.
export async function createEngraving(rig, profile, renderer) {
  await Promise.all([
    document.fonts.load(`400 80px "Noto Serif KR"`, profile.name + profile.intro),
    document.fonts.load(`italic 300 80px "Cormorant Garamond"`),
    document.fonts.load(`400 80px "Cormorant Garamond"`),
    document.fonts.load(`400 40px "Pretendard"`),
  ]).catch(() => {});

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const g = canvas.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, S, S);
  g.fillStyle = g.strokeStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const cx = S / 2;
  const cy = S / 2;

  const lines = []; // { x0, y0, x1, y1 } canvas px
  let overflow = false;
  const fits = (y0, y1, halfW) => [y0, y1].every((y) => halfW <= Math.sqrt(Math.max(0, R * R - (y - cy) ** 2)));
  const line = (text, font, y, size, { track = 0 } = {}) => {
    g.font = font;
    if ('letterSpacing' in g) g.letterSpacing = `${track}px`;
    const w = g.measureText(text).width;
    g.fillText(text, cx, y);
    const y0 = y - size * 0.82;
    const y1 = y + size * 0.22;
    if (!fits(y0, y1, w / 2)) overflow = true;
    lines.push({ x0: cx - w / 2 - 8, y0, x1: cx + w / 2 + 8, y1 });
    return w;
  };
  const ornament = (y, half) => {
    // short graduated rule with a centre diamond
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(cx - half, y); g.lineTo(cx - 22, y); g.moveTo(cx + 22, y); g.lineTo(cx + half, y); g.stroke();
    for (let i = -6; i <= 6; i++) {
      if (!i) continue;
      const x = cx + Math.sign(i) * 22 + (i - Math.sign(i)) * ((half - 22) / 5);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - (Math.abs(i) % 5 === 1 ? 14 : 8)); g.stroke();
    }
    g.save(); g.translate(cx, y); g.rotate(Math.PI / 4); g.fillRect(-9, -9, 18, 18); g.restore();
    lines.push({ x0: cx - half - 8, y0: y - 20, x1: cx + half + 8, y1: y + 14 });
  };

  // Hallmark ring: minute track around the edge (pre-engraved, not swept).
  const ring = new THREE.Vector2();
  g.lineWidth = 3;
  g.beginPath(); g.arc(cx, cy, R + 40, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cy, R + 70, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const r0 = R + 40;
    const r1 = R + (i % 5 ? 56 : 70);
    g.lineWidth = i % 5 ? 2 : 4;
    g.beginPath(); g.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0); g.lineTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1); g.stroke();
  }
  void ring;

  // Vertical rhythm, measured from the centre.
  const serif = '"Noto Serif KR", serif';
  const nameSize = 150;
  const introSize = 66;
  const introLh = introSize * 1.62;
  g.font = `400 ${introSize}px ${serif}`;
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  const introTop = cy - 120;
  const introLines = wrapToChords(profile.intro, (t) => g.measureText(t).width, (i) => {
    const y0 = introTop + i * introLh - introSize * 0.82;
    const y1 = introTop + i * introLh + introSize * 0.22;
    return 2 * Math.sqrt(Math.max(0, R * R - Math.max((y0 - cy) ** 2, (y1 - cy) ** 2))) * 0.9;
  });
  const introH = introLines.length * introLh;
  const top = cy - (nameSize + 110 + 70 + introH + 70 + 90 + 80) / 2 + nameSize * 0.6;

  let y = top;
  line(profile.name, `400 ${nameSize}px ${serif}`, y, nameSize, { track: nameSize * 0.12 });
  y += 110;
  line(profile.nameEn ?? '', `italic 300 80px "Cormorant Garamond", serif`, y, 80, { track: 4 });
  y += 70;
  ornament(y, 230);
  y += introSize + 60;
  for (const l of introLines) { line(l, `400 ${introSize}px ${serif}`, y, introSize); y += introLh; }
  y += 10;
  ornament(y - introSize * 0.6, 160);
  y += 70;
  const emailIndex = lines.length;
  line(profile.email, `400 92px "Cormorant Garamond", serif`, y, 92, { track: 3 });
  y += 80;
  line(profile.links.map((l) => l.label.toUpperCase()).join('   ·   '), `400 40px Pretendard, sans-serif`, y, 40, { track: 12 });
  if (lines.length > MAX_LINES) throw new Error('engraving: too many lines');

  // Normal map from the glyph mask (Sobel on a blurred copy): bevelled groove edges.
  const ns = 1024;
  const nc = document.createElement('canvas');
  nc.width = nc.height = ns;
  const ng = nc.getContext('2d', { willReadFrequently: true });
  ng.filter = 'blur(1.6px)';
  ng.drawImage(canvas, 0, 0, ns, ns);
  const src = ng.getImageData(0, 0, ns, ns);
  const out = ng.createImageData(ns, ns);
  const hgt = (x, y2) => src.data[(Math.min(ns - 1, Math.max(0, y2)) * ns + Math.min(ns - 1, Math.max(0, x))) * 4] / 255;
  for (let yy = 0; yy < ns; yy++) {
    for (let xx = 0; xx < ns; xx++) {
      // grooves are cut in: height = −mask
      const dx = (hgt(xx + 1, yy) - hgt(xx - 1, yy)) * -2.2;
      const dy = (hgt(xx, yy + 1) - hgt(xx, yy - 1)) * -2.2;
      const l = Math.hypot(dx, dy, 1);
      const o = (yy * ns + xx) * 4;
      out.data[o] = ((-dx / l) * 0.5 + 0.5) * 255;
      out.data[o + 1] = ((dy / l) * 0.5 + 0.5) * 255;
      out.data[o + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      out.data[o + 3] = 255;
    }
  }
  ng.filter = 'none';
  ng.putImageData(out, 0, 0);

  const alpha = new THREE.CanvasTexture(canvas);
  alpha.anisotropy = renderer?.capabilities.getMaxAnisotropy() ?? 4;
  const normal = new THREE.CanvasTexture(nc);
  normal.colorSpace = THREE.NoColorSpace;

  // Decal geometry: a disc projected onto the Back surface (follows its dome), uv
  // mirrored in x so the text reads correctly when the watch is turned over.
  const back = rig.back;
  back.updateWorldMatrix(true, false);
  back.geometry.computeBoundingBox();
  const bb = back.geometry.boundingBox;
  const rLocal = Math.min(bb.max.x - bb.min.x, bb.max.y - bb.min.y) / 2 * 0.93;
  const c = bb.getCenter(new THREE.Vector3());
  const disc = new THREE.CircleGeometry(rLocal, 96, 0, Math.PI * 2);
  // densify: add rings so the projection can follow curvature
  const geo = ringGrid(rLocal, 24, 96);
  disc.dispose();
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const ray = new THREE.Raycaster();
  const o = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const depth = bb.max.z - bb.min.z;
  const eps = rLocal * 0.004;
  const backWorldInv = back.matrixWorld.clone().invert();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + c.x;
    const yv = pos.getY(i) + c.y;
    o.set(x, yv, bb.min.z - depth - 1).applyMatrix4(back.matrixWorld);
    dir.set(0, 0, 1).transformDirection(back.matrixWorld);
    ray.set(o, dir);
    const hit = ray.intersectObject(back, false)[0];
    const z = hit ? hit.point.applyMatrix4(backWorldInv).z : bb.min.z;
    pos.setXYZ(i, x, yv, z - eps);
    uv.setXY(i, 0.5 - (x - c.x) / (2 * rLocal), 0.5 + (yv - c.y) / (2 * rLocal));
  }
  geo.computeVertexNormals();
  // normals must face outwards (−Z local)
  const nrm = geo.attributes.normal;
  for (let i = 0; i < nrm.count; i++) if (nrm.getZ(i) > 0) nrm.setXYZ(i, -nrm.getX(i), -nrm.getY(i), -nrm.getZ(i));

  const uLines = Array.from({ length: MAX_LINES }, (_, i) => {
    const l = lines[i] ?? { x0: 0, y0: 0, x1: 0, y1: 0 };
    return new THREE.Vector4(l.x0 / S, 1 - l.y1 / S, l.x1 / S, 1 - l.y0 / S); // uv space (v up)
  });
  const uniforms = {
    uReveal: { value: 0 },
    uLines: { value: uLines },
    uCount: { value: lines.length },
    uGlow: { value: new THREE.Color(0xeef2ff) },
  };

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x35383f,
    metalness: 1,
    roughness: 0.42,
    alphaMap: alpha,
    normalMap: normal,
    normalScale: new THREE.Vector2(1, 1),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    envMapIntensity: 1.1,
  });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uReveal; uniform vec4 uLines[${MAX_LINES}]; uniform int uCount; uniform vec3 uGlow;
        float gEdge = 0.0;
        float revealMask(vec2 uv) {
          float p = uReveal * float(uCount);
          for (int i = 0; i < ${MAX_LINES}; i++) {
            if (i >= uCount) break;
            vec4 b = uLines[i];
            if (uv.y < b.y || uv.y > b.w) continue;
            float fi = float(i);
            if (p >= fi + 1.0) return 1.0;
            if (p <= fi) return 0.0;
            float edge = mix(b.x, b.z, p - fi);
            gEdge = exp(-abs(uv.x - edge) * 260.0) * step(uv.x, edge + 0.004);
            return step(uv.x, edge);
          }
          return 1.0; // ring and anything outside the swept lines
        }`)
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
        float rv = revealMask(vAlphaMapUv);
        diffuseColor.a *= rv;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlow * gEdge * 2.5;`);
    // the glow should show even where the groove isn't cut yet
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `diffuseColor.a = max(diffuseColor.a, gEdge * 0.9);
       #include <opaque_fragment>`,
    );
  };
  const decal = new THREE.Mesh(geo, mat);
  decal.name = 'Engraving';
  decal.renderOrder = 1;
  back.add(decal);

  const corner = new THREE.Vector3();
  const em = lines[emailIndex];
  const toLocal = (u, v) => corner.set((0.5 - u) * (2 * rLocal)+ c.x, (v - 0.5) * (2 * rLocal)+ c.y, bb.min.z);

  return {
    lineCount: lines.length,
    overflow,
    decal,
    setReveal(t) { uniforms.uReveal.value = t; },
    // Screen rect (CSS px) of the e-mail line, for the projected copy button.
    emailScreenRect(camera, size) {
      let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
      for (const [u, v] of [[em.x0 / S, 1 - em.y0 / S], [em.x1 / S, 1 - em.y0 / S], [em.x0 / S, 1 - em.y1 / S], [em.x1 / S, 1 - em.y1 / S]]) {
        toLocal(u, v);
        back.localToWorld(corner).project(camera);
        const sx = (corner.x * 0.5 + 0.5) * size.w;
        const sy = (-corner.y * 0.5 + 0.5) * size.h;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
    },
    dispose() { geo.dispose(); mat.dispose(); alpha.dispose(); normal.dispose(); decal.removeFromParent(); },
  };
}

// Disc made of concentric rings (uv filled in by the caller).
function ringGrid(r, rings, segs) {
  const p = [0, 0, 0];
  const idx = [];
  for (let k = 1; k <= rings; k++) {
    const rr = (k / rings) * r;
    for (let s = 0; s < segs; s++) { const a = (s / segs) * Math.PI * 2; p.push(Math.cos(a) * rr, Math.sin(a) * rr, 0); }
  }
  const at = (k, s) => (k === 0 ? 0 : 1 + (k - 1) * segs + (s % segs));
  // wound clockwise seen from +Z: the decal faces −Z (outwards from the back)
  for (let s = 0; s < segs; s++) idx.push(0, at(1, s + 1), at(1, s));
  for (let k = 1; k < rings; k++) {
    for (let s = 0; s < segs; s++) {
      idx.push(at(k, s), at(k + 1, s + 1), at(k + 1, s), at(k, s), at(k, s + 1), at(k + 1, s + 1));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
  g.setIndex(idx);
  return g;
}
