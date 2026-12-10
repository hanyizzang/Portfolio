// Greedy wrap where line i may be at most maxWidth(i) wide (chords of a circle).
// Breaks at spaces; a single word wider than its line is split by characters.
export function wrapToChords(text, measure, maxWidth) {
  const words = text.split(/\s+/).filter(Boolean);
  const out = [];
  let cur = '';
  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word;
    if (measure(next) <= maxWidth(out.length)) { cur = next; continue; }
    if (cur) { out.push(cur); cur = ''; }
    if (measure(word) <= maxWidth(out.length)) { cur = word; continue; }
    for (const ch of word) {
      if (measure(cur + ch) > maxWidth(out.length) && cur) { out.push(cur); cur = ''; }
      cur += ch;
    }
  }
  if (cur) out.push(cur);
  return out;
}
