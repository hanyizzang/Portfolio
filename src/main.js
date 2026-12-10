import './styles/tokens.css';
import './styles/base.css';
import './styles/layers.css';
import './styles/work.css';
import gsap from 'gsap';
import { setScene } from './state.js';
import { records, validateRecords } from './data/records.js';
import { profile } from './data/profile.js';
import { parseRoute } from './logic/router.js';
import { pickTier } from './logic/quality.js';
import { normalizeAngle } from './logic/clock.js';
import { SECTIONS } from './logic/journey.js';
import { createAudio } from './audio/audio.js';
import { mountMuteButton } from './ui/muteButton.js';
import { createWorkPage } from './ui/workPage.js';
import { createWorksAxis } from './ui/worksAxis.js';
import { mountLoupe } from './ui/loupe.js';
import { renderFallback, hasWebGL2 } from './ui/fallback.js';
import { mountNav, renderAbout, renderRecordLayer, renderContact, renderWorksList } from './ui/layers.js';

const BASE = import.meta.env.BASE_URL;
const q = new URLSearchParams(location.search);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch = matchMedia('(pointer: coarse)').matches;
const debug = q.has('debug') ? (window.__debug = { lidOpenCount: 0 }) : null;

const recordErrors = validateRecords(records);
if (recordErrors.length) console.error('[records]', recordErrors);

history.scrollRestoration = 'manual';
setScene('loading');
document.documentElement.classList.add('locked');

const audio = createAudio();
audio.load();

let app = null;
let appReady;
const appPromise = new Promise((r) => { appReady = r; });
const getApp = (wait = false) => (wait ? appPromise : app);

const work = createWorkPage({ records, getApp, reducedMotion });
const slugs = records.map((r) => r.slug);

if (!hasWebGL2()) {
  renderFallback(records, profile);
} else {
  start();
}

function start() {
  mountMuteButton(audio, { onGesture: () => audio.unlock() });
  mountLoupe();
  renderAbout(profile);
  const recordRoot = document.getElementById('record');
  // the detail page entry is on hold (2026-12-10): Next walks the records, the last one leads to Contact
  const n = records.length;
  // keep keyboard focus moving with the reader: the pressed button's layer folds away
  const focusRecord = (i) => document.querySelector(`.record-layer[data-index="${i}"] .record-next-btn`)?.focus({ preventScroll: true });
  const goRecord = (i) => app?.journey.goToRecord(i).then(() => focusRecord(i));
  const onNext = (i) => (i < n - 1 ? goRecord(i + 1) : app?.journey.goToLabel('back'));
  records.forEach((r, i) => recordRoot.append(renderRecordLayer(r, i, n, { onNext, nextTitle: records[i + 1]?.title ?? null })));
  renderContact(profile);
  renderWorksList(records, goRecord);

  window.addEventListener('popstate', () => {
    const route = parseRoute(location.pathname, BASE, slugs);
    if (route.name === 'work') work.open(route.slug, { push: false });
    else if (work.openSlug) work.close({ fromPop: true });
  });

  const route = parseRoute(location.pathname, BASE, slugs);
  if (route.name === 'notFound') {
    document.getElementById('loader').classList.add('done');
    work.notFound();
    return;
  }
  if (route.name === 'work') {
    // Shared link: show the page now, build the watch behind it (spec §5 ⑤).
    document.getElementById('loader').classList.add('done');
    work.open(route.slug, { instant: true, push: false });
    const idle = window.requestIdleCallback ?? ((cb) => setTimeout(cb, 200));
    idle(() => boot({ direct: true }));
    return;
  }
  boot({ direct: false });
}

async function boot({ direct }) {
  const [{ createStage }, { runLoader }, { runIntro, projectToScreen }, { startHero }, { createJourney }, { createHeadline }, { createEngraving }] = await Promise.all([
    import('./three/stage.js'),
    import('./scenes/loader.js'),
    import('./scenes/intro.js'),
    import('./scenes/hero.js'),
    import('./scenes/journey.js'),
    import('./three/headline.js'),
    import('./three/engraving.js'),
  ]);
  window.scrollTo(0, 0);
  const stage = createStage(document.getElementById('stage'), { useHdr: q.get('env') === 'hdr' });
  const forcedTier = q.get('tier');
  if (forcedTier === 'low') stage.setTier(pickTier({ dpr: devicePixelRatio, isTouch, avgFrameMs: 100 }));

  const rig = await runLoader({
    stage,
    slowload: Number(q.get('slowload')) || 0,
    url: `${BASE}models/watch.glb`,
    reducedMotion,
  });
  const lidState = { intro: 0, head: 0 };
  const headline = createHeadline(stage, rig, profile.headline);
  const engraving = await createEngraving(rig, profile, stage.renderer);

  let journey = null;
  const nav = mountNav({
    profile,
    records,
    sections: SECTIONS,
    goTo: (label) => journey.goToLabel(label),
    goToRecord: (i) => journey.goToRecord(i),
  });
  const axis = createWorksAxis(document.getElementById('works-axis'));
  journey = createJourney({ stage, rig, audio, records, headline, engraving, lidState, reducedMotion, nav, axis });

  const freeze = q.has('freeze') ? Number(q.get('freeze')) : null;
  let hero = null;
  // ① the watch hangs still; the swing starts once the lid has opened
  const startSwing = () => { hero = startHero({ stage, rig, freeze, reducedMotion, weight: () => journey.state.heroW }); app.hero = hero; };

  mountCopyEmail({ stage, engraving });
  mountRestart({ stage, journey, lidState });

  app = { stage, rig, audio, journey, hero: null };
  if (debug) {
    Object.assign(debug, {
      stage,
      rig,
      journey,
      engraving,
      lidOpen: () => rig.lidOpen,
      audioPlays: (name) => audio.plays(name),
      handAngles: () => {
        const a = rig.getHandAngles();
        return { hour: normalizeAngle(a.hour), minute: normalizeAngle(a.minute), second: normalizeAngle(a.second) };
      },
      pendulumTheta: () => hero?.theta() ?? 0,
      sampleHeadline: () => headline.sample(),
      handsVisible: () => rig.hands.hour.visible,
      avgFrameMs: null,
    });
    // a getter: Object.assign would freeze the value
    Object.defineProperty(debug, 'headlineMaskSize', { get: () => headline.maskSize });
  }

  if (direct) {
    lidState.intro = 1;
    lidState.head = 1;
    startSwing();
    journey.start();
    if (work.openSlug) { stage.pause(); setScene('work'); }
    appReady(app);
    return;
  }

  if (q.has('skipintro') && debug) {
    lidState.intro = 1;
    lidState.head = 1;
    await audio.unlock();
    audio.loop('tickLoop', { volume: 0.32 });
  } else {
    await runIntro({ stage, rig, audio, lidState, debug });
  }
  startSwing();
  document.documentElement.classList.remove('locked');
  journey.start();
  appReady(app);
  measureQuality(stage, forcedTier);
  void projectToScreen;
}

// Task 11: average frame time over the first 2 s of the hero picks the quality tier.
function measureQuality(stage, forced) {
  if (forced) return;
  let n = 0;
  let sum = 0;
  let skip = 20; // shader warm-up frames
  const done = { v: false };
  stage.onFrame((dt) => {
    if (done.v || stage.paused) return;
    if (skip-- > 0) return;
    sum += dt * 1000;
    n++;
    if (sum < 2000) return;
    done.v = true;
    const avgFrameMs = sum / n;
    if (debug) debug.avgFrameMs = avgFrameMs;
    const tier = pickTier({ dpr: devicePixelRatio, isTouch, avgFrameMs });
    if (tier.name !== stage.tier.name) stage.setTier(tier);
  });
}

function mountCopyEmail({ stage, engraving }) {
  const btn = document.createElement('button');
  btn.className = 'copy-email';
  btn.type = 'button';
  btn.setAttribute('aria-label', `이메일 복사: ${profile.email}`);
  document.getElementById('contact').append(btn);
  const toast = document.getElementById('toast');
  let timer = 0;
  btn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(profile.email); toast.textContent = 'Copied'; } catch { toast.textContent = profile.email; }
    app?.audio.play('handTick', { throttleMs: 200 });
    toast.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove('show'), 1500);
  });
  stage.onFrame(() => {
    if (document.body.dataset.scene !== 'back') return;
    const r = engraving.emailScreenRect(stage.camera, stage.size);
    btn.style.transform = `translate(${r.x - 10}px, ${r.y - 8}px)`;
    btn.style.width = `${r.width + 20}px`;
    btn.style.height = `${r.height + 16}px`;
  });
}

function mountRestart({ stage, journey, lidState }) {
  const btn = document.getElementById('restart');
  btn.hidden = false;
  btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 7a4.5 4.5 0 1 0 1.3-3.2M2.5 1.5v2.8h2.8" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>처음으로';
  btn.addEventListener('click', () => {
    const canvas = stage.renderer.domElement;
    gsap.timeline()
      .to(canvas, { '--fade': 0, duration: reducedMotion ? 0.01 : 0.45, ease: 'power2.in' })
      .add(() => {
        lidState.intro = 0;
        journey.goToLabel('hero', { instant: true });
        audio.play('lidOpen', { throttleMs: 400 });
      })
      .to(lidState, { intro: 1, duration: 0.6, ease: 'back.out(1.6)' })
      .to(canvas, { '--fade': 1, duration: 0.6, ease: 'power2.out' }, '<');
  });
}
