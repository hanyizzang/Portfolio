-- 방문자 이벤트. Supabase 대시보드 SQL Editor에서 한 번 실행.
-- anon(브라우저)은 insert만 가능하고, 읽기는 대시보드(service 키)에서만.
create table if not exists public.events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  type text not null check (type in ('view_work', 'copy_email', 'open_link')),
  work_slug text check (char_length(work_slug) <= 64),
  label text check (char_length(label) <= 64),
  referrer text check (char_length(referrer) <= 200)
);

alter table public.events enable row level security;

drop policy if exists "anon insert events" on public.events;
create policy "anon insert events" on public.events
  for insert to anon with check (true);

-- RLS와 별개로 테이블 권한도 insert만
revoke all on public.events from anon;
grant insert on public.events to anon;
