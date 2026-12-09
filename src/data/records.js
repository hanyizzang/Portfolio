// cover/블록 src는 BASE_URL 기준 상대 경로 (UI에서 import.meta.env.BASE_URL을 붙임)
const rec = (slug, title, category, n) => ({
  slug,
  title,
  category,
  year: 2026,
  month: 1,
  summary: '임시 작업 설명입니다.',
  cover: { src: `records/placeholder-${n}.webp`, alt: `${title} 커버 이미지` },
  blocks: [
    { type: 'text', body: '임시 본문입니다.' },
    { type: 'image', src: `records/placeholder-${n}.webp`, alt: `${title} 이미지` },
  ],
});

export const records = [
  rec('package-design', '임시 패키지 디자인', '패키지 디자인', 1),
  rec('web-ui-1', '임시 웹 UI 1', '웹 UI/UX', 2),
  rec('web-ui-2', '임시 웹 UI 2', '웹 UI/UX', 3),
  rec('untitled', '임시 작업', '미정', 4),
];

const BLOCK_TYPES = ['image', 'video', 'link', 'text'];
const REQUIRED = ['slug', 'title', 'category', 'year', 'month', 'summary'];

export function validateRecords(list) {
  const errors = [];
  if (list.length < 3 || list.length > 4) errors.push('count must be 3 or 4');
  const seen = new Set();
  for (const r of list) {
    const id = r.slug ?? '(no slug)';
    for (const k of REQUIRED) if (r[k] === undefined || r[k] === '') errors.push(`${id}: missing ${k}`);
    if (typeof r.slug === 'string') {
      if (!/^[a-z0-9-]+$/.test(r.slug)) errors.push(`${id}: invalid slug`);
      if (seen.has(r.slug)) errors.push(`duplicate slug: ${r.slug}`);
      seen.add(r.slug);
    }
    if (!r.cover?.src || !r.cover?.alt) errors.push(`${id}: cover src/alt required`);
    for (const b of r.blocks ?? []) {
      if (!BLOCK_TYPES.includes(b.type)) errors.push(`${id}: invalid block type ${b.type}`);
    }
  }
  return errors;
}
