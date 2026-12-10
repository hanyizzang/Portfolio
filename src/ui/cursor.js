// 작업물([data-cursor]) 위에서만 나타나 포인터를 따라다니는 '보기' 원.
export function mountCursor(el) {
  if (!matchMedia('(pointer: fine)').matches) return;
  const pos = { x: 0, y: 0, tx: 0, ty: 0 };
  let on = false;
  let raf = 0;

  const frame = () => {
    pos.x += (pos.tx - pos.x) * 0.22;
    pos.y += (pos.ty - pos.y) * 0.22;
    el.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0)`;
    raf = on || Math.abs(pos.tx - pos.x) + Math.abs(pos.ty - pos.y) > 0.5 ? requestAnimationFrame(frame) : 0;
  };

  window.addEventListener('pointermove', (e) => {
    pos.tx = e.clientX;
    pos.ty = e.clientY;
    const hit = !!e.target.closest?.('[data-cursor]');
    if (hit && !on) { pos.x = pos.tx; pos.y = pos.ty; } // 멀리서 날아오지 않게
    on = hit;
    el.classList.toggle('is-on', on);
    if (!raf) raf = requestAnimationFrame(frame);
  }, { passive: true });

  // 스크롤이나 화면 전환으로 대상이 사라지면 숨김
  const hide = () => { on = false; el.classList.remove('is-on'); };
  window.addEventListener('scroll', hide, { passive: true });
  document.addEventListener('click', hide);
}
