import { SYNTHS } from './synth.js';

// Sound engine. Nothing plays before unlock() (first user gesture, spec §5 ②).
// manifest: { name: (sampleRate) => Float32Array } — defaults to the procedural SYNTHS.
export function createAudio({ ctxFactory = () => new AudioContext() } = {}) {
  let ctx = null;
  let master = null;
  let manifest = {};
  const buffers = new Map();
  const lastPlay = new Map();
  const loops = new Map();
  const plays = new Map();

  const engine = {
    muted: false,
    unlocked: false,
    plays: (name) => plays.get(name) ?? 0,
    async load(m = SYNTHS) {
      manifest = m;
      if (ctx) build();
    },
    async unlock() {
      if (engine.unlocked) return;
      ctx = ctxFactory();
      master = ctx.createGain();
      master.gain.value = engine.muted ? 0 : 1;
      master.connect(ctx.destination);
      engine.unlocked = true;
      build();
      try { await ctx.resume?.(); } catch { /* autoplay policy: retried on next gesture */ }
    },
    play(name, { throttleMs = 0, volume = 1 } = {}) {
      if (!engine.unlocked) return false;
      const now = performance.now();
      if (throttleMs && now - (lastPlay.get(name) ?? -Infinity) < throttleMs) return false;
      lastPlay.set(name, now);
      plays.set(name, (plays.get(name) ?? 0) + 1);
      start(name, volume, false);
      return true;
    },
    loop(name, { volume = 1, fadeMs = 400 } = {}) {
      if (!engine.unlocked || loops.has(name)) return;
      const node = start(name, 0, true);
      if (!node) return;
      fade(node.gain, volume, fadeMs);
      loops.set(name, node);
    },
    stop(name, fadeMs = 300) {
      const node = loops.get(name);
      if (!node) return;
      loops.delete(name);
      fade(node.gain, 0, fadeMs);
      setTimeout(() => { try { node.src.stop(); } catch { /* already stopped */ } }, fadeMs + 50);
    },
    setMuted(v) {
      engine.muted = v;
      if (master) {
        master.gain.cancelScheduledValues?.(ctx.currentTime);
        master.gain.value = v ? 0 : 1;
      }
    },
  };

  function build() {
    for (const [name, gen] of Object.entries(manifest)) {
      if (buffers.has(name) || !ctx.createBuffer) continue;
      const data = gen(ctx.sampleRate);
      const b = ctx.createBuffer(1, data.length, ctx.sampleRate);
      b.copyToChannel(data, 0);
      buffers.set(name, b);
    }
  }

  function fade(gain, to, ms) {
    if (!gain.setTargetAtTime) { gain.value = to; return; }
    gain.setTargetAtTime(to, ctx.currentTime, Math.max(ms, 1) / 3000);
  }

  function start(name, volume, loop) {
    const b = buffers.get(name);
    if (!b) return null;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = b;
    src.loop = loop;
    gain.gain.value = volume;
    src.connect(gain).connect(master);
    src.start();
    return { src, gain: gain.gain };
  }

  return engine;
}
