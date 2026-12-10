// 시계 자세는 화면 기준으로 정의: 케이스 중심 (cx, cy)는 뷰포트 비율(0,0 = 왼쪽 위),
// r은 케이스 반지름 ÷ 뷰포트 높이. yaw/pitch는 라디안, lid는 0 닫힘 .. 1 열림, sway는 흔들림 세기.
// hand = 화면 가장자리까지 뻗는 초침 선의 길이(1 = 끝까지, 0 = 없음). ui/dial.js가 그림.
// 매 프레임 화면 크기에서 다시 풀기 때문에 리사이즈에 안전.

// 세로 구성(시계 위, 글 아래)으로 바뀌는 화면 비율. CSS의 (max-aspect-ratio: 6/5)와 같은 값.
export const isPortrait = (aspect) => aspect < 1.2;

export function posesFor(aspect) {
  const w = (frac) => frac * aspect; // 너비 비율 → 높이 비율
  if (isPortrait(aspect)) {
    const r = Math.min(w(0.36), 0.2);
    // 좁은 화면에서는 새긴 글자가 읽히도록 뒷면이 화면 너비를 넘침
    const backR = Math.min(w(0.62), 0.49);
    return {
      // HOME: 가운데에 매달려 흔들리고, 아래의 큰 문구와 케이스가 겹침
      hero: { cx: 0.5, cy: 0.47, r, yaw: 0, pitch: 0, lid: 1, sway: 1, hand: 0 },
      // 작업 휠에서는 시계가 위쪽 축이 됨
      works: { cx: 0.5, cy: 0.24, r: Math.min(w(0.17), 0.11), yaw: 0, pitch: -0.12, lid: 1, sway: 0, hand: 0 },
      about: { cx: 0.5, cy: 0.3, r: r * 0.75, yaw: -0.5, pitch: 0, lid: 1, sway: 0, hand: 0 },
      // 좁은 화면의 About은 글이 폭을 다 쓰므로 시계는 글과 함께 위로 지나감
      aboutEnd: { cx: 0.5, cy: -0.5, r: r * 0.75, yaw: 0.4, pitch: 0, lid: 1, sway: 0, hand: 0 },
      back: { cx: 0.5, cy: 0.44, r: backR, yaw: Math.PI, pitch: 0, lid: 1, sway: 0, hand: 0 },
      end: { cx: 0.5, cy: 0.4, r, yaw: Math.PI * 2, pitch: 0, lid: 0, sway: 0.5, hand: 0 },
    };
  }
  return {
    // HOME: 화면 가운데에 매달린 시계가 문자판의 중심. 초침이 화면 끝까지 뻗어 한 바퀴 돎.
    hero: { cx: 0.5, cy: 0.48, r: 0.215, yaw: 0, pitch: 0, lid: 1, sway: 1, hand: 0 },
    // 작업: 왼쪽에서 휠의 축이 되고 작업 쪽으로 살짝 돌아봄
    works: { cx: 0.185, cy: 0.5, r: 0.15, yaw: 0.34, pitch: 0, lid: 1, sway: 0, hand: 0 },
    // About: 오른쪽에 매달려 스크롤을 따라 천천히 돌아감
    about: { cx: 0.74, cy: 0.42, r: 0.2, yaw: -0.5, pitch: 0, lid: 1, sway: 0, hand: 0 },
    aboutEnd: { cx: 0.74, cy: 0.42, r: 0.2, yaw: -0.5, pitch: 0, lid: 1, sway: 0, hand: 0 },
    // 연락처: 시계가 뒤집혀 뒷면 원이 화면 높이를 채움
    back: { cx: 0.5, cy: 0.5, r: 0.49, yaw: Math.PI, pitch: 0, lid: 1, sway: 0, hand: 0 },
    // 끝: 다시 앞면으로 돌아와 뚜껑이 닫힘
    end: { cx: 0.5, cy: 0.44, r: 0.26, yaw: Math.PI * 2, pitch: 0, lid: 0, sway: 0.5, hand: 0 },
  };
}

// 연락처 구간(뷰포트 높이 단위): 뒷면에 hold만큼 머물고, 전체 span 끝에서 앞면으로 돌아오며
// 마지막 shut 동안 뚜껑이 닫힘. CSS의 .contact 높이(100svh + span × 100vh)와 같은 값.
export const CONTACT = { hold: 0.8, span: 2, shut: 0.3 };

// 연락처에서 화면에 보여 줄 것: 뒷면 각인('back') → 돌아서는 중('turn') → 닫힌 앞면('end'). 그 전은 null.
export function contactPhase(y, top, vh) {
  const p = (y - top) / vh;
  if (p < -0.25) return null;
  if (p < CONTACT.hold + 0.2) return 'back';
  return p < CONTACT.span - 0.4 ? 'turn' : 'end';
}

export const smooth = (t) => t * t * (3 - 2 * t);
export const clamp01 = (t) => Math.min(1, Math.max(0, t));

export function lerpPose(a, b, t, out = {}) {
  for (const k in a) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

// keys: [{ y, pose }] (y 오름차순, 스크롤 위치 px). 사이 구간은 smoothstep으로 보간.
export function poseAt(keys, y, out = {}) {
  if (y <= keys[0].y) return lerpPose(keys[0].pose, keys[0].pose, 0, out);
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (y <= b.y) return lerpPose(a.pose, b.pose, smooth(clamp01((y - a.y) / (b.y - a.y))), out);
  }
  const last = keys[keys.length - 1].pose;
  return lerpPose(last, last, 0, out);
}

// 스크롤 구간별 키 프레임. 입력은 문서 기준 px (top/bottom)와 뷰포트 높이, 최대 스크롤.
// works는 화면에 고정되는 구간이라 그 길이만큼 works 자세를 유지.
// 같은 y가 겹치지 않도록 1px씩 밀어 오름차순을 보장.
export function buildKeys(P, { vh, max, works, about, contact }) {
  const raw = [
    [0, P.hero],
    [vh * 0.12, P.hero],
    [works.top, P.works],
    [works.bottom - vh, P.works],
    [about.top - vh * 0.1, P.about],
    [about.bottom - vh * 1.05, P.aboutEnd],
    [contact.top, P.back],
    [contact.top + vh * CONTACT.hold, P.back],
    [max - vh * CONTACT.shut, { ...P.end, lid: 1 }],
    [max, P.end],
  ];
  const keys = [];
  let prev = -1;
  for (const [y, pose] of raw) {
    const yy = Math.max(Math.min(y, max), prev + 1);
    keys.push({ y: yy, pose });
    prev = yy;
  }
  return keys;
}

// 화면 자세 → 고정 카메라(정면, 거리 distance) 앞 z=0 평면의 월드 변환.
// 케이스 반지름이 1인 모델을 scale배 하면 화면에서 r × 뷰포트 높이로 보임.
export function worldFor({ cx, cy, r }, { fovDeg, distance, aspect }, out = {}) {
  const H = 2 * distance * Math.tan((fovDeg * Math.PI) / 360);
  out.x = (cx - 0.5) * H * aspect;
  out.y = (0.5 - cy) * H;
  out.scale = r * H;
  return out;
}

// 케이스(뚜껑, 그림자 여유 포함)가 화면에 걸치는지. 체인은 위로만 뻗으므로 위쪽만 확인하면 됨.
export function isOnScreen({ cy, r }) {
  return cy + r * 2.2 > 0;
}
