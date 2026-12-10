import { test, expect, beforeEach } from 'vitest';
import { createAudio } from '../../src/audio/audio.js';
import { SYNTHS } from '../../src/audio/synth.js';

let audio;
let fakeGain;
const param = () => ({ value: 1 });
const node = () => ({ connect: (n) => n, start() {}, stop() {}, gain: param() });

beforeEach(() => {
  fakeGain = null;
  audio = createAudio({
    ctxFactory: () => ({
      sampleRate: 8000,
      currentTime: 0,
      destination: {},
      resume: async () => {},
      createGain() { const g = node(); fakeGain ??= g; return g; },
      createBufferSource: node,
      createBuffer: (_c, len) => ({ length: len, copyToChannel() {} }),
    }),
  });
  audio.load();
});

test('play before unlock does nothing', () => expect(audio.play('crown')).toBe(false));

test('throttles repeated plays', async () => {
  await audio.unlock();
  expect(audio.play('handTick', { throttleMs: 80 })).toBe(true);
  expect(audio.play('handTick', { throttleMs: 80 })).toBe(false);
  expect(audio.plays('handTick')).toBe(1);
});

test('muted engine sets master gain to 0', async () => {
  await audio.unlock();
  audio.setMuted(true);
  expect(fakeGain.gain.value).toBe(0);
});

test('synths are finite and bounded', () => {
  for (const [name, gen] of Object.entries(SYNTHS)) {
    const d = gen(8000);
    expect(d.length, name).toBeGreaterThan(0);
    expect(d.every((v) => Number.isFinite(v) && Math.abs(v) <= 1), name).toBe(true);
  }
});
