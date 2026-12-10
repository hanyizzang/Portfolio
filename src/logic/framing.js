// Camera distance so a width × height box (world units) fits a perspective view.
export function fitDistance({ fovDeg, aspect, width, height, margin = 1.15 }) {
  const tanHalf = Math.tan((fovDeg * Math.PI) / 360);
  return (margin * Math.max(height, width / aspect)) / (2 * tanHalf);
}

// Poses are screen-space: the case (radius 1 world unit) shows with radius r × viewport
// height, centred at (cx, cy) in viewport fractions (0,0 = top left). yaw turns the watch,
// lid is 0 closed .. 1 open. Resolving them per frame keeps every pose resize-proof.
export const POSE_ORDER = ['hero', 'about', 'dial', 'works', 'back', 'end'];

export function posesFor(aspect) {
  const portrait = aspect < 0.85;
  const w = (frac) => frac * aspect; // width fraction → height fraction
  return portrait
    ? {
      // case hangs low enough to cross the headline: the open lid no longer does (2026-12-10)
      hero: { r: w(0.24), cx: 0.5, cy: 0.5, yaw: 0, lid: 1 },
      about: { r: w(0.16), cx: 0.5, cy: 0.19, yaw: -0.55, lid: 1 },
      dial: { r: w(0.72), cx: 0.5, cy: 0.27, yaw: 0, lid: 1 },
      // WORKS: the camera pushes through the dial; the hands hand over to 2D lines
      works: { r: w(2.6), cx: 0.5, cy: 0.42, yaw: 0, lid: 1 },
      back: { r: w(0.92 / 2 / 0.93), cx: 0.5, cy: 0.42, yaw: Math.PI, lid: 1 },
      end: { r: w(0.3), cx: 0.5, cy: 0.38, yaw: 2 * Math.PI, lid: 0 },
    }
    : {
      hero: { r: 0.19, cx: 0.5, cy: 0.49, yaw: 0, lid: 1 },
      about: { r: 0.2, cx: 0.72, cy: 0.5, yaw: -0.55, lid: 1 },
      dial: { r: 0.58, cx: 0.72, cy: 0.5, yaw: 0, lid: 1 },
      works: { r: 2.6, cx: 0.5, cy: 0.5, yaw: 0, lid: 1 },
      back: { r: Math.min(1, aspect) * (0.92 / 2 / 0.93), cx: 0.5, cy: 0.5, yaw: Math.PI, lid: 1 },
      end: { r: 0.26, cx: 0.5, cy: 0.44, yaw: 2 * Math.PI, lid: 0 },
    };
}

export function lerpPose(a, b, t) {
  const out = {};
  for (const k of Object.keys(a)) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

// → camera distance d (looking at the case centre) and view offsets in viewport fractions.
export function cameraForPose({ r, cx, cy }, fovDeg) {
  const tanHalf = Math.tan((fovDeg * Math.PI) / 360);
  return { d: 1 / (2 * r * tanHalf), offX: -(cx - 0.5), offY: -(cy - 0.5) };
}
