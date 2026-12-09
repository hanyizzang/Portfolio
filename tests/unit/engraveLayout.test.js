import { test, expect } from 'vitest';
import { wrapToChords } from '../../src/logic/engraveLayout.js';

const measure = (t) => t.length * 10;

test('wraps at spaces within each line width', () => {
  expect(wrapToChords('aa bb cc dd', measure, () => 50)).toEqual(['aa bb', 'cc dd']);
});

test('narrower lines further down', () => {
  expect(wrapToChords('aaa bbb ccc', measure, (i) => (i === 0 ? 70 : 30))).toEqual(['aaa bbb', 'ccc']);
});

test('splits an over-long word by characters', () => {
  expect(wrapToChords('abcdefgh', measure, () => 30)).toEqual(['abc', 'def', 'gh']);
});
