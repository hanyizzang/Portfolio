import { test, expect } from 'vitest';
import { loadMuted, saveMuted } from '../../src/logic/prefs.js';

const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
test('muted default false, persists', () => { const s = mem(); expect(loadMuted(s)).toBe(false); saveMuted(true, s); expect(loadMuted(s)).toBe(true); });
test('storage throwing -> default', () => expect(loadMuted({ getItem() { throw new Error(); } })).toBe(false));
