const SILENCE = 0.0001;
const VOLUME = 0.35;

export function mountSound(button) {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  button.hidden = !AudioContext;
  let context;
  let output;
  let noiseBuffer;
  let engraving;
  let lastTick = -Infinity;
  let enabled = true;

  try { enabled = localStorage.getItem('portfolio-sound') !== 'off'; } catch {}
  button.setAttribute('aria-pressed', String(enabled));

  function unlock() {
    if (!enabled || !AudioContext) return;
    try {
      if (!context) {
        context = new AudioContext();
        output = context.createGain();
        output.gain.value = VOLUME;
        output.connect(context.destination);
        noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
        const samples = noiseBuffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      if (context.state !== 'running') return context.resume().catch(() => {});
    } catch {}
  }

  function envelope(source, at, duration, peak, attack, release = duration - attack) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(SILENCE, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + attack);
    gain.gain.setValueAtTime(peak, at + Math.max(attack, duration - release));
    gain.gain.exponentialRampToValueAtTime(SILENCE, at + duration);
    source.connect(gain).connect(output);
    return gain;
  }

  function noise(at, duration, peak, attack, from, to = from, q = 0.9, release) {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = duration > noiseBuffer.duration;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + duration);
    source.connect(filter);
    const gain = envelope(filter, at, duration, peak, attack, release);
    source.start(at);
    source.stop(at + duration);
    return { source, gain };
  }

  function chime(at, frequency, peak, duration) {
    const tone = context.createOscillator();
    tone.frequency.value = frequency;
    envelope(tone, at, duration, peak, 0.002);
    tone.start(at);
    tone.stop(at + duration);
  }

  const ready = () => enabled && context?.state === 'running' && !document.hidden;

  function stopEngraving() {
    if (!engraving) return;
    const { source, gain } = engraving;
    engraving = null;
    const at = context.currentTime;
    gain.gain.cancelScheduledValues(at);
    gain.gain.setTargetAtTime(SILENCE, at, 0.008);
    source.stop(at + 0.04);
  }

  button.addEventListener('click', () => {
    enabled = !enabled;
    button.setAttribute('aria-pressed', String(enabled));
    try { localStorage.setItem('portfolio-sound', enabled ? 'on' : 'off'); } catch {}
    if (enabled) unlock();
    else stopEngraving();
    output?.gain.setTargetAtTime(enabled ? VOLUME : 0, context.currentTime, 0.015);
  });
  for (const type of ['pointerup', 'keydown', 'click']) document.addEventListener(type, unlock, { capture: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopEngraving(); });

  return {
    async lid() {
      await unlock();
      if (!ready()) return;
      const t = context.currentTime + 0.01;
      noise(t, 0.085, 0.22, 0.003, 2700, 1400);
      noise(t + 0.09, 0.3, 0.16, 0.038, 1850, 750);
      chime(t + 0.14, 1180, 0.048, 0.23);
      chime(t + 0.14, 2030, 0.026, 0.14);
    },
    tick() {
      if (!ready()) return;
      const t = context.currentTime;
      if (t - lastTick < 0.075) return;
      lastTick = t;
      noise(t, 0.052, 0.15, 0.002, 3200, 1650);
      chime(t, 1450, 0.025, 0.042);
    },
    engrave(duration) {
      if (!ready() || duration <= 0) return;
      stopEngraving();
      engraving = noise(context.currentTime, duration, 0.06, 0.11, 2600, 1850, 1.7, 0.35);
      const { source } = engraving;
      source.onended = () => { if (engraving?.source === source) engraving = null; };
    },
    stopEngraving,
    transition() {
      if (!ready()) return;
      noise(context.currentTime, 0.4, 0.19, 0.095, 500, 1400, 0.5);
    },
  };
}
