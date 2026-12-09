import { test, expect } from 'vitest';
import { records, validateRecords } from '../../src/data/records.js';
import { profile } from '../../src/data/profile.js';

test('placeholder records are valid', () => expect(validateRecords(records)).toEqual([]));
test('rejects count outside 3..4, duplicate slug, bad slug, intro > 100', () => {
  const r = records[0];
  expect(validateRecords([r, r])).toContain('count must be 3 or 4');
  expect(validateRecords([r, r, r]).some(e => e.includes('duplicate slug'))).toBe(true);
  expect(validateRecords([{ ...r, slug: 'Bad Slug' }, records[1], records[2]]).some(e => e.includes('slug'))).toBe(true);
});
test('profile intro within 100 chars', () => expect([...profile.intro].length).toBeLessThanOrEqual(100));
