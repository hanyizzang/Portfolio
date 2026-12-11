import * as THREE from 'three';
import { wrapToChords } from '../logic/engraveLayout.js';

const S = 2048; // canvas size
const R = S * 0.46; // usable circle radius on the canvas
// 뒷면 각인은 Back 표면을 따라 붙인 데칼에 입힘.
// uReveal에 따라 이름이 왼쪽에서 오른쪽으로 드러남.
const SERIF = '"Bodoni Moda Variable", serif';
const SANS = '"Instrument Sans Variable", "Pretendard Variable", sans-serif';
const MESSAGE_SIZE = 52;
const MAIL_SIZE = 60;
const MESSAGE_FONT = `300 ${MESSAGE_SIZE}px "Pretendard Variable", sans-serif`;
const MAIL_FONT = `300 ${MAIL_SIZE}px "Pretendard Variable", sans-serif`;

export async function createEngraving(rig, profile, renderer) {
  const { engraving: sentence, roleEn } = profile.contact;
  await Promise.all([
    document.fonts.load(`italic 400 80px ${SERIF}`, profile.nameEn),
    document.fonts.load(MESSAGE_FONT, sentence),
    document.fonts.load(MAIL_FONT, profile.email),
    document.fonts.load(`500 40px "Instrument Sans Variable"`, roleEn),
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

  let overflow = false;
  const fits = (y0, y1, halfW) => [y0, y1].every((y) => halfW <= Math.sqrt(Math.max(0, R * R - (y - cy) ** 2)));
  const line = (text, font, y, { track = 0 } = {}) => {
    g.font = font;
    if ('letterSpacing' in g) g.letterSpacing = `${track}px`;
    const bounds = g.measureText(text);
    g.fillText(text, cx, y);
    const y0 = y - bounds.actualBoundingBoxAscent - 8;
    const y1 = y + bounds.actualBoundingBoxDescent + 8;
    if (!fits(y0, y1, Math.max(bounds.actualBoundingBoxLeft, bounds.actualBoundingBoxRight))) overflow = true;
    return { x0: cx - bounds.actualBoundingBoxLeft - 8, y0, x1: cx + bounds.actualBoundingBoxRight + 8, y1 };
  };
  // 눈금자: 가는 선 위에 분 눈금, 다섯 칸마다 긴 눈금
  const rule = (y, half) => {
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(cx - half, y); g.lineTo(cx + half, y); g.stroke();
    for (let i = -10; i <= 10; i++) {
      const x = cx + (i / 10) * half;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - (i % 5 ? 9 : 18)); g.stroke();
    }
  };

  // 가장자리의 분 눈금 띠 (미리 새겨져 있고, 쓸고 지나가지 않음)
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

  // 세로 리듬: 전체 높이를 먼저 재서 원의 가운데에 맞춤
  const nameSize = 228;
  const roleSize = 52;
  const textLh = MESSAGE_SIZE * 1.6;
  g.font = MESSAGE_FONT;
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  const textLines = wrapToChords(sentence, (t) => g.measureText(t).width, () => R * 1.25);
  const gaps = { role: 144, rule: 122, text: 156, mail: 190 };
  const total = gaps.role + gaps.rule + gaps.text + (textLines.length - 1) * textLh + gaps.rule + gaps.mail;
  let y = cy + 64 - total / 2 + nameSize * 0.3;
  const name = line(profile.nameEn, `italic 400 ${nameSize}px ${SERIF}`, y, { track: -2 });
  y += gaps.role;
  line(roleEn, `500 ${roleSize}px ${SANS}`, y, { track: 6 });
  y += gaps.rule;
  rule(y, 215);
  y += gaps.text;
  for (const l of textLines) { line(l, MESSAGE_FONT, y); y += textLh; }
  y += gaps.rule - textLh;
  rule(y, 215);
  y += gaps.mail;
  const em = line(profile.email, MAIL_FONT, y, { track: 2 });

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

  const uniforms = {
    uReveal: { value: 0 },
    uNameBounds: { value: new THREE.Vector4(name.x0 / S, 1 - name.y1 / S, name.x1 / S, 1 - name.y0 / S) },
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
        uniform float uReveal; uniform vec4 uNameBounds;
        float revealMask(vec2 uv) {
          vec4 b = uNameBounds;
          if (uv.x < b.x || uv.x > b.z || uv.y < b.y || uv.y > b.w || uReveal >= 1.0) return 1.0;
          if (uReveal <= 0.0) return 0.0;
          float edge = mix(b.x, b.z, uReveal);
          return step(uv.x, edge);
        }`)
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
        float rv = revealMask(vAlphaMapUv);
        diffuseColor.a *= rv;`);
  };
  const decal = new THREE.Mesh(geo, mat);
  decal.name = 'Engraving';
  decal.renderOrder = 1;
  back.add(decal);

  const corner = new THREE.Vector3();
  const emailCorners = [[em.x0 / S, 1 - em.y0 / S], [em.x1 / S, 1 - em.y0 / S], [em.x0 / S, 1 - em.y1 / S], [em.x1 / S, 1 - em.y1 / S]];
  const toLocal = (u, v) => corner.set((0.5 - u) * (2 * rLocal)+ c.x, (v - 0.5) * (2 * rLocal)+ c.y, bb.min.z);

  return {
    overflow,
    decal,
    setReveal(t) { uniforms.uReveal.value = t; },
    // 이메일 줄의 화면 좌표(CSS px). 그 위에 복사 버튼을 겹쳐 둠.
    emailScreenRect(camera, size, out = {}) {
      let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
      for (const [u, v] of emailCorners) {
        toLocal(u, v);
        back.localToWorld(corner).project(camera);
        const sx = (corner.x * 0.5 + 0.5) * size.w;
        const sy = (-corner.y * 0.5 + 0.5) * size.h;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      out.x = x0; out.y = y0; out.width = x1 - x0; out.height = y1 - y0;
      return out;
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
