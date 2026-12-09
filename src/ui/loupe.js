// Watchmaker's loupe cursor (spec §5 ⑤): over work images the cursor becomes a 180px lens
// showing the image at 2.5×. Fine pointers only; touch devices keep native behaviour.
export function mountLoupe() {
  if (!matchMedia('(pointer: fine)').matches) return;
  const lens = document.createElement('div');
  lens.className = 'loupe';
  lens.setAttribute('aria-hidden', 'true');
  document.body.append(lens);
  const SIZE = 180;
  const ZOOM = 2.5;
  let target = null;
  let x = 0;
  let y = 0;
  let raf = 0;

  const draw = () => {
    raf = 0;
    if (!target) return;
    const r = target.getBoundingClientRect();
    const fx = (x - r.left) / r.width;
    const fy = (y - r.top) / r.height;
    if (fx < 0 || fx > 1 || fy < 0 || fy > 1) { hide(); return; }
    lens.style.transform = `translate(${x - SIZE / 2}px, ${y - SIZE / 2}px)`;
    lens.style.backgroundSize = `${r.width * ZOOM}px ${r.height * ZOOM}px`;
    lens.style.backgroundPosition = `${-(fx * r.width * ZOOM - SIZE / 2)}px ${-(fy * r.height * ZOOM - SIZE / 2)}px`;
  };
  const hide = () => { target = null; lens.classList.remove('on'); };

  document.addEventListener('pointermove', (e) => {
    x = e.clientX;
    y = e.clientY;
    const img = e.target.closest?.('[data-loupe]');
    const el = img?.tagName === 'IMG' ? img : img?.querySelector('img');
    if (el && el.complete && el.naturalWidth) {
      if (el !== target) { target = el; lens.style.backgroundImage = `url("${el.currentSrc || el.src}")`; }
      lens.classList.add('on');
    } else if (target) hide();
    if (!raf) raf = requestAnimationFrame(draw);
  }, { passive: true });
  document.addEventListener('scroll', hide, { passive: true, capture: true });
}
