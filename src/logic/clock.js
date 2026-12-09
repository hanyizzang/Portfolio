const TAU = Math.PI * 2;

// 12시 = 0, 시계 방향 양수. 시침은 분, 분침은 초를 반영.
export function handAngles(date) {
  const s = date.getSeconds() + date.getMilliseconds() / 1000;
  const m = date.getMinutes() + s / 60;
  const h = (date.getHours() % 12) + m / 60;
  return { hour: (h / 12) * TAU, minute: (m / 60) * TAU, second: (s / 60) * TAU };
}

export function hourSlots(n) {
  if (!Number.isInteger(n) || n < 1 || 12 % n !== 0) throw new Error(`n must divide 12: ${n}`);
  return Array.from({ length: n }, (_, i) => (12 / n) * (i + 1));
}

export function angleForHour(h) {
  return ((h % 12) / 12) * TAU;
}

// Hands scripted from an hour angle: the minute hand turns 12× as fast, as in a real
// movement, so it lands on XII at every whole hour.
export function scriptedHands(hour, second) {
  return { hour, minute: hour * 12, second };
}

export function mixHands(a, b, t, out = {}) {
  out.hour = a.hour + (b.hour - a.hour) * t;
  out.minute = a.minute + (b.minute - a.minute) * t;
  out.second = a.second + (b.second - a.second) * t;
  return out;
}

export function normalizeAngle(a) {
  const r = ((a % TAU) + TAU) % TAU;
  return TAU - r < 1e-6 ? 0 : r;
}

// 18 000 bph: the seconds hand steps five times a second instead of gliding.
export function beatSecond(second, bps = 5) {
  const step = TAU / 60 / bps;
  return Math.floor(second / step + 1e-9) * step;
}
