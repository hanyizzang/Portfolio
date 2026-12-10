import * as THREE from 'three';

// Fine hairline scratches as a roughness map: polished silver is never perfectly uniform,
// and the variation is what makes highlights read as metal instead of chrome plastic.
function scratchTexture() {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = 'rgb(196,196,196)';
  g.fillRect(0, 0, s, s);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1400; i++) {
    const x = rnd() * s;
    const y = rnd() * s;
    const a = rnd() * Math.PI;
    const len = 8 + rnd() * 60;
    const v = 200 + Math.floor(rnd() * 55);
    g.strokeStyle = `rgba(${v},${v},${v},${0.25 + rnd() * 0.5})`;
    g.lineWidth = 0.5 + rnd() * 0.8;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

// Anisotropy direction (RG, tangent space) pointing away from the dial centre, strength in B.
function sunburstTexture() {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const img = g.createImageData(s, s);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const dx = x + 0.5 - s / 2;
      const dy = y + 0.5 - s / 2;
      const len = Math.hypot(dx, dy) || 1;
      const i = (y * s + x) * 4;
      img.data[i] = (dx / len * 0.5 + 0.5) * 255;
      img.data[i + 1] = (dy / len * 0.5 + 0.5) * 255;
      img.data[i + 2] = 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false; // glTF UV space
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

// Real silver reflectance: a near-neutral, faintly warm white (F0 ≈ 0.97, 0.96, 0.92 linear).
// Matched to the reference photo, whose metal reads warm-neutral, never blue.
const SILVER = new THREE.Color().setRGB(0.97, 0.955, 0.93, THREE.LinearSRGBColorSpace);

// Lid chapter ring brightness (its map holds the engraving shading, which darkens it).
const CHAPTER_GAIN = 1.2;

export function upgradeMaterials(root, renderer) {
  const aniso = renderer?.capabilities.getMaxAnisotropy() ?? 4;
  const scratches = typeof document !== 'undefined' ? scratchTexture() : null;
  const cache = new Map();

  const convert = (m, mesh) => {
    const hasUv = !!mesh.geometry.attributes.uv;
    const key = `${m.name}|${hasUv}`;
    if (cache.has(key)) return cache.get(key);
    let out = m;
    for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = aniso;
    switch (m.name) {
      case 'Silver':
      case 'SilverAcanthus': // bezel and lid band: acanthus normal map on plain silver
      case 'LidChapter': {
        out = new THREE.MeshPhysicalMaterial({
          name: m.name,
          color: m.map ? 0xffffff : SILVER,
          map: m.map,
          normalMap: m.normalMap,
          normalScale: m.normalScale?.clone().multiplyScalar(m.name === 'Silver' ? 1 : 0.9),
          metalness: 1,
          // polished silver: crisp reflections (higher roughness reads as aluminium, lower as glitter)
          roughness: m.name === 'Silver' ? 0.07 : m.name === 'SilverAcanthus' ? 0.17 : 0.22,
          roughnessMap: hasUv ? scratches : null,
          side: THREE.DoubleSide, // lid and case shells are open meshes
        });
        // envMapIntensity is ignored with scene.environment (three overrides it), so brightness is set
        // through the reflectance colour. Warm tint offsets the cool studio env (photo reads warm-neutral).
        if (m.map) out.color.setRGB(1.0, 0.95, 0.9, THREE.LinearSRGBColorSpace).multiplyScalar(CHAPTER_GAIN);
        break;
      }
      case 'DialSilver':
        // Sunburst finish: radial brushing makes the light fold into a bow-tie across the dial.
        out = new THREE.MeshPhysicalMaterial({
          name: m.name, map: m.map, color: 0xffffff, metalness: 0.7, roughness: 0.34, // dial
          anisotropy: 0.75, anisotropyMap: typeof document !== 'undefined' ? sunburstTexture() : null,
          envMapIntensity: 1.55,
        });
        break;
      case 'HandBlack':
        // Polished black steel: catches a thin glint as the hands sweep.
        out = new THREE.MeshPhysicalMaterial({
          name: m.name, color: 0x24272e, metalness: 0.85, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.4,
        });
        break;
      case 'Glass':
        // Thin crystal: mostly see-through, reflections carry the read. No transmission pass (perf).
        out = new THREE.MeshPhysicalMaterial({
          name: m.name, color: 0xffffff, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.16,
          envMapIntensity: 2.2, depthWrite: false, specularIntensity: 1, ior: 1.5,
        });
        mesh.renderOrder = 2;
        break;
      default:
        break;
    }
    cache.set(key, out);
    return out;
  };

  root.traverse((o) => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map((m) => convert(m, o)) : convert(o.material, o);
    // Lid window: a domed crystal over the dial. A faint cool body plus strong reflections so it
    // reads as glass (a curved highlight sliding over it), not an empty hole.
    // Lid band: satin, so the closed lid glows softly instead of glittering (user, 2026-12-10).
    if (o.name === 'Lid' || o.parent?.name === 'Lid') {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const swap = mats.map((m) => {
        if (m.name !== 'SilverAcanthus') return m;
        const c = m.clone();
        c.roughness = 0.3;
        return c;
      });
      o.material = Array.isArray(o.material) ? swap : swap[0];
    }
    if (o.material.name === 'Glass' && o.parent?.name === 'Lid') {
      o.material = o.material.clone();
      o.material.color.set(0xc9d2e3);
      o.material.opacity = 0.2;
      o.material.envMapIntensity = 3.2;
      o.material.clearcoat = 1;
      o.material.clearcoatRoughness = 0.02;
    }
  });
}
