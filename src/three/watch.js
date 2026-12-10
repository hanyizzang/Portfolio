import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createPlaceholderWatch } from './placeholderWatch.js';
import { upgradeMaterials } from './silver.js';

export const REQUIRED_NODES = [
  'PendulumPivot', 'Case', 'Lid', 'Crown', 'Bow', 'Chain',
  'Dial', 'HourHand', 'MinuteHand', 'SecondHand', 'Glass', 'Back',
];

// Lid hinges at 6 o'clock; +X rotation swings it down towards the viewer (Blender model v5).
// ~100°: the open lid reads as a thin bright sliver under the case instead of a big dark disc.
export const WATCH_CONFIG = { lidAxis: 'x', lidOpenAngle: 2.95 };
const LID_HIDE_AT = 0.85;

export function validateWatch(root) {
  return REQUIRED_NODES.filter((n) => !root.getObjectByName(n));
}

// Wrap and scale so the case has radius 1 and its centre sits at the origin
// (PendulumPivot keeps its offset above, at the top of the chain).
function normalize(scene) {
  const box = new THREE.Box3().setFromObject(scene.getObjectByName('Case'));
  const s = 2 / (box.max.x - box.min.x);
  const c = box.getCenter(new THREE.Vector3());
  const inner = new THREE.Group();
  inner.add(scene);
  scene.position.set(-c.x, -c.y, -c.z);
  inner.scale.setScalar(s);
  const root = new THREE.Group();
  root.name = 'WatchRoot';
  root.add(inner);
  return root;
}

// renderer is optional: without it KTX2 textures can't be transcoded.
export async function loadWatch(url, renderer, onProgress) {
  try {
    const base = import.meta.env.BASE_URL;
    const loader = new GLTFLoader()
      .setDRACOLoader(new DRACOLoader().setDecoderPath(`${base}decoders/draco/`))
      .setMeshoptDecoder(MeshoptDecoder);
    if (renderer) loader.setKTX2Loader(new KTX2Loader().setTranscoderPath(`${base}decoders/basis/`).detectSupport(renderer));
    const gltf = await loader.loadAsync(url, (e) => e.total && onProgress?.(e.loaded / e.total));
    const missing = validateWatch(gltf.scene);
    if (missing.length) throw new Error(`missing nodes: ${missing.join(', ')}`);
    const root = normalize(gltf.scene);
    upgradeMaterials(root, renderer);
    return root;
  } catch (err) {
    console.warn(`[watch] ${url} unavailable, using placeholder:`, err.message);
    return createPlaceholderWatch();
  }
}

export function createWatchRig(root) {
  const get = (n) => root.getObjectByName(n);
  const lid = get('Lid');
  const crown = get('Crown');
  const hands = { hour: get('HourHand'), minute: get('MinuteHand'), second: get('SecondHand') };
  const { lidAxis, lidOpenAngle } = WATCH_CONFIG;
  const lidClosed = lid.rotation[lidAxis];
  let lidT = 0;

  // Own material copies so the glow never bleeds onto the case.
  const crownMats = [];
  crown.traverse((o) => {
    if (!o.material) return;
    o.material = o.material.clone();
    o.material.emissive?.set(0xfff1d6);
    o.material.emissiveIntensity = 0;
    crownMats.push(o.material);
  });

  return {
    root,
    pivot: get('PendulumPivot'),
    lid,
    crown,
    back: get('Back'),
    dial: get('Dial'),
    hands,
    // Angles: 0 = 12 o'clock, positive = clockwise from the front = local −Z.
    setHandAngles({ hour, minute, second }) {
      hands.hour.rotation.z = -hour;
      hands.minute.rotation.z = -minute;
      hands.second.rotation.z = -second;
    },
    getHandAngles() {
      return { hour: -hands.hour.rotation.z, minute: -hands.minute.rotation.z, second: -hands.second.rotation.z };
    },
    setLidOpen(t) {
      lidT = t;
      lid.rotation[lidAxis] = lidClosed + t * lidOpenAngle;
      // Only the swing is shown: once open the lid drops out and the bare case reads (user, 2026-12-10).
      lid.visible = t < LID_HIDE_AT;
    },
    get lidOpen() { return lidT; },
    setCrownGlow(v) {
      for (const m of crownMats) m.emissiveIntensity = v;
    },
  };
}
