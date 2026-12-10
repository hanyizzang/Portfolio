import { hourSlots } from '../logic/clock.js';

const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const BASE = import.meta.env.BASE_URL;
export const roman = (h) => ROMAN[h % 12 === 0 ? 12 : h % 12];
export const serial = (i) => `No. ${String(i + 1).padStart(3, '0')}`;

const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  el.append(...kids.filter(Boolean));
  return el;
};
export { h };

// HOME / ABOUT / WORKS / CONTACT + the dial navigation for records.
export function mountNav({ profile, records, sections, goTo, goToRecord }) {
  const brand = document.querySelector('.nav-brand');
  brand.append(h('b', { text: profile.name }), h('span', { text: profile.role }));
  brand.addEventListener('click', (e) => { e.preventDefault(); goTo('hero'); });

  const wrap = document.querySelector('.nav-sections');
  const numerals = ['I', 'II', 'III', 'IV'];
  const links = sections.map((s, i) => {
    const b = h('button', { class: 'nav-link', type: 'button', 'data-section': s.id, onclick: () => goTo(s.at) },
      h('sup', { text: numerals[i] }), s.label);
    wrap.append(b);
    return b;
  });

  // Dial nav: a numeral at each record's hour, a hand pointing at the current one.
  const dial = document.querySelector('.dial-nav');
  dial.hidden = false;
  const slots = hourSlots(records.length);
  const size = dial.getBoundingClientRect().width || 52;
  const c = 26;
  dial.innerHTML = `<svg viewBox="0 0 52 52" aria-hidden="true"><circle class="dn-ring" cx="26" cy="26" r="25"/>${
    Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `<line class="dn-tick" x1="${c + Math.sin(a) * 22}" y1="${c - Math.cos(a) * 22}" x2="${c + Math.sin(a) * 25}" y2="${c - Math.cos(a) * 25}"/>`; }).join('')
  }<line class="dn-hand" x1="26" y1="26" x2="26" y2="12"/></svg>`;
  const hand = dial.querySelector('.dn-hand');
  const btns = records.map((r, i) => {
    const a = (slots[i] / 12) * Math.PI * 2;
    const b = h('button', { type: 'button', 'aria-label': r.title, title: r.title, text: roman(slots[i]), onclick: () => goToRecord(i) });
    b.style.left = `${50 + Math.sin(a) * 30}%`;
    b.style.top = `${50 - Math.cos(a) * 30}%`;
    dial.append(b);
    return b;
  });
  void size;

  return {
    setSection(id) { links.forEach((l) => l.setAttribute('aria-current', String(l.dataset.section === id))); },
    setRecord(i) {
      btns.forEach((b, j) => b.setAttribute('aria-current', String(j === i)));
      if (i !== null && i !== undefined) hand.style.transform = `rotate(${(slots[i] / 12) * 360}deg)`;
    },
  };
}

export function renderAbout(profile) {
  const a = profile.about;
  const el = document.getElementById('about');
  el.append(h('div', { class: 'about-inner' },
    h('p', { class: 'label' }, h('span', { class: 'serial', text: 'No. 000' }), 'About'),
    h('h2', { id: 'about-title', text: a.lead }),
    h('p', { class: 'about-name' }, `${profile.nameEn} — ${profile.role}`),
    h('div', { class: 'rule-ornate', 'aria-hidden': 'true' }, h('hr', { class: 'rule' }), h('i', { class: 'ornament fleuron', 'aria-hidden': 'true' }), h('hr', { class: 'rule' })),
    ...a.body.map((t) => h('p', { class: 'body', text: t })),
    h('ul', { class: 'about-disciplines', 'aria-label': '분야' }, ...a.disciplines.map((d) => h('li', { text: d }))),
    h('dl', { class: 'about-facts' }, ...a.facts.map((f) => h('div', {}, h('dt', { text: f.k }), h('dd', { text: f.v })))),
  ));
  return el;
}

// One 2D layer per record, split by the WORKS axis: cover left, text right
// (docs/superpowers/specs/2026-12-10-work-layout-design.md). Text lines sit in masks for the reveal.
const line = (tag, attrs, text) => h(tag, attrs, h('span', { class: 'line' }, h('span', { class: 'line-in', text })));
const pad2 = (n) => String(n).padStart(2, '0');

// nextTitle: the following record's title, or null on the last record (then Next leads to Contact).
export function renderRecordLayer(record, index, total, { onNext, nextTitle }) {
  return h('article', { class: 'record-layer', 'data-index': String(index), 'aria-labelledby': `rec-${index}` },
    h('figure', { class: 'record-cover' },
      h('div', { class: 'record-cover-panel' },
        h('img', { src: `${BASE}${record.cover.src}`, alt: record.cover.alt, decoding: 'async', 'data-loupe': '' })),
      h('figcaption', { class: 'record-fig', text: `Fig. ${pad2(index + 1)} — Cover` })),
    h('div', { class: 'record-text' },
      line('p', { class: 'record-label' }, `${serial(index)} — ${record.category.toUpperCase()}`),
      line('h2', { class: 'record-title', id: `rec-${index}` }, record.title),
      h('i', { class: 'record-rule', 'aria-hidden': 'true' }),
      line('p', { class: 'record-summary' }, record.summary),
      h('dl', { class: 'record-meta' },
        h('div', {}, line('dt', {}, 'Year'), line('dd', {}, `${record.year}.${pad2(record.month)}`)),
        h('div', {}, line('dt', {}, 'Field'), line('dd', {}, record.category)))),
    h('div', { class: 'record-next' },
      h('span', { class: 'record-count', text: `${pad2(index + 1)} / ${pad2(total)}` }),
      h('button', { class: 'record-next-btn', type: 'button', onclick: () => onNext(index) },
        h('span', { class: 'record-next-row' }, h('span', { class: 'label', text: nextTitle ? 'Next' : 'Contact' }), h('i', { 'aria-hidden': 'true' })),
        nextTitle ? h('b', { text: nextTitle }) : null)),
  );
}

export function renderContact(profile) {
  const el = document.getElementById('contact');
  el.append(
    h('div', { class: 'contact-caption' },
      h('i', { class: 'ornament fleuron', 'aria-hidden': 'true' }),
      h('span', { class: 'label', text: 'Contact' }),
      h('p', { text: 'Engraved on the back, for whoever turns it over.' })),
    h('div', { class: 'contact-links' },
      ...profile.links.map((l) => h('a', { href: l.href, target: '_blank', rel: 'noopener', text: `${l.label} ↗` }))),
    h('address', { class: 'visually-hidden' },
      h('p', { text: profile.name }), h('p', { text: profile.intro }),
      h('a', { href: `mailto:${profile.email}`, text: profile.email }),
      ...profile.links.map((l) => h('a', { href: l.href, text: l.label }))),
  );
  return el;
}

// Hidden list of all records: skip-link target and screen-reader/keyboard shortcut.
export function renderWorksList(records, onGo) {
  const nav = h('nav', { id: 'works-list', class: 'visually-hidden', 'aria-label': '기록 목록' },
    h('ul', {}, ...records.map((r) => h('li', {}, h('a', {
      href: `${BASE}work/${r.slug}/`,
      onclick: (e) => { e.preventDefault(); onGo(records.indexOf(r)); },
      text: r.title,
    })))));
  document.getElementById('layers').append(nav);
}
