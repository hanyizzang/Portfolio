// 배경음: 밤공기처럼 낮게 깔리는 화음 패드 + 가끔 맑게 떨어지는 종소리. 전부 Web Audio로 실시간 합성.
// 화음은 8초마다 천천히 겹쳐 바뀌고(D장조 Ⅰ–ⅵ–Ⅳ–Ⅴ 계열), 종소리는 화음 음 중에서 고름.
const CHORDS = [
  [146.83, 220.0, 277.18, 329.63, 369.99], // Dmaj9
  [123.47, 185.0, 220.0, 277.18, 293.66], // Bm9
  [98.0, 146.83, 185.0, 246.94, 293.66], // Gmaj7
  [110.0, 164.81, 246.94, 293.66, 369.99], // A6sus
];
const HOLD = 8; // 화음 하나의 길이(초)
const FADE = 3.5; // 화음이 겹쳐 바뀌는 시간
const PAD = 0.07; // 패드 음 하나의 크기
const BELL = 0.14; // 종소리 크기
const LEVEL = 1.3; // 배경음 전체 크기 (효과음과 같은 주 음량 0.35를 한 번 더 거침)

export function startMusic(context, destination) {
  const bus = context.createGain();
  bus.gain.setValueAtTime(0.0001, context.currentTime);
  bus.gain.exponentialRampToValueAtTime(LEVEL, context.currentTime + 5); // 5초에 걸쳐 들어옴
  const tone = context.createBiquadFilter(); // 날카로운 고음을 덜어 부드럽게
  tone.type = 'lowpass';
  tone.frequency.value = 2400;
  bus.connect(tone).connect(destination);

  // 공간감: 3초 길이로 잦아드는 잡음을 잔향으로 사용
  const reverb = context.createConvolver();
  const len = context.sampleRate * 3;
  const ir = context.createBuffer(2, len, context.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  }
  reverb.buffer = ir;
  const wet = context.createGain();
  wet.gain.value = 0.6;
  reverb.connect(wet).connect(tone);

  function voice(freq, at, peak, attack, hold, release, detune = 0) {
    const osc = context.createOscillator();
    osc.frequency.value = freq;
    osc.detune.value = detune;
    const g = context.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack);
    g.gain.setValueAtTime(peak, at + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release);
    osc.connect(g);
    g.connect(bus);
    g.connect(reverb);
    osc.start(at);
    osc.stop(at + attack + hold + release + 0.05);
  }

  function chord(notes, at) {
    // 패드: 음마다 살짝 어긋난 사인파 두 개가 천천히 맥놀이. 노트북 스피커에서도 들리게 한 옥타브 위,
    // 맨 아래 음만 원래 높이로 받침
    notes.forEach((f, n) => {
      const pitch = n === 0 ? f : f * 2;
      voice(pitch, at, PAD, FADE, HOLD - FADE, FADE + 1, -4);
      voice(pitch, at, PAD, FADE, HOLD - FADE, FADE + 1, 4);
    });
    // 종소리: 화음당 1~2번, 한 옥타브 위에서 짧게 울리고 잔향으로 사라짐
    const bells = 1 + (Math.random() < 0.5);
    for (let i = 0; i < bells; i++) {
      const f = notes[1 + Math.floor(Math.random() * (notes.length - 1))] * 2;
      const t = at + 1.5 + Math.random() * (HOLD - 3);
      voice(f, t, BELL, 0.01, 0, 2.6);
      voice(f * 2.01, t, BELL * 0.2, 0.01, 0, 1.2); // 맑은 배음
    }
  }

  // 화음을 한 박자 앞서 예약. 소리가 멈춘 동안(탭 숨김)엔 쌓이지 않게 건너뜀
  let i = 0;
  let next = context.currentTime + 0.1;
  function schedule() {
    if (context.state === 'running') {
      while (next < context.currentTime + HOLD) {
        chord(CHORDS[i++ % CHORDS.length], next);
        next += HOLD;
      }
    } else next = Math.max(next, context.currentTime + 0.1);
    setTimeout(schedule, 2000);
  }
  schedule();
}
