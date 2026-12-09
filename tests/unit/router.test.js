import { test, expect } from 'vitest';
import { parseRoute, workPath } from '../../src/logic/router.js';

const slugs = ['package-design', 'web-ui-1'];
test.each([
  ['/Portfolio/', { name: 'home' }],
  ['/Portfolio', { name: 'home' }],
  ['/Portfolio/work/web-ui-1/', { name: 'work', slug: 'web-ui-1' }],
  ['/Portfolio/work/web-ui-1', { name: 'work', slug: 'web-ui-1' }],
  ['/Portfolio/work/nope/', { name: 'notFound' }],
  ['/Portfolio/zzz', { name: 'notFound' }],
])('%s', (p, r) => expect(parseRoute(p, '/Portfolio/', slugs)).toEqual(r));
test('workPath', () => expect(workPath('web-ui-1')).toBe('/Portfolio/work/web-ui-1/'));
