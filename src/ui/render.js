// 콘텐츠(data/) → 마크업. 문자열은 모두 esc()를 거침.
import { workPath } from '../logic/router.js';
import { roman } from '../logic/wheel.js';
import { loadingDialSvg } from './dial.js';

const BASE = import.meta.env.BASE_URL;
const projectDetails = import.meta.glob('./project-details/*.html', {
  eager: true,
  query: '?raw',
  import: 'default',
});
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const asset = (src) => (/^https?:/.test(src) ? src : `${BASE}${src}`);

const picture = (im, { eager = false, sizes = '100vw' } = {}) =>
  `<img src="${asset(im.src)}" alt="${esc(im.alt)}" width="${im.w}" height="${im.h}" sizes="${sizes}" decoding="async"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} />`;

export function renderNav(profile) {
  return `
    <a class="nav-name" href="${BASE}" data-link="home">${esc(profile.nameEn)}</a>
    <nav class="nav-links" aria-label="섹션">
      <a href="${BASE}" data-link="home" data-section="hero">Home</a>
      <a href="${BASE}#works" data-section="works">Work</a>
      <a href="${BASE}#about" data-section="about">About</a>
      <a href="${BASE}#contact" data-section="contact">Contact</a>
    </nav>
    <button class="sound-toggle" type="button" data-sound aria-label="소리" aria-pressed="true" hidden><span class="sound-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span data-sound-label>Sound on</span></button>`;
}

export function renderHome(profile, works) {
  const a = profile.about;
  const headline = `<span class="hero-title-text">${profile.headline.map((line) => `<span class="line">${esc(line)}</span>`).join(' ')}</span>`;
  return `
    <section class="hero" id="hero">
      <div class="hero-title">
        <h1 class="hero-headline">
          <span class="vh">${esc(profile.name)}, ${esc(profile.role)}. </span>
          ${headline}
        </h1>
        <!-- 시계와 겹치는 부분만 검정으로 덧씌우는 같은 문구 -->
        <div class="hero-headline is-over" aria-hidden="true" data-over>${headline}</div>
      </div>
      <div class="hero-load" id="hero-load" role="progressbar" aria-label="시계를 불러오는 중" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
        <div class="load-indicator">${loadingDialSvg()}<span class="load-count" data-load-text>00</span></div>
      </div>
      <p class="hero-fallback-time" data-fallback-time></p>
      <button class="gate" type="button" data-gate lang="en">
        <span class="gate-hint">Press the crown</span>
      </button>
    </section>

    <section class="works" id="works" aria-labelledby="works-title" style="--n:${works.length}">
      <h2 class="vh" id="works-title">Work</h2>
      <div class="works-stage">
        <div class="wheel" data-wheel>
          <div class="wheel-dial" aria-hidden="true"><div class="wheel-ring" data-wheel-ring></div></div>
          <ol class="wheel-items">
            ${works.map((w, i) => `
              <li class="wheel-item" data-wheel-item style="--ar:${(w.cover.w / w.cover.h).toFixed(4)}">
                <a class="wheel-link" href="${workPath(BASE, w.slug)}" data-work="${esc(w.slug)}" data-index="${i}" aria-label="${esc(`${roman(i + 1)}. ${w.title}, ${w.kind}`)}">
                  <figure class="wheel-cover" data-project-cover>${picture(w.cover, { eager: i < 2, sizes: '(max-width: 800px) 76vw, 37vw' })}</figure>
                </a>
              </li>`).join('')}
          </ol>
        </div>

        <div class="works-pointer" aria-hidden="true"></div>

        <div class="works-info" data-wheel-info aria-live="polite">
          <h3 class="works-title" data-info="title"></h3>
          <p class="works-meta" data-info="kind"></p>
          <a class="works-open" data-info="link" href="${BASE}">view</a>
        </div>

        <ol class="works-index" aria-label="작업 목록">
          ${works.map((w, i) => `
            <li><button type="button" data-wheel-go="${i}"><span class="num">${roman(i + 1)}</span>${esc(w.title)}</button></li>`).join('')}
        </ol>
      </div>
    </section>

    <section class="about" id="about" aria-labelledby="about-title">
      <div class="about-pin">
        <div class="about-top">
          <h2 class="about-title" id="about-title">About</h2>
          <p class="about-lead">${a.lead.map(esc).join('<br>')}</p>
        </div>
        <div class="about-cols">
          <section>
            <h3>Design Fields</h3>
            <ul class="about-rows">
              ${a.designFields.map((field) => `<li>${esc(field)}</li>`).join('')}
            </ul>
          </section>
          <section>
            <h3>Education</h3>
            <ul class="about-rows about-education">
              ${a.education.map((entry) => `
                <li>
                  <span>${esc(entry.school)}</span>
                  <span class="about-date"><time datetime="${esc(entry.date)}">${esc(entry.date.replace('-', '.'))}</time> ${esc(entry.status)}</span>
                </li>`).join('')}
            </ul>
          </section>
          <section>
            <h3>Skills</h3>
            <ul class="about-rows">
              ${a.skills.map((skill) => `<li>${esc(skill)}</li>`).join('')}
            </ul>
          </section>
        </div>
      </div>
    </section>

    <section class="contact" id="contact" aria-labelledby="contact-title">
      <div class="contact-stage">
        <h2 class="vh" id="contact-title">Contact</h2>
        <div class="contact-plain">
          <p class="contact-name">${esc(profile.nameEn)}</p>
          <p>${esc(profile.contact.roleEn)}</p>
          <p class="contact-message">${esc(profile.contact.engraving)}</p>
          <a href="mailto:${esc(profile.email)}">${esc(profile.email)}</a>
        </div>
        <button class="contact-hit" type="button" data-copy aria-label="이메일 주소 복사: ${esc(profile.email)}"></button>
        <div class="contact-foot">
          <ul class="contact-links">
            <li><a href="mailto:${esc(profile.email)}">Email</a></li>
            ${profile.links.map((l) => `<li><a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a></li>`).join('')}
          </ul>
        </div>
        <div class="contact-end">
          <button class="contact-restart" type="button" data-restart>Rewind</button>
          <p>© ${new Date().getFullYear()} ${esc(profile.nameEn)}</p>
        </div>
      </div>
    </section>`;
}

export function renderCase(work, next, nextIndex) {
  const artboard = projectDetails[`./project-details/${work.slug}.html`].replaceAll('WORK_ASSET_ROOT/', asset('project-art/'));
  return `
    <article class="case">
      <div class="case-controls">
        <a class="case-back" href="${BASE}#works" data-link="home" data-return-work="${esc(work.slug)}" aria-label="모든 작업으로 돌아가기">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M19 12H5m7-7-7 7 7 7" />
          </svg>
        </a>
      </div>
      <div class="project-layout">${artboard}</div>
      <a class="case-next" href="${workPath(BASE, next.slug)}" data-work="${esc(next.slug)}">
        <div>
          <p class="case-next-label">다음 작업 <span class="num">${roman(nextIndex + 1)}</span></p>
          <p class="case-next-title">${esc(next.title)}</p>
        </div>
        <div class="case-next-thumb" data-project-cover style="aspect-ratio:${next.cover.w}/${next.cover.h}">${picture(next.cover, { sizes: '22vw' })}</div>
      </a>
    </article>`;
}

export function renderLost() {
  return `
    <section class="lost">
      <h1>찾는 페이지가 없습니다. 주소가 바뀌었거나 지워진 작업일 수 있어요.</h1>
      <a href="${BASE}" data-link="home">처음으로 돌아가기</a>
    </section>`;
}
