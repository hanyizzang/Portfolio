// 커서 쪽으로 살짝 끌려가는 버튼(참고: dennissnellenberg.com의 magnetic 버튼).
// 버튼 안 커서 위치를 -0.5 ~ 0.5로 바꿔 세기(px)를 곱함. 가운데 0, 가장자리 ±세기/2. (+ 0: -0 방지)
export function pullOffset(px, py, { left, top, width, height }, strength) {
  return {
    x: ((px - left) / width - 0.5) * strength + 0,
    y: ((py - top) / height - 0.5) * strength + 0,
  };
}
