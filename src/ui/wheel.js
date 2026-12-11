// 작업 휠: 시계를 축으로 작업 커버가 도는 고정 구간. 계산은 logic/wheel.js.
import { posesFor } from '../logic/poses.js';
import { wheelFor, toPx, magnet, wheelProgress, scrollForIndex, itemAt, roman } from '../logic/wheel.js';
import { wheelRingSvg } from './dial.js';

export function mountWheel(section, works, { scrollTo, onTick, onDetent }) {
  const stage = section.querySelector('.works-stage');
  const items = [...section.querySelectorAll('[data-wheel-item]')];
  const links = items.map((el) => el.querySelector('a'));
  const ring = section.querySelector('[data-wheel-ring]');
  const info = Object.fromEntries([...section.querySelectorAll('[data-info]')].map((el) => [el.dataset.info, el]));
  const infoBox = section.querySelector('[data-wheel-info]');
  const index = [...section.querySelectorAll('[data-wheel-go]')];
  const n = works.length;
  const o = {};
  let geo = null;
  let active = -1;
  let detent = 0;

  function measure() {
    const vw = document.documentElement.clientWidth;
    const vh = stage.clientHeight;
    const W = wheelFor(vw / vh);
    const hub = posesFor(vw / vh).works;
    const top = section.getBoundingClientRect().top + window.scrollY;
    const boxW = toPx({ vw: W.cover.vw }, vw, vh);
    const boxH = toPx({ vh: W.cover.vh }, vw, vh);
    const ringR = toPx(W.ring, vw, vh);
    const font = Math.max(18, Math.min(38, ringR * 0.088));
    geo = { W, cx: hub.cx * vw, cy: hub.cy * vh, R: toPx(W.radius, vw, vh), top, bottom: top + section.offsetHeight, vh };

    items.forEach((el, i) => {
      const ar = works[i].cover.w / works[i].cover.h;
      const w = Math.min(boxW, boxH * ar);
      el.style.setProperty('--w', `${w.toFixed(1)}px`);
      el.style.setProperty('--h', `${(w / ar).toFixed(1)}px`);
    });
    ring.innerHTML = wheelRingSvg(n, W, ringR, font);

    // 시계에서 활성 작업 숫자까지 뻗는 바늘
    const hubR = hub.r * vh * 1.16;
    const s = stage.style;
    s.setProperty('--px', `${geo.cx.toFixed(1)}px`);
    s.setProperty('--py', `${geo.cy.toFixed(1)}px`);
    s.setProperty('--p0', `${hubR.toFixed(1)}px`);
    s.setProperty('--pl', `${Math.max(0, ringR - font * 1.7 - hubR).toFixed(1)}px`);
    s.setProperty('--pa', `${W.base}deg`);
    update(true);
  }

  function update(force = false) {
    if (!geo) return;
    const y = window.scrollY;
    if (!force && (y < geo.top - geo.vh || y > geo.bottom)) return;
    const { W, cx, cy, R } = geo;
    const progress = wheelProgress(y, geo, n);
    const p = magnet(progress);
    const pinned = y >= geo.top && y <= geo.bottom - geo.vh;
    // 작업 하나 사이에 톱니 12칸: 돌리는 동안 다라라락
    const nextDetent = Math.round(p * 12);
    if (!force && nextDetent !== detent && pinned) onDetent(Math.abs(nextDetent - detent));
    detent = nextDetent;
    ring.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) rotate(${(W.base - p * W.step).toFixed(2)}deg)`;
    items.forEach((el, i) => {
      itemAt(i, p, W, o);
      el.style.visibility = o.visible ? '' : 'hidden';
      if (!o.visible) return;
      el.style.opacity = o.opacity.toFixed(3);
      el.style.zIndex = Math.round(10 - Math.abs(i - p) * 4);
      el.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) rotate(${o.angle.toFixed(2)}deg) translate3d(${R.toFixed(1)}px, 0, 0) rotate(${-W.base}deg) scale(${o.scale.toFixed(4)})`;
    });
    // 가리키는 선: 넘어가는 동안 희미해졌다가 작업이 제자리에 오면 진해짐
    const off = Math.min(1, Math.abs(p - Math.round(p)) * 4);
    stage.style.setProperty('--po', (0.1 + 0.9 * (1 - off) ** 2).toFixed(3));
    const a = Math.round(p);
    if (a !== active) {
      // 다음 작업으로 넘어갈 때 한 번만 딸깍
      if (!force && active >= 0 && pinned) onTick();
      setActive(a);
    }
    section.classList.toggle('is-pinned', y >= geo.top - 2 && y <= geo.bottom - geo.vh + 2);
  }

  function setActive(a) {
    active = a;
    const w = works[a];
    stage.style.setProperty('--pc', w.color);
    info.title.textContent = w.title;
    info.kind.textContent = w.kind;
    info.link.href = links[a].href;
    info.link.dataset.work = w.slug;
    infoBox.classList.remove('is-in');
    void infoBox.offsetWidth; // 제목이 바뀔 때마다 한 번 올라옴
    infoBox.classList.add('is-in');
    index.forEach((b, i) => b.setAttribute('aria-current', String(i === a)));
    links.forEach((l, i) => l.classList.toggle('is-active', i === a));
  }

  const goTo = (i, immediate = false) => scrollTo(scrollForIndex(i, geo, n), immediate);
  index.forEach((b, i) => b.addEventListener('click', () => goTo(i)));
  // 탭으로 옮겨 간 작업이 가운데로 오도록
  links.forEach((l, i) => l.addEventListener('focus', () => { if (i !== active && l.matches(':focus-visible')) goTo(i); }));

  return {
    measure,
    update,
    get active() { return active; },
    goTo,
    label: (i) => roman(i + 1),
  };
}
