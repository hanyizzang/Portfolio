import { loadMuted, saveMuted } from '../logic/prefs.js';

// Fixed sound toggle + M key. Persists in localStorage. onFirstUnmute lets a direct
// work-page entry unlock audio from this gesture (spec §5 ⑤).
export function mountMuteButton(audio, { onGesture } = {}) {
  const btn = document.getElementById('mute');
  const label = btn.querySelector('.mute-label');
  const render = () => {
    btn.setAttribute('aria-pressed', String(audio.muted));
    btn.setAttribute('aria-label', audio.muted ? '소리 켜기' : '소리 끄기');
    label.textContent = audio.muted ? 'Sound off' : 'Sound on';
  };
  const toggle = () => {
    audio.setMuted(!audio.muted);
    saveMuted(audio.muted);
    render();
    onGesture?.();
  };
  audio.setMuted(loadMuted());
  render();
  btn.addEventListener('click', toggle);
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'm' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest?.('input, textarea, [contenteditable]')) return;
    toggle();
  });
}
