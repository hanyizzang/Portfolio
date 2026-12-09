// Stopped-watch 404 (spec §10): shared by the in-app notFound route and the static 404.html.
export function notFoundMarkup(homeHref) {
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * Math.PI * 2;
    const r0 = i % 5 ? 92 : 84;
    return `<line x1="${(Math.sin(a) * r0).toFixed(2)}" y1="${(-Math.cos(a) * r0).toFixed(2)}" x2="${(Math.sin(a) * 100).toFixed(2)}" y2="${(-Math.cos(a) * 100).toFixed(2)}" class="${i % 5 ? '' : 'major'}"/>`;
  }).join('');
  return `<section class="not-found" data-404>
    <svg viewBox="-120 -150 240 280" class="nf-watch" aria-hidden="true">
      <circle cx="0" cy="-128" r="14" class="nf-bow"/>
      <rect x="-9" y="-118" width="18" height="12" rx="3" class="nf-crown"/>
      <circle r="108" class="nf-case"/>
      <g class="nf-ticks">${ticks}</g>
      <line x1="0" y1="10" x2="0" y2="-58" class="nf-hand"/>
      <line x1="0" y1="14" x2="0" y2="-82" class="nf-hand thin"/>
      <circle r="3.5" class="nf-pin"/>
    </svg>
    <p class="label">Error 404 · XII:00</p>
    <h1 class="nf-title">이 시간은 존재하지 않습니다</h1>
    <p class="nf-sub">The hands stopped here.</p>
    <a class="nf-home" href="${homeHref}">처음으로 돌아가기</a>
  </section>`;
}
