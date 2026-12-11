// 작업 커버를 Supabase Storage 공개 버킷 `covers`에 올린다 (같은 이름이면 덮어씀).
// 실행: node --env-file=.env.local scripts/upload-covers.mjs <커버 폴더>
// service 키는 이 스크립트에서만 읽고, 클라이언트 번들에는 넣지 않는다.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const dir = process.argv[2];
if (!url || !key || !dir) throw new Error('VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, <커버 폴더>가 필요합니다');

const BUCKET = 'covers';
// ponytail: 하루 캐시. 커버를 같은 이름으로 바꾸면 최대 하루 동안 이전 이미지가 보일 수 있음
const CACHE_SECONDS = '86400';
const auth = { apikey: key, Authorization: `Bearer ${key}` };

const made = await fetch(`${url}/storage/v1/bucket`, {
  method: 'POST',
  headers: { ...auth, 'Content-Type': 'application/json' },
  body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true, allowed_mime_types: ['image/webp'] }),
});
// 이미 있으면 409 또는 400(Duplicate)
if (!made.ok && ![400, 409].includes(made.status)) throw new Error(`bucket: ${made.status} ${await made.text()}`);

for (const name of readdirSync(dir).filter((f) => f.endsWith('-cover.webp'))) {
  const res = await fetch(`${url}/storage/v1/object/${BUCKET}/${name}`, {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'image/webp', 'Cache-Control': `max-age=${CACHE_SECONDS}`, 'x-upsert': 'true' },
    body: readFileSync(join(dir, name)),
  });
  if (!res.ok) throw new Error(`${name}: ${res.status} ${await res.text()}`);
  console.log(`uploaded ${name}`);
}
