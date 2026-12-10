// 화면 테두리 눈금: 화면 전체가 시계의 문자판.
// 시계 중심에서 6°마다 쏜 선이 화면 가장자리와 만나는 자리에 눈금이 놓이고,
// 초침은 그 선을 따라 가장자리까지 뻗음. 각도는 12시 = 0°, 시계 방향. 좌표는 CSS px.

const RAD = Math.PI / 180;

// (cx, cy)에서 deg 방향으로 나간 선이 w×h 화면의 가장자리와 만나는 점.
// t = 중심에서 그 점까지의 거리, (dx, dy) = 방향 단위 벡터.
export function rayToEdge(cx, cy, w, h, deg, out = {}) {
  const dx = Math.sin(deg * RAD);
  const dy = -Math.cos(deg * RAD);
  const tx = dx > 1e-9 ? (w - cx) / dx : dx < -1e-9 ? -cx / dx : Infinity;
  const ty = dy > 1e-9 ? (h - cy) / dy : dy < -1e-9 ? -cy / dy : Infinity;
  const t = Math.max(0, Math.min(tx, ty));
  out.t = t;
  out.x = cx + dx * t;
  out.y = cy + dy * t;
  out.dx = dx;
  out.dy = dy;
  return out;
}

const f = (n) => n.toFixed(1);

// 60개 눈금의 SVG path. 눈금은 가장자리에서 중심 쪽으로 minor/major px만큼 들어옴.
// 반환: { minor, major } path 문자열과 quarters = 3, 6, 9시 숫자 자리 [{ hour, x, y }].
// (12시는 체인이 지나는 자리라 숫자를 두지 않음)
export function frameTicks(cx, cy, w, h, { minor = 9, major = 20, inset = 34 } = {}) {
  // 중심이 화면 밖으로 나가도 깨지지 않게 안쪽으로 당김
  const x0 = Math.min(w - 1, Math.max(1, cx));
  const y0 = Math.min(h - 1, Math.max(1, cy));
  const e = {};
  let a = '';
  let b = '';
  const quarters = [];
  for (let i = 0; i < 60; i++) {
    rayToEdge(x0, y0, w, h, i * 6, e);
    const hour = i % 5 === 0;
    const len = Math.min(hour ? major : minor, e.t);
    const seg = `M${f(e.x)} ${f(e.y)}L${f(e.x - e.dx * len)} ${f(e.y - e.dy * len)}`;
    if (hour) b += seg;
    else a += seg;
    if (i && i % 15 === 0) {
      const d = Math.min(inset, e.t);
      quarters.push({ hour: i / 5, x: e.x - e.dx * d, y: e.y - e.dy * d });
    }
  }
  return { minor: a, major: b, quarters };
}
