// Procedural watch sounds (self-made, CC0; from #8). Each generator returns a mono Float32Array at `sr`.
// ponytail: synthesized instead of recorded foley; swap for CC0 recordings via the same names if wanted.

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
}

// Resonant ping: sum of decaying partials (metal ring).
function ping(out, sr, at, partials, gain) {
  const start = Math.floor(at * sr);
  for (const [f, decay, amp] of partials) {
    const n = Math.min(out.length - start, Math.floor(decay * 6 * sr));
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      out[start + i] += Math.sin(2 * Math.PI * f * t) * Math.exp(-t / decay) * amp * gain;
    }
  }
}

// High-passed noise burst (the click transient).
function click(out, sr, at, decay, gain, seed, hp = 0.92) {
  const r = rng(seed);
  const start = Math.floor(at * sr);
  const n = Math.min(out.length - start, Math.floor(decay * 8 * sr));
  let prev = 0;
  let y = 0;
  for (let i = 0; i < n; i++) {
    const x = r() * Math.exp(-i / sr / decay);
    y = hp * (y + x - prev);
    prev = x;
    out[start + i] += y * gain;
  }
}

function thump(out, sr, at, f, decay, gain) {
  const start = Math.floor(at * sr);
  const n = Math.min(out.length - start, Math.floor(decay * 6 * sr));
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    out[start + i] += Math.sin(2 * Math.PI * f * t * (1 - t * 2)) * Math.exp(-t / decay) * gain;
  }
}

function normalize(out, peak) {
  let m = 0;
  for (const v of out) m = Math.max(m, Math.abs(v));
  if (m > 0) for (let i = 0; i < out.length; i++) out[i] *= peak / m;
  return out;
}

const buf = (sr, seconds) => new Float32Array(Math.ceil(sr * seconds));

function tick(out, sr, at, pitch, gain, seed) {
  click(out, sr, at, 0.0012, gain, seed);
  ping(out, sr, at, [[4200 * pitch, 0.006, 0.5], [6900 * pitch, 0.004, 0.35], [2600 * pitch, 0.01, 0.25]], gain * 0.6);
}

export const SYNTHS = {
  crown(sr) {
    const o = buf(sr, 0.25);
    tick(o, sr, 0, 0.8, 1, 1);
    tick(o, sr, 0.028, 1.1, 0.7, 2);
    return normalize(o, 0.8);
  },
  lidOpen(sr) {
    const o = buf(sr, 0.9);
    click(o, sr, 0, 0.002, 1, 3);
    thump(o, sr, 0, 140, 0.05, 0.6);
    // spring ring with slight detune shimmer
    ping(o, sr, 0.004, [[1760, 0.12, 0.35], [2950, 0.08, 0.25], [4410, 0.05, 0.18], [1773, 0.14, 0.2]], 1);
    click(o, sr, 0.16, 0.0015, 0.35, 4);
    return normalize(o, 0.85);
  },
  lidClose(sr) {
    const o = buf(sr, 0.6);
    thump(o, sr, 0, 110, 0.06, 0.9);
    click(o, sr, 0.002, 0.0025, 1, 5);
    ping(o, sr, 0.004, [[2100, 0.05, 0.3], [3500, 0.03, 0.2]], 1);
    click(o, sr, 0.045, 0.0012, 0.5, 6);
    return normalize(o, 0.85);
  },
  // 작업 휠 한 칸: 둥근 멈춤쇠 소리 (높은 금속성은 덜고 낮은 몸통을 살림)
  handTick(sr) {
    const o = buf(sr, 0.12);
    tick(o, sr, 0, 0.5, 0.6, 20);
    thump(o, sr, 0, 260, 0.014, 0.5);
    return normalize(o, 0.6);
  },
  // 다이얼 톱니 한 칸: 가운데 음역의 짧고 여린 '틱'. 시작을 1.5ms 정도 둥글려 하나하나 튀지 않고,
  // 빨리 사라져서 이어지면 한 줄의 '드르륵'처럼 섞임
  ratchet(sr) {
    const o = buf(sr, 0.06);
    const partials = [[2100, 0.013, 0.7], [3150, 0.007, 0.12], [1050, 0.01, 0.18]];
    for (let i = 0; i < o.length; i++) {
      const t = i / sr;
      const attack = 1 - Math.exp(-t / 0.0015);
      for (const [f, decay, amp] of partials) o[i] += Math.sin(2 * Math.PI * f * t) * Math.exp(-t / decay) * amp * attack;
    }
    return normalize(o, 0.5);
  },
  // Two seconds of graver scratches: band-limited noise in short strokes.
  engrave(sr) {
    const o = buf(sr, 2);
    const r = rng(30);
    let lp = 0;
    let hp = 0;
    let prev = 0;
    for (let i = 0; i < o.length; i++) {
      const t = i / sr;
      const stroke = Math.max(0, Math.sin(t * Math.PI * 7 + Math.sin(t * 3.1) * 2)) ** 3;
      const x = r();
      lp += (x - lp) * 0.35;
      hp = 0.97 * (hp + lp - prev);
      prev = lp;
      o[i] = hp * stroke * (0.6 + 0.4 * Math.sin(t * 90));
    }
    // fade the loop seam
    const f = Math.floor(sr * 0.02);
    for (let i = 0; i < f; i++) { o[i] *= i / f; o[o.length - 1 - i] *= i / f; }
    return normalize(o, 0.35);
  },
};
