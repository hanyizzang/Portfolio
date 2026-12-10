const TAU = Math.PI * 2;
const DAY = 86400;

// 해당 시간대의 자정부터 흐른 초(소수 포함). 방문자 위치와 무관하게 디자이너의 시각을 가리킴.
export function secondsOfDay(nowMs, utcOffsetHours = 0) {
  const s = (nowMs / 1000 + utcOffsetHours * 3600) % DAY;
  return s < 0 ? s + DAY : s;
}

// 12시 = 0, 시계 방향 양수. 시침은 분, 분침은 초를 반영.
export function handAngles(sec) {
  return {
    hour: ((sec / 3600) % 12) / 12 * TAU,
    minute: ((sec / 60) % 60) / 60 * TAU,
    second: (sec % 60) / 60 * TAU,
  };
}

// 18 000 bph: 초침은 미끄러지지 않고 1초에 다섯 번 끊어 움직임.
export function beatSecond(second, bps = 5) {
  const step = TAU / 60 / bps;
  return Math.floor(second / step + 1e-9) * step;
}

export function mixHands(a, b, t, out = {}) {
  out.hour = a.hour + (b.hour - a.hour) * t;
  out.minute = a.minute + (b.minute - a.minute) * t;
  out.second = a.second + (b.second - a.second) * t;
  return out;
}

const pad = (n) => String(Math.floor(n)).padStart(2, '0');

// 'HH:MM:SS' (24시간제)
export function formatClock(sec, withSeconds = true) {
  const hm = `${pad((sec / 3600) % 24)}:${pad((sec / 60) % 60)}`;
  return withSeconds ? `${hm}:${pad(sec % 60)}` : hm;
}
