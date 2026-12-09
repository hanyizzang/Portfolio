import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createPlaceholderWatch } from './placeholderWatch.js';

export const REQUIRED_NODES = [
  'PendulumPivot', 'Case', 'Lid', 'Crown', 'Bow', 'Chain',
  'Dial', 'HourHand', 'MinuteHand', 'SecondHand', 'Glass', 'Back',
];

// Task 12: re-tune against the real model (spec §9).
export const WATCH_CONFIG = { lidAxis: 'x', lidOpenAngle: -1.95 };

export function validateWatch(root) {
  return REQUIRED_NODES.filter((n) => !root.getObjectByName(n));
}

// renderer is optional: without it KTX2 textures can't be transcoded.
export async function loadWatch(url, renderer) {
  try {
    const base = import.meta.env.BASE_URL;
    const loader = new GLTFLoader()
      .setDRACOLoader(new DRACOLoader().setDecoderPath(`${base}decoders/draco/`))
      .setMeshoptDecoder(MeshoptDecoder);
    if (renderer) loader.setKTX2Loader(new KTX2Loader().setTranscoderPath(`${base}decoders/basis/`).detectSupport(renderer));
    const root = (await loader.loadAsync(url)).scene;
    const missing = validateWatch(root);
    if (missing.length) throw new Error(`missing nodes: ${missing.join(', ')}`);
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

  // Own material copies so the glow never bleeds onto the case.
  const crownMats = [];
  crown.traverse((o) => {
    if (!o.material) return;
    o.material = o.material.clone();
    o.material.emissive?.set(0xfff1d6);
    crownMats.push(o.material);
  });

  return {
    root,
    pivot: get('PendulumPivot'),
    lid,
    crown,
    back: get('Back'),
    hands,
    // Angles: 0 = 12 o'clock, positive = clockwise from the front = local −Z.
    setHandAngles({ hour, minute, second }) {
      hands.hour.rotation.z = -hour;
      hands.minute.rotation.z = -minute;
      hands.second.rotation.z = -second;
    },
    setLidOpen(t) {
      lid.rotation[lidAxis] = lidClosed + t * lidOpenAngle;
    },
    setCrownGlow(v) {
      for (const m of crownMats) m.emissiveIntensity = v;
    },
  };
}
