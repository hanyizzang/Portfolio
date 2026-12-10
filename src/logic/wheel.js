// 작업 휠: 시계를 축으로 작업물이 다이얼의 '시' 자리에 놓이고, 스크롤하면 휠이 한 칸씩 돌아감.
// 각도는 도(°), 화면 좌표계(시계 방향 양수, 0° = 3시 방향).

import { isPortrait } from './poses.js';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
export const roman = (n) => ROMAN[n - 1] ?? String(n);

// 화면 비율별 휠 치수. 길이는 뷰포트 너비(vw) 또는 높이(vh) 비율.
// base = 활성 작업이 놓이는 방향(가로 화면 3시, 세로 화면 6시), step = 작업 사이 각도.
// step은 360의 약수여야 테두리 눈금(step ÷ 12 간격)이 한 바퀴에서 어긋나지 않음.
export function wheelFor(aspect) {
  return isPortrait(aspect)
    ? { base: 90, step: 60, radius: { vh: 0.4 }, ring: { vh: 0.162 }, cover: { vw: 0.74, vh: 0.32 } }
    : { base: 0, step: 40, radius: { vw: 0.475 }, ring: { vw: 0.25 }, cover: { vw: 0.4, vh: 0.7 } };
}

export const toPx = (len, vw, vh) => (len.vw ?? 0) * vw + (len.vh ?? 0) * vh;

// 스크롤 진행 p(0 .. n−1, 실수)를 '째깍' 진행으로: 정수 근처에 머물다 중간에서 빠르게 넘어감.
export function magnet(p) {
  const i = Math.floor(p);
  const f = p - i;
  const e = f < 0.5 ? 4 * f * f * f : 1 - ((-2 * f + 2) ** 3) / 2;
  return i + e;
}

// 고정 구간 안에서의 스크롤 → 진행 p. top/bottom은 섹션의 문서 기준 px.
export function wheelProgress(y, { top, bottom, vh }, n) {
  const span = bottom - vh - top;
  if (span <= 0 || n < 2) return 0;
  return Math.min(1, Math.max(0, (y - top) / span)) * (n - 1);
}

// 진행 p에 해당하는 스크롤 위치(인덱스 클릭, 키보드 포커스 이동에 사용)
export function scrollForIndex(i, { top, bottom, vh }, n) {
  const span = bottom - vh - top;
  return n < 2 ? top : top + (span * i) / (n - 1);
}

// i번째 작업의 배치: 휠 위 각도와, 활성 자리에서 멀어질수록 작아지고 흐려지는 정도.
export function itemAt(i, p, { base, step }, out = {}) {
  const d = i - p;
  const near = Math.min(1, Math.abs(d));
  out.angle = base + d * step;
  out.scale = 1 - 0.26 * near;
  out.opacity = 1 - 0.62 * near;
  out.visible = Math.abs(d) < 2.4;
  return out;
}
