import '@fontsource-variable/instrument-sans/wght.css';
import '@fontsource-variable/bodoni-moda/opsz.css';
import '@fontsource-variable/bodoni-moda/opsz-italic.css';
import '@fontsource-variable/noto-sans-kr';
import '@fontsource/space-mono/latin-700.css';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/home.css';
import './styles/case.css';
import gsap from 'gsap';
import Lenis from 'lenis';
import { profile } from './data/profile.js';
import { works, workBySlug, nextWork, validateWorks } from './data/works.js';
import { parseRoute, workPath } from './logic/router.js';
import { secondsOfDay, formatClock } from './logic/clock.js';
import { CONTACT, posesFor, clamp01, contactPhase } from './logic/poses.js';
import { renderNav, renderHome, renderCase, renderLost } from './ui/render.js';
import { mountDial } from './ui/dial.js';
import { mountWheel } from './ui/wheel.js';
import { mountPull } from './ui/pull.js';
import { mountProjectMotion } from './ui/project-motion.js';
import { mountSound } from './ui/sound.js';
import { track } from './ui/track.js';

const BASE = import.meta.env.BASE_URL;
const html = document.documentElement;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const debug = new URLSearchParams(location.search).has('debug') ? (window.__debug = {}) : null;

const errors = validateWorks(works);
if (errors.length) console.error('[works]', errors);

history.scrollRestoration = 'manual';
// Keep the cursor on the page when selected text, links, or images are dragged.
document.addEventListener('dragstart', (event) => event.preventDefault());

const slugs = works.map((w) => w.slug);
const homeEl = $('#home');
const caseEl = $('#case');
// 건너뛰기 링크: 상세 화면에서는 숨은 #works 대신 본문(#case)으로
const skipEl = $('.skip-link');
const curtain = $('#curtain');
const dialEl = $('#dial');
const homeTitle = `${profile.nameEn} — ${profile.roleEn}`;
const viewport = () => ({ w: html.clientWidth, h: window.innerHeight });

$('#nav').innerHTML = renderNav(profile);
homeEl.innerHTML = renderHome(profile, works);
const sound = mountSound($('[data-sound]'));
mountPull($('[data-sound]'));

// ── 부드러운 스크롤 ──
const lenis = reducedMotion ? null : new Lenis({ autoRaf: true, lerp: 0.11 });
const scrollTo = (target, immediate = false) => {
  if (lenis) lenis.scrollTo(target, { immediate, force: true });
  else if (typeof target === 'number') window.scrollTo(0, target);
  else target.scrollIntoView();
};

// ── 다이얼: 화면 테두리 눈금과 초침. 시계가 준비되기 전에는 히어로 자리 기준으로 그려 둠 ──
const dial = mountDial(dialEl);
const heroEl = $('#hero');
const loadEl = $('#hero-load');
const loadText = $('[data-load-text]', loadEl);
const loadMarks = $$('.load-marks path', loadEl);
const loadHand = $('.load-hand', loadEl);
const fallbackTime = $('[data-fallback-time]', heroEl);

function placeIdle() {
  const { w, h } = viewport();
  const p = posesFor(w / h).hero;
  // 대체 시각과 진입 포커스가 시계 자리를 기준으로 놓임
  heroEl.style.setProperty('--wx', p.cx);
  heroEl.style.setProperty('--wy', p.cy);
  heroEl.style.setProperty('--wr', p.r);
}

// 불러오기 진행: 바늘과 눈금은 같은 진행률 사용
const load = { v: 0 };
const LOAD_SETUP_SHARE = 0.10;
const LOAD_MODEL_END = 0.92;
function showLoad() {
  dial.setProgress(load.v);
  const n = Math.round(load.v * 100);
  const filled = Math.floor(load.v * loadMarks.length);
  loadHand.setAttribute('transform', `rotate(${(load.v * 360).toFixed(2)})`);
  loadMarks.forEach((mark, i) => mark.classList.toggle('is-filled', i < filled));
  loadEl.setAttribute('aria-valuenow', n);
  loadText.textContent = String(n).padStart(2, '0');
}
function setLoad(p) {
  if (reducedMotion) { load.v = p; showLoad(); return Promise.resolve(); }
  return gsap.to(load, { v: p, duration: 0.6, ease: 'power2.out', overwrite: true, onUpdate: showLoad }).then();
}

function updateFallbackTime() {
  const sec = secondsOfDay(Date.now(), profile.utcOffset);
  const time = formatClock(sec, false);
  if (fallbackTime.textContent !== time) fallbackTime.textContent = time;
}

// ── 시계 (WebGL은 홈이 처음 보일 때 불러옴) ──
let watch = null; // { stage, director }
let watchBoot = null;

function hasWebGL2() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

function ensureWatch() {
  watchBoot ??= bootWatch().catch((err) => {
    console.warn('[watch] unavailable:', err.message);
    // 시계 없이: 눈금은 그대로 두고 시계 자리에 지금 시각을 보여 줌
    html.classList.add('no-watch');
    gsap.killTweensOf(load);
    load.v = 1;
    showLoad();
    updateFallbackTime();
    setInterval(updateFallbackTime, 1000);
    enter();
  });
  return watchBoot;
}

async function bootWatch() {
  if (!hasWebGL2()) throw new Error('WebGL2 not supported');
  // 준비 모듈을 읽는 동안에도 같은 바늘과 눈금으로 진행 표시
  if (html.classList.contains('is-gate') && !reducedMotion) setLoad(LOAD_SETUP_SHARE);
  const [{ createStage }, { loadWatch, createWatchRig }, { createDirector }, { createEngraving }] = await Promise.all([
    import('./three/stage.js'),
    import('./three/watch.js'),
    import('./three/director.js'),
    import('./three/engraving.js'),
  ]);
  const stage = createStage($('#stage'));
  const root = await loadWatch(`${BASE}models/watch.glb`, stage.renderer,
    (p) => setLoad(LOAD_SETUP_SHARE + p * (LOAD_MODEL_END - LOAD_SETUP_SHARE)));
  const director = createDirector({
    stage,
    rig: createWatchRig(root),
    utcOffset: profile.utcOffset,
    reducedMotion,
    getScroll: () => window.scrollY,
  });
  director.measure();
  engraving = await createEngraving(director.rig, profile, stage.renderer);
  await stage.renderer.compileAsync(stage.scene, stage.camera); // 첫 프레임 끊김 방지
  await setLoad(1);
  watch = { stage, director };
  if (debug) Object.assign(debug, watch, { dial, wheel });
  const rect = {};
  let hitKey = '';
  const overEl = $('[data-over]');
  let titleLeft = 0;
  let titleTop = 0;
  const titleSize = new ResizeObserver(() => {
    const box = overEl.getBoundingClientRect();
    titleLeft = box.left;
    titleTop = box.top + window.scrollY;
  });
  titleSize.observe(overEl);
  let headlineReady = false;
  // 뚜껑 소리: 처음 열림은 용두 소리가 맡고, 이후 연락처 끝에서 닫히고 다시 열릴 때만 냄
  let lidState = 'start'; // 'start' | 'open' | 'closed'
  stage.onFrame(() => {
    if (director.lid > 0.8 && lidState !== 'open') {
      if (lidState === 'closed') sound.lidOpen();
      lidState = 'open';
    } else if (director.lid < 0.2 && lidState === 'open') {
      lidState = 'closed';
      sound.lidClose();
    }
    if (!headlineReady && entered && director.lid >= 0.72) {
      headlineReady = true;
      heroEl.classList.add('is-revealed');
    }
    // HOME: 시계 원 안쪽에서는 밝은 문구를 지우고 비치는 검정 문구만 보이게
    const scrollY = window.scrollY;
    if (scrollY < window.innerHeight) {
      const s = director.screen;
      // 밤 배경의 남빛이 시계 뒤를 따라다님
      document.body.style.setProperty('--gx', `${s.hx.toFixed(1)}px`);
      document.body.style.setProperty('--gy', `${s.hy.toFixed(1)}px`);
      document.body.style.setProperty('--gr', `${(s.r * 1.37).toFixed(1)}px`);
      if (headlineReady) {
        heroEl.style.setProperty('--or', `${s.r.toFixed(1)}px`);
        heroEl.style.setProperty('--ox', `${(s.hx - titleLeft).toFixed(1)}px`);
        heroEl.style.setProperty('--oy', `${(s.hy - titleTop + scrollY).toFixed(1)}px`);
      }
    }
    // 새겨진 이메일 위에 복사 버튼을 맞춰 둠
    if (phase !== 'back') return;
    engraving.emailScreenRect(stage.camera, stage.size, rect);
    const key = `${Math.round(rect.x)},${Math.round(rect.y)},${Math.round(rect.width)},${Math.round(rect.height)}`;
    if (key === hitKey) return;
    hitKey = key;
    hitEl.style.transform = `translate(${Math.round(rect.x)}px, ${Math.round(rect.y)}px)`;
    hitEl.style.width = `${Math.round(rect.width)}px`;
    hitEl.style.height = `${Math.round(rect.height)}px`;
  });
  if (view !== 'home') stage.pause();

  html.classList.add('watch-ready');
  syncReveal();
  // 처음 화면이면 용두를 누를 때까지 기다리고, 아니면 바로 들어감
  if (html.classList.contains('is-gate')) {
    director.setWaiting(true);
    gateBtn.disabled = false;
  } else {
    enter();
  }
}

// ── 진입: 밤 속에 뚜껑이 닫힌 시계. 용두를 누르면 뚜껑이 열리고 날이 밝음 ──
const gateBtn = $('[data-gate]');
let entered = false;
function enter() {
  if (entered) return;
  entered = true;
  html.classList.remove('is-gate');
  lenis?.start();
  if (!watch) {
    heroEl.classList.add('is-revealed');
    return;
  }
  const { director } = watch;
  const { intro } = director;
  director.setWaiting(false);
  if (reducedMotion) { Object.assign(intro, { lid: 1, push: 1, hands: 1 }); return; }
  // 용두가 눌렸다 올라오면서 뚜껑이 튀어 열리고, 바늘이 지금 시각으로 돌아감
  const crown = director.rig.crown.position;
  const y = crown.y;
  gsap.timeline().to(crown, { y: y - 0.0006, duration: 0.09, ease: 'power2.in' }).to(crown, { y, duration: 0.18, ease: 'power2.out' });
  gsap.set(intro, { lid: 1, delay: 0.1 });
  gsap.to(intro, { push: 1, duration: 2.2, ease: 'expo.out', delay: 0.1 });
  gsap.to(intro, { hands: 1, duration: 2, ease: 'power3.inOut', delay: 0.3 });
}
gateBtn.disabled = true;
gateBtn.addEventListener('click', () => {
  sound.lid();
  enter();
});

// ── 연락처: 뒷면에 이름이 새겨짐 ──
const contactEl = $('#contact');
const hitEl = $('.contact-hit');
const reveal = { v: 0 };
let engraving = null;
let contactTop = 0;
let phase = null;
function syncReveal() {
  if (!engraving) return;
  const show = () => engraving.setReveal(reveal.v);
  if (phase === 'back' && reveal.v < 1) {
    const duration = reducedMotion ? 0 : 2.8;
    gsap.to(reveal, { v: 1, duration, ease: 'none', delay: 0.25, overwrite: true, onStart: () => sound.engrave(duration), onUpdate: show });
  } else if (phase === null) {
    gsap.killTweensOf(reveal);
    sound.stopEngraving();
    reveal.v = 0;
    show();
  }
}
function updateContact() {
  const height = window.innerHeight;
  let y = window.scrollY;
  // 각인이 끝날 때까지 시계가 뒷면 자세에 머무는 마지막 위치에서 정지
  const holdAt = Math.floor(contactTop + height * CONTACT.hold);
  if (y > holdAt && reveal.v < 1 && !reducedMotion && !html.classList.contains('no-watch')) {
    scrollTo(holdAt, true);
    y = holdAt;
  }
  const next = contactPhase(y, contactTop, height);
  if (next === phase) return;
  phase = next;
  contactEl.dataset.phase = next ?? '';
  syncReveal();
}
function measure() {
  wheel.measure();
  contactTop = contactEl.getBoundingClientRect().top + window.scrollY;
}
$('[data-restart]').addEventListener('click', () => scrollTo(0));

// ── 작업 휠 ──
const wheel = mountWheel($('#works'), works, { scrollTo, onTick: sound.tick, onDetent: sound.ratchet });

function onScroll() {
  if (view !== 'home') return;
  wheel.update();
  updateContact();
}
window.addEventListener('scroll', onScroll, { passive: true });

// 레이아웃이 바뀌면(리사이즈, 글꼴 로드) 스크롤 구간을 다시 잼
let measureTimer = 0;
function remeasure() {
  clearTimeout(measureTimer);
  measureTimer = setTimeout(() => {
    placeIdle();
    if (view !== 'home') return;
    // 작업 휠을 보던 중이면 크기가 바뀐 뒤에도 같은 작업에 머무름
    const inWorks = $('#works').classList.contains('is-pinned');
    const keep = wheel.active;
    measure();
    if (inWorks && keep >= 0) wheel.goTo(keep, true);
    onScroll();
    watch?.director.measure();
  }, 120);
}
new ResizeObserver(remeasure).observe(homeEl);
window.addEventListener('resize', remeasure);

// ── 화면 전환 ──
let view = null; // 'home' | 'case'
let homeScroll = null;
let busy = false;
let pendingHistory = false;
let projectTransition = null;
let clearProjectMotion = null;

function showHome({ section = null, restore = false, workIndex = null } = {}) {
  clearProjectMotion?.();
  clearProjectMotion = null;
  caseEl.hidden = true;
  caseEl.innerHTML = '';
  homeEl.hidden = false;
  html.classList.remove('in-case');
  skipEl.href = '#works';
  skipEl.textContent = '작업 목록으로 건너뛰기';
  view = 'home';
  document.title = homeTitle;
  measure();
  const el = section && document.getElementById(section);
  if (workIndex === null) scrollTo(el ? el : restore ? (homeScroll ?? 0) : 0, true);
  else wheel.goTo(workIndex, true);
  placeIdle();
  onScroll();
  ensureWatch().then(() => {
    if (view !== 'home' || !watch) return;
    watch.stage.resume();
    watch.director.measure();
  });
}

function showCase(route) {
  clearProjectMotion?.();
  if (view === 'home') homeScroll = window.scrollY;
  const work = route.name === 'work' ? workBySlug(route.slug) : null;
  const next = work && nextWork(work.slug);
  caseEl.innerHTML = work ? renderCase(work, next, works.indexOf(next)) : renderLost();
  homeEl.hidden = true;
  caseEl.hidden = false;
  html.classList.add('in-case');
  skipEl.href = '#case';
  skipEl.textContent = '본문으로 건너뛰기';
  view = 'case';
  document.title = work ? `${work.title} — ${profile.nameEn}` : `404 — ${profile.nameEn}`;
  watch?.stage.pause();
  dialEl.classList.remove('is-away');
  placeIdle();
  scrollTo(0, true);
  clearProjectMotion = work ? mountProjectMotion(caseEl) : null;
  if (work) track('view_work', { slug: work.slug });
}

function apply(route, opts) {
  if (route.name === 'home') showHome(opts);
  else showCase(route);
}

function sweep(out) {
  curtain.classList.toggle('is-out', out);
  return gsap.fromTo(curtain, { '--a': '0deg' }, { '--a': '360deg', duration: 0.7, ease: 'power2.inOut' }).then();
}

async function fadeFromProject(route, opts) {
  await gsap.to(curtain, { autoAlpha: 1, duration: 0.14, ease: 'power1.in' }).then();
  apply(route, opts);
  // 전환 덮개 뒤에서 새 위치의 시계 먼저 렌더링
  await new Promise(requestAnimationFrame);
  await gsap.to(curtain, { autoAlpha: 0, duration: 0.22, ease: 'power2.out' }).then();
}

// 목록 커버와 상세의 대표 이미지에 같은 이름을 주어 한 장처럼 연결
async function transitionProject(route, opts, source) {
  const name = 'project-cover';
  source.style.viewTransitionName = name;
  let destination;
  try {
    projectTransition = document.startViewTransition(async () => {
      apply(route, opts);
      destination = route.name === 'work'
        ? $('[data-project-hero]', caseEl)
        : $('.wheel-link.is-active [data-project-cover]', homeEl);
      if (!destination) return;
      destination.style.viewTransitionName = name;
      // 새 이미지가 늦게 오면 기존 이미지의 스냅숏으로 먼저 연결
      await Promise.race([
        Promise.all($$('img', destination).map((image) => image.decode().catch(() => {}))),
        new Promise((resolve) => setTimeout(resolve, 160)),
      ]);
    });
    await projectTransition.finished;
  } finally {
    projectTransition = null;
    source.style.removeProperty('view-transition-name');
    destination?.style.removeProperty('view-transition-name');
  }
}

async function go(route, { push = true, instant = false, cover = null, fade = false, ...opts } = {}) {
  if (busy) return;
  if (push) {
    const path = route.name === 'work' ? workPath(BASE, route.slug) : BASE;
    if (path !== location.pathname) history.pushState(null, '', path);
  }
  if (instant || reducedMotion || view === null) return apply(route, opts);
  const projectRoute = route.name === 'work' || opts.workIndex != null;
  if (projectRoute && (!cover || !document.startViewTransition)) return apply(route, opts);
  busy = true;
  lenis?.stop();
  try {
    if (projectRoute) {
      await transitionProject(route, opts, cover);
    } else if (fade) {
      await fadeFromProject(route, opts);
    } else {
      const s = view === 'home' && watch?.director.screen.visible ? watch.director.screen : null;
      const { w, h } = viewport();
      curtain.style.setProperty('--x', `${(s ? s.hx : w / 2).toFixed(0)}px`);
      curtain.style.setProperty('--y', `${(s ? s.hy : h / 2).toFixed(0)}px`);
      curtain.classList.add('is-on');
      await sweep(false);
      apply(route, opts);
      lenis?.start();
      await sweep(true);
    }
  } finally {
    lenis?.start();
    if (fade) gsap.set(curtain, { clearProps: 'opacity,visibility' });
    curtain.classList.remove('is-on', 'is-out');
    busy = false;
    if (pendingHistory) {
      pendingHistory = false;
      syncHistory(true);
    }
  }
}

document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a');
  if (!a) return;
  if (a.dataset.work) {
    e.preventDefault();
    // 휠에서 옆 작업을 누르면 먼저 그 작업을 가운데로 돌림
    const i = a.dataset.index === undefined ? -1 : Number(a.dataset.index);
    if (i >= 0 && i !== wheel.active) wheel.goTo(i);
    else {
      const cover = $('[data-project-cover]', a)
        ?? $('.wheel-link.is-active [data-project-cover]', homeEl);
      go({ name: 'work', slug: a.dataset.work }, { cover });
    }
  } else if (a.dataset.section) {
    e.preventDefault();
    const id = a.dataset.section;
    if (view === 'home') scrollTo(id === 'hero' ? 0 : document.getElementById(id));
    else go({ name: 'home' }, { section: id, fade: !!$('[data-project-hero]', caseEl) });
  } else if (a.dataset.link === 'home') {
    e.preventDefault();
    // '모든 작업'은 현재 작품 자리로, 이름은 맨 위로
    if (view === 'home') scrollTo(0);
    else if (a.classList.contains('case-back')) {
      const workIndex = works.findIndex((work) => work.slug === a.dataset.returnWork);
      const hero = $('[data-project-hero]', caseEl);
      const box = hero?.getBoundingClientRect();
      const cover = box && box.bottom > 0 && box.top < window.innerHeight ? hero : null;
      go({ name: 'home' }, { workIndex, cover });
    } else go({ name: 'home' });
  }
});

function syncHistory(instant = false) {
  const route = parseRoute(location.pathname, BASE, slugs);
  go(route, { push: false, instant, restore: route.name === 'home' });
}

window.addEventListener('popstate', () => {
  if (busy) {
    pendingHistory = true;
    projectTransition?.skipTransition();
  } else syncHistory();
});

// ── 이메일 주소 복사 ──
const toast = $('#toast');
let toastTimer = 0;
$('[data-copy]').addEventListener('click', async () => {
  track('copy_email');
  try {
    await navigator.clipboard.writeText(profile.email);
    toast.textContent = '주소를 복사했습니다';
  } catch {
    toast.textContent = profile.email;
  }
  toast.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-on'), 1800);
});

// 연락처의 외부 링크(Email, Behance 등) 클릭
$('.contact-links').addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (a) track('open_link', { label: a.textContent.trim() });
});

// ── 상단 바: 지금 보고 있는 섹션 표시 ──
const navLinks = $$('.nav-links a');
const spy = new IntersectionObserver((entries) => {
  for (const en of entries) {
    if (!en.isIntersecting) continue;
    if (view === 'home' && html.dataset.at && html.dataset.at !== en.target.id) sound.transition();
    for (const a of navLinks) a.setAttribute('aria-current', String(a.dataset.section === en.target.id));
    html.dataset.at = en.target.id;
  }
}, { rootMargin: '-45% 0px -45% 0px' });
for (const id of ['hero', 'works', 'about', 'contact']) spy.observe(document.getElementById(id));

// ── 시작 ──
const first = parseRoute(location.pathname, BASE, slugs);
// 섹션 링크(#works 등)로 들어온 경우 그 자리에서 시작
const hash = first.name === 'home' && ['works', 'about', 'contact'].includes(location.hash.slice(1)) ? location.hash.slice(1) : null;
// 첫 화면(맨 위)으로 들어온 경우에만 용두를 기다림
if (first.name === 'home' && !hash) lenis?.stop();
else html.classList.remove('is-gate');
go(first, { push: false, section: hash });

// 글꼴이 바뀌면 높이가 달라지므로 다시 잼
document.fonts.ready.then(remeasure);
