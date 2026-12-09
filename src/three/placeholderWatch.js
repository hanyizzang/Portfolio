import * as THREE from 'three';

// Stand-in until public/models/watch.glb exists (Task 12). Satisfies spec §9:
// front +Z, 12 o'clock +Y, every node under PendulumPivot (top of the chain).
const R = 1; // case radius
const T = 0.3; // case thickness
const L = 4; // pivot to case centre

const silver = () => new THREE.MeshStandardMaterial({ color: 0xd8dbe2, metalness: 1, roughness: 0.25 });

// Lathe profile [radius, depth] pairs (normal = (dy, −dx): order sets the facing); dir = +1 bulges towards +Z, −1 towards −Z.
function lathe(points, mat, dir = 1) {
  const g = new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z)), 128);
  const m = new THREE.Mesh(g, mat);
  m.rotation.x = dir * Math.PI / 2; // lathe axis Y → ±Z
  return m;
}

const arc = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

function named(name, obj, ...children) {
  obj.name = name;
  obj.add(...children);
  return obj;
}

function dialTexture() {
  if (typeof document === 'undefined') return null; // unit tests run in node
  const s = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#ece9e2';
  g.fillRect(0, 0, s, s);
  g.translate(s / 2, s / 2);
  g.fillStyle = g.strokeStyle = '#0a0c14';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    g.lineWidth = i % 5 ? 2 : 6;
    g.beginPath();
    g.moveTo(Math.sin(a) * 470, -Math.cos(a) * 470);
    g.lineTo(Math.sin(a) * (i % 5 ? 450 : 435), -Math.cos(a) * (i % 5 ? 450 : 435));
    g.stroke();
  }
  g.font = '600 92px "Cormorant Garamond", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  numerals.forEach((n, i) => {
    const a = (i / 12) * Math.PI * 2;
    g.fillText(n, Math.sin(a) * 360, -Math.cos(a) * 360);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function hand(name, length, width, mat, z) {
  const blade = new THREE.Mesh(new THREE.BoxGeometry(width, length, 0.01), mat);
  blade.position.y = length / 2 - length * 0.15; // short tail past the centre
  const h = named(name, new THREE.Group(), blade);
  h.position.z = z;
  return h;
}

export function createPlaceholderWatch() {
  const metal = silver();
  const handMat = new THREE.MeshStandardMaterial({ color: 0x0a0c14, metalness: 0.6, roughness: 0.35 });
  const front = T / 2;

  const dial = new THREE.Mesh(
    new THREE.CircleGeometry(R * 0.9, 96),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: dialTexture(), metalness: 0, roughness: 0.55 }),
  );
  dial.position.z = front + 0.001;

  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(R * 2.2, 64, 16, 0, Math.PI * 2, 0, Math.asin(0.92 / 2.2)),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.02, transparent: true, opacity: 0.12 }),
  );
  glass.rotation.x = Math.PI / 2; // dome cap faces +Z
  glass.position.z = front - R * 2.2 * Math.cos(Math.asin(0.92 / 2.2)) + 0.06;

  // Slightly domed back: curvature spreads the studio highlights.
  const back = lathe(arc(24, (u) => [(1 - u) * R * 0.96, 0.06 * (1 - (1 - u) ** 2)]), metal, -1);
  back.position.z = -front + 0.001;

  // Half-hunter lid: ring with a window, hinged at 6 o'clock. Child offset so the
  // node origin sits on the hinge. Order YXZ + y=π mirrors the local frame so the
  // brief's negative WATCH_CONFIG.lidOpenAngle swings the lid out towards +Z.
  // Domed ring (window edge → rolled outer rim), bulging to local −Z = world +Z.
  const ring = lathe([
    ...arc(16, (u) => [R * (0.55 + 0.42 * u), 0.07 * Math.cos((u * Math.PI) / 2) + 0.02]),
    ...arc(8, (u) => [R * (0.97 + 0.03 * Math.sin((u * Math.PI) / 2)), 0.02 - 0.05 * u]).slice(1),
  ].reverse(), metal.clone(), -1); // outer → inner so lathe normals face outwards
  ring.material.side = THREE.DoubleSide;
  ring.position.set(0, R, 0);
  const window_ = new THREE.Mesh(new THREE.CircleGeometry(R * 0.55, 64), glass.material);
  window_.position.set(0, R, 0);
  const lid = named('Lid', new THREE.Group(), ring, window_);
  lid.rotation.order = 'YXZ';
  lid.rotation.y = Math.PI;
  lid.position.set(0, -R, front + 0.08);

  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 32), metal);
  knob.position.y = R + 0.16;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 16), metal);
  stem.position.y = R + 0.05;
  const crown = named('Crown', new THREE.Group(), knob, stem);

  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 16, 48), metal);
  bow.name = 'Bow';
  bow.rotation.y = Math.PI / 2;
  bow.position.y = R + 0.45;

  const chainLen = L - (R + 0.67);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, chainLen, 8), metal);
  chain.name = 'Chain';
  chain.position.y = R + 0.67 + chainLen / 2;

  // Case band with a rounded rim profile (front and back covered by dial/back).
  const caseMesh = lathe(arc(32, (u) => {
    const a = Math.PI * (u - 0.5);
    return [R * 0.86 + R * 0.14 * Math.cos(a), (T / 2) * Math.sin(a)];
  }), metal);
  caseMesh.name = 'Case';

  const body = new THREE.Group();
  body.position.y = -L;
  body.add(
    caseMesh, back, dial, glass, lid, crown, bow, chain,
    hand('HourHand', 0.5, 0.05, handMat, front + 0.01),
    hand('MinuteHand', 0.75, 0.035, handMat, front + 0.02),
    hand('SecondHand', 0.82, 0.012, handMat, front + 0.03),
  );
  dial.name = 'Dial';
  glass.name = 'Glass';
  back.name = 'Back';

  const pivot = named('PendulumPivot', new THREE.Group(), body);
  pivot.position.y = L; // case centre sits at the root origin
  return named('WatchRoot', new THREE.Group(), pivot);
}
