// 콘텐츠(data/) → 마크업. 문자열은 모두 esc()를 거침.
import { workPath } from '../logic/router.js';
import { roman } from '../logic/wheel.js';
import { subdialSvg } from './dial.js';

const BASE = import.meta.env.BASE_URL;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const asset = (src) => `${BASE}${src}`;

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
    </nav>`;
}

export function renderHome(profile, works) {
  const years = works.map((w) => w.year);
  const span = `${Math.min(...years)} — ${Math.max(...years)}`;
  const a = profile.about;
  return `
    <section class="hero" id="hero">
      <h1 class="hero-headline">
        <span class="vh">${esc(profile.name)}, ${esc(profile.role)}. </span>
        ${profile.headline.map((line, i) => `<span class="line" style="--i:${i}"><span>${esc(line)}</span></span>`).join(' ')}
      </h1>
      <!-- 시계와 겹치는 부분만 검정으로 덧씌우는 같은 문구 -->
      <div class="hero-headline is-over" aria-hidden="true" data-over>
        ${profile.headline.map((line, i) => `<span class="line" style="--i:${i}"><span>${esc(line)}</span></span>`).join(' ')}
      </div>
      <div class="hero-foot">
        <p>${esc(profile.roleEn)}</p>
      </div>
      <p class="hero-load" id="hero-load" role="progressbar" aria-label="시계를 불러오는 중" aria-valuemin="0" aria-valuemax="60" aria-valuenow="0"><span data-load-text>00</span></p>
      <button class="gate" type="button" data-gate><span class="gate-hint">Press the crown</span></button>
    </section>

    <section class="works" id="works" aria-labelledby="works-title" style="--n:${works.length}">
      <div class="works-stage">
        <header class="works-head">
          <h2 id="works-title">Selected work</h2>
          <p>${esc(span)}</p>
        </header>

        <div class="wheel" data-wheel>
          <div class="wheel-dial" aria-hidden="true"><div class="wheel-ring" data-wheel-ring></div></div>
          <ol class="wheel-items">
            ${works.map((w, i) => `
              <li class="wheel-item" data-wheel-item style="--ar:${(w.cover.w / w.cover.h).toFixed(4)}">
                <a class="wheel-link" href="${workPath(BASE, w.slug)}" data-work="${esc(w.slug)}" data-index="${i}" data-cursor aria-label="${esc(`${roman(i + 1)}. ${w.title}, ${w.kind}, ${w.year}`)}">
                  <figure class="wheel-cover">${picture(w.cover, { eager: i < 2, sizes: '(max-width: 800px) 76vw, 37vw' })}</figure>
                </a>
              </li>`).join('')}
          </ol>
        </div>

        <div class="works-pointer" aria-hidden="true"></div>

        <div class="works-info" data-wheel-info aria-live="polite">
          <h3 class="works-title" data-info="title"></h3>
          <p class="works-meta"><span data-info="kind"></span><span data-info="year"></span></p>
          <a class="works-open" data-info="link" href="${BASE}">프로젝트 보기</a>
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
        <p class="about-lead">${esc(a.lead)}</p>
        <div class="about-text">${a.body.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
      </div>
      <div class="about-cols">
        <section>
          <h3>과정</h3>
          <ol class="rows">
            ${a.process.map((p) => `<li><span class="row-key num">${roman(p.from === 0 ? 12 : p.from)} — ${roman(p.to)}</span><span class="row-main">${esc(p.title)}</span><span class="row-note">${esc(p.body)}</span></li>`).join('')}
          </ol>
        </section>
        <section>
          <h3>경력</h3>
          <ul class="rows">
            ${a.experience.map((e) => `<li><span class="row-key">${esc(e.period)}</span><span class="row-main">${esc(e.place)}</span><span class="row-note">${esc(e.role)}</span></li>`).join('')}
          </ul>
        </section>
        <section>
          <h3>수상</h3>
          <ul class="rows">
            ${a.recognition.map((r) => `<li><span class="row-key">${esc(r.year)}</span><span class="row-main">${esc(r.title)}</span><span class="row-note">${esc(r.note)}</span></li>`).join('')}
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
          <p>${esc(profile.contact.engraving)}</p>
          <a href="mailto:${esc(profile.email)}">${esc(profile.email)}</a>
        </div>
        <button class="contact-hit" type="button" data-copy aria-label="이메일 주소 복사: ${esc(profile.email)}"></button>
        <div class="contact-foot">
          <p data-status></p>
          <ul class="contact-links">
            <li><a href="mailto:${esc(profile.email)}">Email</a></li>
            ${profile.links.map((l) => `<li><a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a></li>`).join('')}
          </ul>
        </div>
        <div class="contact-end">
          <button class="contact-restart" type="button" data-restart>처음으로</button>
          <p>© ${new Date().getFullYear()} ${esc(profile.nameEn)}</p>
        </div>
      </div>
    </section>`;
}

export function renderCase(work, next, index, nextIndex) {
  const m = work.meta;
  return `
    <article class="case">
      <div class="case-inner">
        <a class="case-back" href="${BASE}#works" data-link="home">모든 작업</a>
        <div class="case-head">
          <h1 class="case-title">${esc(work.title)}</h1>
          <p class="case-num" aria-hidden="true">${roman(index + 1)}</p>
        </div>
        <p class="case-summary">${esc(work.summary)}</p>
        <div class="case-meta">
          <figure class="case-dial">
            ${subdialSvg(work.weeks, 24)}
            <figcaption><span>들인 시간</span><strong>${work.weeks}주</strong></figcaption>
          </figure>
          <dl>
            <div><dt>클라이언트</dt><dd>${esc(m.client)}</dd></div>
            <div><dt>역할</dt><dd>${esc(m.role)}</dd></div>
            <div><dt>기간</dt><dd>${esc(m.period)}</dd></div>
            <div><dt>범위</dt><dd>${esc(m.scope)}</dd></div>
          </dl>
        </div>
      </div>
      <figure class="case-cover">${picture(work.cover, { eager: true })}</figure>
      ${work.sections.map((s) => `
        <section class="case-section">
          <h2>${esc(s.heading)}</h2>
          <div class="case-text">${s.body.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
          ${s.images.map((im) => `<figure class="case-figure${im.h > im.w ? ' is-tall' : ''}">${picture(im)}</figure>`).join('')}
        </section>`).join('')}
      <a class="case-next" href="${workPath(BASE, next.slug)}" data-work="${esc(next.slug)}">
        <div>
          <p class="case-next-label">다음 작업 <span class="num">${roman(nextIndex + 1)}</span></p>
          <p class="case-next-title">${esc(next.title)}</p>
        </div>
        <div class="case-next-thumb" style="aspect-ratio:${next.cover.w}/${next.cover.h}">${picture(next.cover, { sizes: '22vw' })}</div>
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
