export function parseRoute(pathname, base = '/Portfolio/', slugs = []) {
  const root = base.replace(/\/+$/, '');
  if (pathname !== root && !pathname.startsWith(root + '/')) return { name: 'notFound' };
  const rest = pathname.slice(root.length).replace(/^\/+|\/+$/g, '');
  if (rest === '') return { name: 'home' };
  const m = /^work\/([^/]+)$/.exec(rest);
  if (m && slugs.includes(m[1])) return { name: 'work', slug: m[1] };
  return { name: 'notFound' };
}

export function workPath(slug, base = '/Portfolio/') {
  return `${base.replace(/\/+$/, '')}/work/${slug}/`;
}
