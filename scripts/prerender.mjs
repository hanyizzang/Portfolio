// `vite build` 뒤에 실행: 작업마다 정적 HTML을 하나씩 만들어(제목, 설명, OG) 공유 링크와 크롤러가
// 실제 메타데이터를 보게 하고, 404.html을 만든다 (GitHub Pages는 없는 경로에 404.html을 내보내고,
// 앱의 라우터가 그 주소를 다시 해석한다).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { works } from '../src/data/works.js';
import { profile } from '../src/data/profile.js';

const BASE = '/Portfolio/';
const html = readFileSync('dist/index.html', 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function withMeta(src, { title, description, image }) {
  const imageUrl = /^https?:/.test(image) ? image : `${BASE}${image}`;
  const og = image ? `\n    <meta property="og:image" content="${esc(imageUrl)}" />` : '';
  return src
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${esc(description)}" />`)
    .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${esc(title)}" />`)
    .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${esc(description)}" />${og}`);
}

const home = { title: `${profile.nameEn} — ${profile.roleEn}`, description: profile.description, image: works[0].cover.src };
writeFileSync('dist/index.html', withMeta(html, home));
writeFileSync('dist/404.html', withMeta(html, { ...home, title: `404 — ${profile.nameEn}` }));
for (const w of works) {
  mkdirSync(`dist/work/${w.slug}`, { recursive: true });
  // 작업 페이지는 진입 화면(밤) 없이 바로 열림
  writeFileSync(`dist/work/${w.slug}/index.html`, withMeta(html.replace(' class="is-gate"', ''), {
    title: `${w.title} — ${profile.nameEn}`,
    description: w.summary,
    image: w.cover.src,
  }));
}
console.log(`prerendered ${works.length} work pages + 404.html`);
