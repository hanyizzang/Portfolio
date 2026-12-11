import { it, expect } from 'vitest';
import { SYNTHS } from '../../src/logic/synth.js';

it('모든 효과음이 비어 있지 않고 클리핑 없이 생성됨', () => {
  for (const [name, gen] of Object.entries(SYNTHS)) {
    const o = gen(8000);
    const peak = o.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(o.length, name).toBeGreaterThan(0);
    expect(Number.isFinite(peak) && peak > 0 && peak <= 1, name).toBe(true);
  }
});

it('바탕 째깍 루프는 1초에 한 번 (2초 버퍼, 똑·딱)', () => {
  expect(SYNTHS.ambient(8000).length).toBe(16000);
});
