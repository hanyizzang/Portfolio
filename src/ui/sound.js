import { SYNTHS } from '../logic/synth.js';
import { startMusic } from './music.js';

const SILENCE = 0.0001;
const VOLUME = 0.35;
const LID_GAIN = 1.5;

export function mountSound(button) {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  button.hidden = !AudioContext;
  let context;
  let output;
  let noiseBuffer;
  let engraving;
  const buffers = {};
  let lastTick = -Infinity;
  let lastRatchet = -Infinity;
  let enabled = true;

  const label = button.querySelector('[data-sound-label]');
  const render = () => {
    button.setAttribute('aria-pressed', String(enabled));
    label.textContent = enabled ? 'Sound on' : 'Sound off';
  };
  try { enabled = localStorage.getItem('portfolio-sound') !== 'off'; } catch {}
  render();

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
        for (const [name, gen] of Object.entries(SYNTHS)) {
          const data = gen(context.sampleRate);
          buffers[name] = context.createBuffer(1, data.length, context.sampleRate);
          buffers[name].copyToChannel(data, 0);
        }
        startMusic(context, output); // 첫 손짓(보통 용두 누르기) 뒤로 배경음이 천천히 들어옴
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
  }

  // 미리 합성해 둔 버퍼 재생. loop면 { source, gain }을 돌려줌
  function play(name, at, volume, loop = false) {
    const source = context.createBufferSource();
    source.buffer = buffers[name];
    source.loop = loop;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(output);
    source.start(at);
    return { source, gain };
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

  function toggle() {
    enabled = !enabled;
    render();
    try { localStorage.setItem('portfolio-sound', enabled ? 'on' : 'off'); } catch {}
    if (enabled) unlock();
    else stopEngraving();
    output?.gain.setTargetAtTime(enabled ? VOLUME : 0, context.currentTime, 0.015);
  }
  button.addEventListener('click', toggle);
  // M 키로도 켜고 끔 (입력 중일 땐 무시)
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'm' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (e.target.closest?.('input, textarea, [contenteditable]')) return;
    toggle();
  });
  for (const type of ['pointerup', 'keydown', 'click']) document.addEventListener(type, unlock, { capture: true });
  // 탭을 떠나면 소리를 멈춤
  document.addEventListener('visibilitychange', () => {
    if (!context) return;
    if (document.hidden) { stopEngraving(); context.suspend().catch(() => {}); } else if (enabled) context.resume().catch(() => {});
  });

  return {
    // 용두를 눌러 뚜껑이 튀어 열림: 딸깍 두 번 → 스프링 울림
    async lid() {
      await unlock();
      if (!ready()) return;
      const t = context.currentTime + 0.01;
      play('crown', t, 0.8 * LID_GAIN);
      play('lidOpen', t + 0.1, 0.85 * LID_GAIN);
    },
    // 끝에서 다시 열릴 때는 용두 소리 없이
    lidOpen() {
      if (ready()) play('lidOpen', context.currentTime, 0.6 * LID_GAIN);
    },
    lidClose() {
      if (ready()) play('lidClose', context.currentTime, 0.8 * LID_GAIN);
    },
    tick() {
      if (!ready()) return;
      const t = context.currentTime;
      if (t - lastTick < 0.12) return;
      lastTick = t;
      play('handTick', t, 0.3);
    },
    // 다이얼이 도는 동안 톱니마다 여린 '틱'. 한 프레임에 여러 칸을 넘으면 최대 2번까지
    // 70ms 간격으로 이어 울림(초당 14번 이하). 음높이는 아주 살짝만 흔듦
    ratchet(count = 1) {
      if (!ready()) return;
      const now = context.currentTime;
      for (let i = 0; i < Math.min(count, 2); i++) {
        const t = Math.max(now, lastRatchet + 0.07);
        if (t > now + 0.15) return;
        lastRatchet = t;
        // 세기를 조금씩 달리해 손으로 돌리는 느낌, 어느 한 칸도 도드라지지 않게
        play('ratchet', t, 0.8 + Math.random() * 0.3).source.playbackRate.value = 0.98 + Math.random() * 0.04;
      }
    },
    // 사각사각: 조각칼 긁는 소리를 duration 동안 반복, 끝에서 서서히 사라짐
    engrave(duration) {
      if (!ready() || duration <= 0) return;
      stopEngraving();
      const t = context.currentTime;
      engraving = play('engrave', t, SILENCE, true);
      const { source, gain } = engraving;
      gain.gain.setValueAtTime(SILENCE, t);
      gain.gain.exponentialRampToValueAtTime(0.9, t + 0.15);
      gain.gain.setValueAtTime(0.9, t + Math.max(0.15, duration - 0.4));
      gain.gain.exponentialRampToValueAtTime(SILENCE, t + duration);
      source.stop(t + duration + 0.02);
      source.onended = () => { if (engraving?.source === source) engraving = null; };
    },
    stopEngraving,
    transition() {
      if (!ready()) return;
      noise(context.currentTime, 0.4, 0.19, 0.095, 500, 1400, 0.5);
    },
  };
}
