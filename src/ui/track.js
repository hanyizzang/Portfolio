// 이벤트를 Supabase REST로 보낸다. 배포 빌드에서만, 실패해도 화면에는 영향 없음.
// anon(publishable) 키는 공개 전제 키. RLS가 events에 insert만 허용함.
import { eventRow } from '../logic/events.js';

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const ON = import.meta.env.PROD && URL_ && KEY;

export function track(type, data) {
  const row = eventRow(type, { ...data, referrer: document.referrer });
  if (!ON || !row) return;
  fetch(`${URL_}/rest/v1/events`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(row),
    keepalive: true, // 외부 링크로 떠나는 순간에도 전송
  }).catch(() => {});
}
