// 방문자 이벤트 한 건을 Supabase `events` 테이블 행으로 만든다. 모르는 종류는 null.
export const EVENT_TYPES = ['view_work', 'copy_email', 'open_link'];

export function eventRow(type, { slug = null, label = null, referrer = '' } = {}) {
  if (!EVENT_TYPES.includes(type)) return null;
  let origin = null;
  // 경로·쿼리는 남기지 않고 어느 사이트에서 왔는지만
  try { origin = referrer ? new URL(referrer).origin : null; } catch { origin = null; }
  return { type, work_slug: slug, label, referrer: origin };
}
