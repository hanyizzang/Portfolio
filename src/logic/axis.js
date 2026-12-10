// WORKS axis (docs/superpowers/specs/2026-12-10-work-layout-design.md): the 3D hands hand over to
// 2D lines. Segment = { cx, cy, angle, len, tail } in screen px; angle 0 = up, clockwise positive.
const TAU = Math.PI * 2;

// portrait: pass the layout's own media-query result so axis and CSS agree (narrow landscape too).
export function axisTargets(w, h, portrait = w / h < 0.85) {
  if (portrait) {
    // portrait: the axis lies down — hour to IX, minute across the full width
    const cy = h * 0.46;
    return {
      hour: { cx: w / 2, cy, angle: -Math.PI / 2, len: w * 0.3, tail: 0 },
      minute: { cx: w / 2, cy, angle: Math.PI / 2, len: w / 2, tail: w / 2 },
    };
  }
  return {
    hour: { cx: w / 2, cy: h / 2, angle: 0, len: h * 0.3, tail: 0 },
    minute: { cx: w / 2, cy: h / 2, angle: Math.PI, len: h / 2, tail: h / 2 },
  };
}

const lerp = (a, b, t) => a + (b - a) * t;

// Angles take the short way round; cw forces a clockwise turn (the minute hand never runs back).
export function morphSegment(a, b, t, out = {}, cw = false) {
  let d = (((b.angle - a.angle) % TAU) + TAU) % TAU;
  if (!cw && d > Math.PI) d -= TAU;
  out.cx = lerp(a.cx, b.cx, t);
  out.cy = lerp(a.cy, b.cy, t);
  out.angle = a.angle + d * t;
  out.len = lerp(a.len, b.len, t);
  out.tail = lerp(a.tail, b.tail, t);
  return out;
}

export const spinAngles = (spin) => ({ hour: spin * TAU, minute: spin * 2 * TAU });

// out is reused per frame (no per-frame allocation)
export function segmentEnds({ cx, cy, angle, len, tail }, out = {}) {
  const dx = Math.sin(angle), dy = -Math.cos(angle);
  out.x1 = cx - dx * tail; out.y1 = cy - dy * tail; out.x2 = cx + dx * len; out.y2 = cy + dy * len;
  return out;
}
