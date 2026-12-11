// 2D 다이얼: 3D 시계의 눈금과 바늘을 화면으로 연장하는 선 그림.
import { roman } from '../logic/wheel.js';
import { frameTicks } from '../logic/frame.js';

const RAD = Math.PI / 180;
// 12시 = 0°, 시계 방향
const pt = (r, deg) => `${(r * Math.sin(deg * RAD)).toFixed(2)} ${(-r * Math.cos(deg * RAD)).toFixed(2)}`;
const line = (r0, r1, deg, cls = '') => `<path${cls ? ` class="${cls}"` : ''} d="M${pt(r0, deg)}L${pt(r1, deg)}" />`;
const svg = (body, box, cls = '') =>
  `<svg class="dial-svg ${cls}" viewBox="${-box} ${-box} ${box * 2} ${box * 2}" fill="none" stroke="currentColor">${body}</svg>`;

export function loadingDialSvg() {
  const marks = Array.from({ length: 60 }, (_, i) => line(i % 5 === 0 ? 40 : 42, 46, i * 6));
  return `<svg class="load-dial" viewBox="-48 -48 96 96" aria-hidden="true" fill="none" stroke="currentColor">
    <g class="load-marks">${marks.join('')}</g>
    <g class="load-hand" transform="rotate(0)"><path d="M0 6V-42"/><circle r="1.45" fill="currentColor" stroke="none"/></g>
  </svg>`;
}

// 화면 테두리 눈금. el은 화면 전체를 덮는 고정 레이어. 화면 가운데 기준이라 움직이지 않음.
export function mountDial(el) {
  el.innerHTML = '<svg class="dial-frame" data-frame fill="none" stroke="currentColor"><path class="minor" data-minor /><path data-major /></svg>';
  const frame = el.querySelector('[data-frame]');
  const minor = el.querySelector('[data-minor]');
  const major = el.querySelector('[data-major]');
  function place() {
    const w = el.clientWidth;
    const h = el.clientHeight;
    const t = frameTicks(w / 2, h / 2, w, h, w < 600 ? { minor: 6, major: 13 } : undefined); // 좁은 화면은 눈금을 짧게
    minor.setAttribute('d', t.minor);
    major.setAttribute('d', t.major);
  }
  new ResizeObserver(place).observe(el);

  return {
    // 불러오는 동안 눈금이 12시부터 시계 방향으로 채워짐 (0 .. 1)
    setProgress(p) {
      frame.style.setProperty('--p', p);
      frame.classList.toggle('is-full', p >= 1);
    },
  };
}

// 작업 휠의 눈금 링: step°마다 로마 숫자, 그 사이를 12등분한 눈금. 길이는 px.
// 링 좌표는 3시 방향이 첫 작업 자리. 숫자는 활성 자리(base)에 왔을 때 똑바로 서도록 돌려 둠.
export function wheelRingSvg(n, { step, base }, radius, fontSize) {
  const sub = step / 12;
  const count = Math.round(360 / sub);
  const inner = radius - fontSize * 1.05;
  let s = `<circle r="${inner.toFixed(1)}" class="minor" />`;
  for (let k = 0; k < count; k++) {
    const slot = k % 12 === 0;
    if (slot && k / 12 < n) continue; // 숫자 자리
    s += line(inner, inner + fontSize * (slot ? 0.62 : k % 3 ? 0.2 : 0.36), 90 + k * sub, slot || k % 3 === 0 ? '' : 'minor');
  }
  for (let i = 0; i < n; i++) {
    const [x, y] = pt(radius, 90 + i * step).split(' ');
    s += `<text class="hour" x="${x}" y="${y}" font-size="${fontSize}" transform="rotate(${i * step - base} ${x} ${y})">${roman(i + 1)}</text>`;
  }
  const box = Math.ceil(radius + fontSize * 2);
  return `<svg class="dial-svg" viewBox="${-box} ${-box} ${box * 2} ${box * 2}" width="${box * 2}" height="${box * 2}" fill="none" stroke="currentColor">${s}</svg>`;
}

// 상세 페이지의 보조 다이얼: 0 .. max 눈금 위에서 바늘이 value를 가리킴
export function subdialSvg(value, max) {
  let s = '<circle r="46" class="minor" />';
  for (let i = 0; i < max; i++) s += line(i % 6 ? 42 : 38, 46, (i / max) * 360, i % 6 ? 'minor' : '');
  for (let q = 0; q < 4; q++) {
    const [x, y] = pt(29, q * 90).split(' ');
    s += `<text class="min" x="${x}" y="${y}">${q === 0 ? max : (max / 4) * q}</text>`;
  }
  s += `<g class="subdial-hand" style="--to:${((value / max) * 360).toFixed(1)}deg"><path d="M0 9L0 -37" /><circle r="2.6" /></g>`;
  return svg(s, 50, 'subdial');
}
