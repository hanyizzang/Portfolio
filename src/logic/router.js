// 경로 → 화면. base는 import.meta.env.BASE_URL ('/Portfolio/' 등, 끝에 슬래시).
export function parseRoute(pathname, base, slugs) {
  const root = base.replace(/\/+$/, '');
  if (pathname !== root && !pathname.startsWith(`${root}/`)) return { name: 'notFound' };
  const rest = pathname.slice(root.length).replace(/index\.html$/, '').replace(/^\/+|\/+$/g, '');
  if (rest === '') return { name: 'home' };
  const m = rest.match(/^work\/([a-z0-9-]+)$/);
  if (m && slugs.includes(m[1])) return { name: 'work', slug: m[1] };
  return { name: 'notFound' };
}

export const workPath = (base, slug) => `${base}work/${slug}/`;
