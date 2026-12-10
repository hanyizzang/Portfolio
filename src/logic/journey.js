// Master timeline layout (time units ≈ one viewport of scroll each).
// HOME = hero, ABOUT = about, WORKS = zoom + records, CONTACT = flip + back (+ end).
export const SECTIONS = [
  { id: 'home', label: 'Home', at: 'hero' },
  { id: 'about', label: 'About', at: 'about' },
  { id: 'works', label: 'Works', at: 'record-0' },
  { id: 'contact', label: 'Contact', at: 'back' },
];

export function buildLabels(n) {
  const L = { hero: 0, about: 1.2, zoom: 2.0 };
  L['record-0'] = 2.6;
  for (let i = 1; i < n; i++) L[`record-${i}`] = L['record-0'] + i * 1.1;
  const last = L[`record-${n - 1}`];
  L.flip = last + 0.9;
  L.back = last + 2.2;
  L.end = L.back + 1.3;
  return L;
}

export function sceneAt(t, L) {
  if (t < (L.hero + L.about) / 2) return 'hero';
  if (t < L.about + 0.45) return 'about';
  if (t < L['record-0'] - 0.25) return 'zoom';
  if (t < L.flip - 0.3) return 'record';
  if (t < L.back + 0.55) return 'back';
  return 'end';
}

export function recordAt(t, L) {
  if (sceneAt(t, L) !== 'record') return null;
  let best = 0;
  for (let i = 0; `record-${i}` in L; i++) if (Math.abs(L[`record-${i}`] - t) < Math.abs(L[`record-${best}`] - t)) best = i;
  return best;
}

const SECTION_OF = { hero: 'home', about: 'about', zoom: 'works', record: 'works', back: 'contact', end: 'contact' };
export const sectionAt = (t, L) => SECTION_OF[sceneAt(t, L)];
