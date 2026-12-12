// 마우스를 올리면 버튼이 커서 쪽으로 끌려가고, 떠나면 진자처럼 흔들리며 제자리로.
import gsap from 'gsap';
import { pullOffset } from '../logic/pull.js';

export function mountPull(el, strength = 24) {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.addEventListener('mousemove', (e) => {
    gsap.to(el, { ...pullOffset(e.clientX, e.clientY, el.getBoundingClientRect(), strength), duration: 1.5, ease: 'power4.out' });
  });
  el.addEventListener('mouseleave', () => {
    gsap.to(el, { x: 0, y: 0, duration: 1.5, ease: 'elastic.out(1, 0.3)' });
  });
}
