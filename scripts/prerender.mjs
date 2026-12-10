// After `vite build`: one static HTML per work (title, description, OG) so shared links
// and crawlers see real metadata, plus 404.html (the app itself routes it to the stopped watch).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { records } from '../src/data/records.js';
import { profile } from '../src/data/profile.js';

const BASE = '/Portfolio/';
const html = readFileSync('dist/index.html', 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function withMeta(src, { title, description, image }) {
  return src
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${esc(description)}" />`)
    .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${esc(title)}" />`)
    .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${esc(description)}" />`)
    .replace(/<meta property="og:image" content="[^"]*"\s*\/?>/, `<meta property="og:image" content="${esc(image)}" />`);
}

const home = { title: `${profile.name} — Portfolio`, description: profile.intro, image: `${BASE}og.jpg` };
writeFileSync('dist/index.html', withMeta(html, home));
writeFileSync('dist/404.html', withMeta(html, { ...home, title: `404 — ${profile.name}` }));
for (const r of records) {
  mkdirSync(`dist/work/${r.slug}`, { recursive: true });
  writeFileSync(`dist/work/${r.slug}/index.html`, withMeta(html, {
    title: `${r.title} — ${profile.name}`,
    description: r.summary,
    image: `${BASE}${r.cover.src}`,
  }));
}
console.log(`prerendered ${records.length} work pages + 404.html`);
