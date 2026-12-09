import gsap from 'gsap';
import { workPath } from '../logic/router.js';
import { hourSlots } from '../logic/clock.js';
import { setScene } from '../state.js';
import { h, roman, serial } from './layers.js';
import { notFoundMarkup } from './notFound.js';

const BASE = import.meta.env.BASE_URL;

// Work detail (spec §5 ⑤): SPA route with a circular clip transition from the click point.
// While open the 3D stage is paused; closing restores the record position in the journey.
export function createWorkPage({ records, getApp, reducedMotion, onMount }) {
  const el = document.getElementById('work');
  let openSlug = null;
  let pushed = false;
  let origin = { x: innerWidth / 2, y: innerHeight / 2 };
  let anim = null;

  function blocks(r) {
    return r.blocks.map((b) => {
      if (b.type === 'image') return h('figure', { class: 'work-block work-image' }, h('img', { src: `${BASE}${b.src}`, alt: b.alt, loading: 'lazy', decoding: 'async', 'data-loupe': '' }));
      if (b.type === 'video') {
        const v = h('video', { src: `${BASE}${b.src}`, poster: b.poster ? `${BASE}${b.poster}` : '', controls: '', playsinline: '', muted: '', loop: '', preload: 'metadata' });
        return h('figure', { class: 'work-block work-video' }, v);
      }
      if (b.type === 'link') return h('p', { class: 'work-block work-link' }, h('a', { href: b.href, target: '_blank', rel: 'noopener' }, b.label, h('span', { 'aria-hidden': 'true', text: ' ↗' })));
      return h('p', { class: 'work-block work-text', text: b.body });
    });
  }

  function render(r, i) {
    const slot = hourSlots(records.length)[i];
    const prev = records[(i - 1 + records.length) % records.length];
    const next = records[(i + 1) % records.length];
    el.replaceChildren(h('article', { class: 'work-inner' },
      h('header', { class: 'work-bar' },
        h('button', { class: 'work-back', type: 'button', onclick: () => close() }, h('i', { 'aria-hidden': 'true' }), 'Back to the watch'),
        h('span', { class: 'serial', text: `${serial(i)} — ${roman(slot)}` })),
      h('div', { class: 'work-hero' },
        h('p', { class: 'label', text: `${r.category} · ${r.year}.${String(r.month).padStart(2, '0')}` }),
        h('h1', { class: 'work-title', text: r.title }),
        h('p', { class: 'work-summary', text: r.summary })),
      h('hr', { class: 'rule', 'aria-hidden': 'true' }),
      h('figure', { class: 'work-block work-cover' }, h('img', { src: `${BASE}${r.cover.src}`, alt: r.cover.alt, decoding: 'async', 'data-loupe': '' })),
      ...blocks(r),
      h('nav', { class: 'work-pager', 'aria-label': '다른 기록' },
        h('a', { href: workPath(prev.slug, BASE), onclick: (e) => { e.preventDefault(); swap(prev.slug); } }, h('span', { class: 'label', text: 'Previous' }), h('b', { text: prev.title })),
        h('a', { href: workPath(next.slug, BASE), onclick: (e) => { e.preventDefault(); swap(next.slug); } }, h('span', { class: 'label', text: 'Next' }), h('b', { text: next.title }))),
    ));
    onMount?.(el);
  }

  function show({ instant }) {
    el.hidden = false;
    document.documentElement.classList.add('locked');
    setScene('work');
    anim?.kill();
    const r = Math.hypot(Math.max(origin.x, innerWidth - origin.x), Math.max(origin.y, innerHeight - origin.y));
    if (instant || reducedMotion) {
      gsap.set(el, { clipPath: 'none', opacity: 1 });
      getApp()?.stage.pause();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      anim = gsap.fromTo(el, { clipPath: `circle(0px at ${origin.x}px ${origin.y}px)`, opacity: 1 }, {
        clipPath: `circle(${r}px at ${origin.x}px ${origin.y}px)`, duration: 0.8, ease: 'expo.inOut',
        onComplete: () => { gsap.set(el, { clipPath: 'none' }); getApp()?.stage.pause(); resolve(); },
      });
      gsap.from(el.querySelectorAll('.work-hero > *, .work-bar'), { y: 40, opacity: 0, duration: 0.9, stagger: 0.06, delay: 0.35, ease: 'expo.out' });
    });
  }

  function open(slug, { from = null, instant = false, push = true } = {}) {
    const i = records.findIndex((r) => r.slug === slug);
    if (i < 0) return notFound();
    openSlug = slug;
    if (from) origin = from;
    render(records[i], i);
    el.scrollTop = 0;
    if (push) { history.pushState({ work: slug }, '', workPath(slug, BASE)); pushed = true; }
    document.title = `${records[i].title} — Portfolio`;
    getApp()?.audio.play('handTick');
    return show({ instant });
  }

  function swap(slug) {
    const i = records.findIndex((r) => r.slug === slug);
    openSlug = slug;
    history.replaceState({ work: slug }, '', workPath(slug, BASE));
    gsap.to(el, { opacity: 0, duration: 0.25, onComplete: () => { render(records[i], i); el.scrollTop = 0; gsap.to(el, { opacity: 1, duration: 0.4 }); } });
  }

  function notFound() {
    el.replaceChildren();
    el.insertAdjacentHTML('beforeend', notFoundMarkup(BASE));
    el.hidden = false;
    document.documentElement.classList.add('locked');
    setScene('work');
    gsap.set(el, { clipPath: 'none', opacity: 1 });
  }

  // fromPop: the browser already changed the URL.
  async function close({ fromPop = false } = {}) {
    if (!openSlug) return;
    if (!fromPop && pushed) { history.back(); return; } // popstate calls close again
    if (!fromPop) history.replaceState({}, '', BASE);
    pushed = false;
    const i = records.findIndex((r) => r.slug === openSlug);
    openSlug = null;
    document.title = 'Portfolio';
    const app = await getApp(true); // direct entry: wait for the 3D boot
    app.stage.resume();
    await app.journey.goToRecord(i, { instant: true });
    document.documentElement.classList.remove('locked');
    const cover = document.querySelector(`.record-layer[data-index="${i}"] .record-cover`)?.getBoundingClientRect();
    const to = cover ? { x: cover.left + cover.width / 2, y: cover.top + cover.height / 2 } : origin;
    const r = Math.hypot(Math.max(to.x, innerWidth - to.x), Math.max(to.y, innerHeight - to.y));
    if (reducedMotion) { el.hidden = true; return; }
    anim?.kill();
    anim = gsap.fromTo(el, { clipPath: `circle(${r}px at ${to.x}px ${to.y}px)` }, {
      clipPath: `circle(0px at ${to.x}px ${to.y}px)`, duration: 0.7, ease: 'expo.inOut',
      onComplete: () => { el.hidden = true; el.replaceChildren(); },
    });
  }

  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openSlug) close(); });

  return { open, close, notFound, get openSlug() { return openSlug; } };
}
