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
