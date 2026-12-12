// 커버는 Supabase Storage 공개 버킷(covers)에서 받음. 올리기: scripts/upload-covers.mjs
// Vite 번들에서는 import.meta.env, prerender(Node)에서는 process.env를 읽음.
const SUPABASE_URL = (import.meta.env ?? process.env).VITE_SUPABASE_URL;
const coverRoot = SUPABASE_URL ? `${SUPABASE_URL.replace(/\/+$/, '')}/storage/v1/object/public/covers` : 'project-art';
const cover = (slug, height, alt) => ({
  src: `${coverRoot}/${slug}-cover.webp`,
  w: 880,
  h: height,
  alt,
});

// WORK 목록과 상세 페이지의 다음 작업 순서.
export const works = [
  {
    slug: 'eon',
    title: 'EON',
    kind: '브랜드 · 웹사이트 · 3D · 모션 디자인',
    color: '#65438e',
    summary: '디지털 식물에서 향료를 추출해 나만의 향수를 만드는 미래형 퍼스널 향수 브랜드.',
    cover: cover('eon', 459, 'EON 홈페이지와 보라색 디지털 식물'),
  },
  {
    slug: 'naengcoachi',
    title: '냉코치',
    kind: 'UI/UX 디자인',
    color: '#b74500',
    summary: '청년 1인 가구를 위한 냉장고 재료 기반 맞춤 레시피 추천 서비스.',
    cover: cover('naengcoachi', 511, '주황색 배경 위 냉코치 앱 화면'),
  },
  {
    slug: 'sprap',
    title: 'SPRAP',
    kind: 'UI/UX · 웹사이트 · 마케팅 디자인',
    color: '#5c0cff',
    summary: '레슨 상품 탐색부터 예약과 결제까지 한곳에서 할 수 있는 스포츠 레슨 플랫폼.',
    cover: cover('sprap', 480, '노트북에 표시된 SPRAP 스키 레슨 플랫폼'),
  },
  {
    slug: 'diptyque',
    title: 'Diptyque X BLACKPINK',
    kind: '패키지 디자인',
    color: '#9b3d56',
    summary: 'BLACKPINK의 《DEADLINE》 발매를 기념하는 가상 딥티크 한정판 향수 패키지.',
    cover: cover('diptyque', 496, 'Diptyque X BLACKPINK 향수병과 분홍 리본 패키지'),
  },
  {
    slug: 'pokdak-pokdak',
    title: '폭닥폭닥',
    kind: '브랜드 · 캐릭터 · 패키지 디자인',
    color: '#76543f',
    summary: '다이어리와 감정 스티커로 일상의 마음을 기록하는 문구 브랜드.',
    cover: cover('pokdak-pokdak', 514, '폭닥폭닥 다이어리, 감정 스티커와 마스킹 테이프'),
  },
];

export const workBySlug = (slug) => works.find((w) => w.slug === slug) ?? null;
export const nextWork = (slug) => works[(works.findIndex((w) => w.slug === slug) + 1) % works.length];

const REQUIRED = ['slug', 'title', 'kind', 'color', 'summary', 'cover'];

export function validateWorks(list) {
  const errors = [];
  const seen = new Set();
  for (const work of list) {
    const id = work.slug ?? '(no slug)';
    for (const key of REQUIRED) {
      if (work[key] === undefined || work[key] === '') errors.push(`${id}: missing ${key}`);
    }
    if (typeof work.slug === 'string') {
      if (!/^[a-z0-9-]+$/.test(work.slug)) errors.push(`${id}: invalid slug`);
      if (seen.has(work.slug)) errors.push(`${id}: duplicate slug`);
      seen.add(work.slug);
    }
    const image = work.cover;
    if (!image?.src || !image?.alt || !image?.w || !image?.h) errors.push(`${id}: image needs src, alt, w, h`);
  }
  return errors;
}
