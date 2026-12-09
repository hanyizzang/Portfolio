import { setScene } from '../state.js';
import { workPath } from '../logic/router.js';
import { h, serial } from './layers.js';

const BASE = import.meta.env.BASE_URL;

// No WebGL2 (spec §10): still image of the watch plus a plain list of records.
export function renderFallback(records, profile) {
  document.getElementById('loader')?.remove();
  document.getElementById('stage')?.remove();
  const page = h('main', { class: 'fallback-page' },
    h('img', { class: 'fallback-hero', src: `${BASE}fallback.webp`, alt: '은색 회중시계', width: '600', height: '600' }),
    h('p', { class: 'label', text: profile.role }),
    h('h1', { class: 'fallback-name', text: profile.name }),
    h('p', { class: 'fallback-intro', text: profile.intro }),
    h('ol', { class: 'fallback' }, ...records.map((r, i) => h('li', {},
      h('a', { href: workPath(r.slug, BASE) }, h('span', { class: 'serial', text: serial(i) }), h('b', { text: r.title }), h('span', { class: 'label', text: r.category }))))),
    h('p', { class: 'fallback-contact', text: profile.email }),
  );
  document.getElementById('layers').replaceChildren(page);
  document.getElementById('layers').style.position = 'static';
  setScene('fallback');
}

export function hasWebGL2() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}
