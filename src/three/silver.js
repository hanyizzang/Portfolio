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

// Real silver reflectance is a near-neutral white (F0 ≈ 0.97, 0.96, 0.92 linear); a hint
// cooler here to sit with the navy palette (--color-silver).
const SILVER = new THREE.Color().setRGB(0.93, 0.93, 0.95, THREE.LinearSRGBColorSpace);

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
      case 'SilverOrnament':
      case 'LidChapter': {
        out = new THREE.MeshPhysicalMaterial({
          name: m.name,
          color: m.map ? 0xffffff : SILVER,
          map: m.map,
          normalMap: m.normalMap,
          normalScale: m.normalScale?.clone().multiplyScalar(m.name === 'Silver' ? 1 : 1.25),
          metalness: 1,
          roughness: m.name === 'Silver' ? 0.17 : 0.26, // engraved areas a touch softer: no sparkle aliasing
          roughnessMap: hasUv ? scratches : null,
          envMapIntensity: 1.25,
          side: THREE.DoubleSide, // lid and case shells are open meshes
        });
        if (m.map) out.color.copy(SILVER);
        break;
      }
      case 'DialSilver':
        out = new THREE.MeshPhysicalMaterial({
          name: m.name, map: m.map, color: 0xffffff, metalness: 0.45, roughness: 0.42,
          sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xdfe3ec), envMapIntensity: 0.9,
        });
        break;
      case 'HandBlack':
        // Polished black steel: catches a thin glint as the hands sweep.
        out = new THREE.MeshPhysicalMaterial({
          name: m.name, color: 0x050608, metalness: 0.85, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.4,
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
    // The lid window is seen against the dark room: a white body reads as a flat grey disc.
    // Near-black body so only the reflections show, like real crystal.
    if (o.material.name === 'Glass' && o.parent?.name === 'Lid') {
      o.material = o.material.clone();
      o.material.color.set(0x05060a);
      o.material.opacity = 0.35;
    }
  });
}
