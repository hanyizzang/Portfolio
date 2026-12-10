import { segmentEnds } from '../logic/axis.js';

const NS = 'http://www.w3.org/2000/svg';
const mk = (tag, attrs) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

// WORKS axis overlay: two lines that take over from the 3D hands, the centre pin, and the
// record's hour numeral at the top of the axis. update() only writes attributes (no layout).
export function createWorksAxis(svg) {
  const minute = mk('line', { class: 'wa-minute' });
  const hour = mk('line', { class: 'wa-hour' });
  const pinRing = mk('circle', { class: 'wa-pin-ring', r: 5 });
  const pin = mk('circle', { class: 'wa-pin', r: 1.5 });
  const numeral = mk('text', { class: 'wa-numeral', 'text-anchor': 'middle' });
  svg.append(minute, hour, pinRing, pin, numeral);
  const e = {};
  let lastOpacity = -1;

  const put = (line, s) => {
    segmentEnds(s, e);
    line.setAttribute('x1', e.x1); line.setAttribute('y1', e.y1);
    line.setAttribute('x2', e.x2); line.setAttribute('y2', e.y2);
  };

  return {
    // anchor: the formed minute segment (spin-free) — the numeral stays put while the lines turn.
    update(h, m, { opacity, width, tone, formed, anchor, numeralOpacity }) {
      if (opacity !== lastOpacity) { svg.style.opacity = String(opacity); lastOpacity = opacity; }
      svg.dataset.formed = String(formed && opacity >= 0.999);
      if (opacity <= 0) return;
      put(hour, h);
      put(minute, m);
      hour.setAttribute('stroke-width', width);
      minute.setAttribute('stroke-width', width);
      svg.style.setProperty('--wa-tone', tone.toFixed(3));
      for (const c of [pinRing, pin]) { c.setAttribute('cx', m.cx); c.setAttribute('cy', m.cy); }
      // numeral sits near the far end of the axis that points up (left on portrait)
      numeral.setAttribute('x', anchor.cx - Math.sin(anchor.angle) * (anchor.tail - 28));
      numeral.setAttribute('y', anchor.cy + Math.cos(anchor.angle) * (anchor.tail - 34));
      numeral.style.opacity = numeralOpacity.toFixed(3);
    },
    setNumeral(text) { numeral.textContent = text; },
  };
}
