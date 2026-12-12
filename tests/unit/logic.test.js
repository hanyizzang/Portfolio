import { describe, it, expect } from 'vitest';
import { secondsOfDay, handAngles, beatSecond, formatClock } from '../../src/logic/clock.js';
import { rayToEdge, frameTicks } from '../../src/logic/frame.js';
import { posesFor, isPortrait, buildKeys, poseAt, worldFor, CONTACT, contactPhase } from '../../src/logic/poses.js';
import { wrapToChords } from '../../src/logic/engraveLayout.js';
import { roman, wheelFor, magnet, wheelProgress, scrollForIndex, itemAt } from '../../src/logic/wheel.js';
import { parseRoute, workPath } from '../../src/logic/router.js';
import { works, validateWorks, nextWork } from '../../src/data/works.js';
import { eventRow } from '../../src/logic/events.js';
import { pullOffset } from '../../src/logic/pull.js';

describe('clock', () => {
  it('시간대를 적용한 하루의 초', () => {
    expect(secondsOfDay(Date.UTC(2026, 11, 10, 15, 0, 5), 9)).toBe(5); // 15:00 UTC = 다음 날 00:00 KST
  });
  it('바늘 각도: 3시 정각', () => {
    const a = handAngles(3 * 3600);
    expect(a.hour).toBeCloseTo(Math.PI / 2);
    expect(a.minute).toBeCloseTo(0);
  });
  it('초침은 1초에 다섯 번 끊어서 감', () => {
    const step = (2 * Math.PI) / 60 / 5;
    expect(beatSecond(step * 2.6)).toBeCloseTo(step * 2);
  });
  it('시각 표기', () => {
    expect(formatClock(13 * 3600 + 5 * 60 + 9)).toBe('13:05:09');
    expect(formatClock(13 * 3600 + 5 * 60 + 9, false)).toBe('13:05');
  });
});

describe('frame', () => {
  it('중심에서 쏜 선이 네 가장자리와 만남', () => {
    expect(rayToEdge(100, 50, 400, 300, 0)).toMatchObject({ x: 100, y: 0, t: 50 });
    expect(rayToEdge(100, 50, 400, 300, 90).x).toBeCloseTo(400);
    expect(rayToEdge(100, 50, 400, 300, 180).y).toBeCloseTo(300);
    expect(rayToEdge(100, 50, 400, 300, 270).x).toBeCloseTo(0);
  });
  it('모든 눈금 끝이 화면 가장자리 위에 있음', () => {
    const [w, h] = [1440, 900];
    for (let i = 0; i < 60; i++) {
      const e = rayToEdge(965, 468, w, h, i * 6);
      const onEdge = [e.x, w - e.x, e.y, h - e.y].some((d) => Math.abs(d) < 1e-6);
      expect(onEdge).toBe(true);
    }
  });
  it('눈금 60개(시 12, 분 48)와 3·6·9시 숫자 자리', () => {
    const t = frameTicks(965, 468, 1440, 900);
    expect(t.major.match(/M/g)).toHaveLength(12);
    expect(t.minor.match(/M/g)).toHaveLength(48);
    expect(t.quarters.map((q) => q.hour)).toEqual([3, 6, 9]);
  });
  it('중심이 화면 밖이어도 유한한 좌표', () => {
    expect(frameTicks(-200, 2000, 400, 800).minor).not.toMatch(/NaN|Infinity/);
  });
});

describe('poses', () => {
  const dims = { vh: 900, max: 7100 + CONTACT.span * 900, works: { top: 900, bottom: 5600 }, about: { top: 5600, bottom: 7100 }, contact: { top: 7100 } };
  it('가로와 세로 구성이 같은 자세 이름을 가짐', () => {
    expect(Object.keys(posesFor(1.6))).toEqual(Object.keys(posesFor(0.46)));
    expect(isPortrait(0.46)).toBe(true);
    expect(isPortrait(1.6)).toBe(false);
  });
  it('키 프레임은 오름차순이고 끝은 뚜껑이 닫힌 앞면', () => {
    const P = posesFor(1.6);
    const keys = buildKeys(P, dims);
    for (let i = 1; i < keys.length; i++) expect(keys[i].y).toBeGreaterThan(keys[i - 1].y);
    expect(poseAt(keys, 0)).toEqual(P.hero);
    expect(poseAt(keys, 99999)).toEqual(P.end);
    expect(P.end.lid).toBe(0);
  });
  it('HOME에서는 시계가 화면 가운데에 매달림', () => {
    for (const a of [0.46, 1.6]) expect(posesFor(a).hero.cx).toBe(0.5);
  });
  it('연락처에서는 뒷면이 화면을 채운 채 머물다가 끝에서 앞면으로 돌아옴', () => {
    const P = posesFor(1.6);
    const keys = buildKeys(P, dims);
    const top = dims.contact.top;
    expect(poseAt(keys, top)).toEqual(P.back);
    expect(poseAt(keys, top + CONTACT.hold * 900)).toEqual(P.back);
    expect(P.back.yaw).toBeCloseTo(Math.PI);
    expect(P.back.r * 2).toBeGreaterThan(0.9); // 원이 화면 높이를 거의 다 씀
    expect(P.end.yaw).toBeCloseTo(Math.PI * 2);
    // 좁은 화면에서는 글자가 읽히도록 너비를 넘침
    expect(posesFor(0.46).back.r * 2).toBeGreaterThan(0.46);
  });
  it('연락처 단계: 뒷면 → 돌아섬 → 끝', () => {
    const at = (p) => contactPhase(7100 + p * 900, 7100, 900);
    expect(at(-1)).toBe(null);
    expect(at(0)).toBe('back');
    expect(at(CONTACT.hold)).toBe('back');
    expect(at(CONTACT.span - 0.6)).toBe('turn');
    expect(at(CONTACT.span)).toBe('end');
  });
  it('작업 구간 내내 시계는 휠의 축에 머묾', () => {
    const P = posesFor(1.6);
    const keys = buildKeys(P, dims);
    expect(poseAt(keys, 900)).toEqual(P.works);
    expect(poseAt(keys, 3000)).toEqual(P.works);
    expect(poseAt(keys, 4700)).toEqual(P.works);
  });
  it('화면 자세 → 월드 좌표', () => {
    const w = worldFor({ cx: 0.5, cy: 0.5, r: 0.25 }, { fovDeg: 90, distance: 1, aspect: 2 });
    expect(w.x).toBeCloseTo(0);
    expect(w.y).toBeCloseTo(0);
    expect(w.scale).toBeCloseTo(0.5); // 화면 높이 2 × 0.25
  });
});

describe('wheel', () => {
  const span = { top: 900, bottom: 5600, vh: 900 };
  it('로마 숫자', () => {
    expect([1, 4, 6, 9, 12].map(roman)).toEqual(['I', 'IV', 'VI', 'IX', 'XII']);
  });
  it('작업 사이 각도는 360의 약수 (링 눈금이 어긋나지 않게)', () => {
    for (const a of [0.46, 1.6]) expect(360 % wheelFor(a).step).toBe(0);
  });
  it('스크롤 → 진행, 진행 → 스크롤이 서로 역', () => {
    const n = works.length;
    expect(wheelProgress(0, span, n)).toBe(0);
    expect(wheelProgress(99999, span, n)).toBe(n - 1);
    for (let i = 0; i < n; i++) expect(wheelProgress(scrollForIndex(i, span, n), span, n)).toBeCloseTo(i);
  });
  it('째깍: 정수에서 멈추고 단조 증가', () => {
    expect(magnet(2)).toBe(2);
    expect(magnet(2.5)).toBeCloseTo(2.5);
    expect(magnet(2.1) - 2).toBeLessThan(0.1);
    let prev = -1;
    for (let p = 0; p <= 5; p += 0.05) { const m = magnet(p); expect(m).toBeGreaterThanOrEqual(prev); prev = m; }
  });
  it('활성 작업은 기준 방향에 온전한 크기로', () => {
    const W = wheelFor(1.6);
    expect(itemAt(3, 3, W)).toMatchObject({ angle: W.base, scale: 1, opacity: 1, visible: true });
    expect(itemAt(4, 3, W).angle).toBe(W.base + W.step);
    expect(itemAt(0, 3, W).visible).toBe(false);
  });
});

describe('router', () => {
  const slugs = works.map((w) => w.slug);
  it('홈, 작업, 없는 주소', () => {
    expect(parseRoute('/Portfolio/', '/Portfolio/', slugs)).toEqual({ name: 'home' });
    expect(parseRoute('/Portfolio', '/Portfolio/', slugs)).toEqual({ name: 'home' });
    expect(parseRoute(workPath('/Portfolio/', slugs[0]), '/Portfolio/', slugs)).toEqual({ name: 'work', slug: slugs[0] });
    expect(parseRoute('/Portfolio/work/nope/', '/Portfolio/', slugs).name).toBe('notFound');
    expect(parseRoute('/elsewhere/', '/Portfolio/', slugs).name).toBe('notFound');
  });
});

describe('data', () => {
  it('작업 데이터가 규격에 맞음', () => {
    expect(validateWorks(works)).toEqual([]);
  });
  it('마지막 작업의 다음은 첫 작업', () => {
    expect(nextWork(works.at(-1).slug)).toBe(works[0]);
  });
});

describe('engraveLayout', () => {
  const measure = (t) => t.length * 10;
  it('줄마다 주어진 너비 안에서 띄어쓰기 기준으로 나눔', () => {
    expect(wrapToChords('aa bb cc dd', measure, () => 50)).toEqual(['aa bb', 'cc dd']);
    expect(wrapToChords('aaa bbb ccc', measure, (i) => (i === 0 ? 70 : 30))).toEqual(['aaa bbb', 'ccc']);
  });
  it('줄보다 긴 단어는 글자 단위로 나눔', () => {
    expect(wrapToChords('abcdefgh', measure, () => 30)).toEqual(['abc', 'def', 'gh']);
  });
});

describe('eventRow', () => {
  it('keeps only the referrer origin and rejects unknown types', () => {
    expect(eventRow('view_work', { slug: works[0].slug, referrer: 'https://www.behance.net/gallery/1?x=y' }))
      .toEqual({ type: 'view_work', work_slug: works[0].slug, label: null, referrer: 'https://www.behance.net' });
    expect(eventRow('copy_email', { referrer: 'not a url' }).referrer).toBe(null);
    expect(eventRow('hack')).toBe(null);
  });
});

describe('pull', () => {
  const rect = { left: 100, top: 50, width: 80, height: 20 };
  it('가운데에서는 움직이지 않음', () => {
    expect(pullOffset(140, 60, rect, 24)).toEqual({ x: 0, y: 0 });
  });
  it('가장자리에서 세기의 절반만큼 끌려감', () => {
    expect(pullOffset(180, 70, rect, 24)).toEqual({ x: 12, y: 12 });
    expect(pullOffset(100, 50, rect, 24)).toEqual({ x: -12, y: -12 });
  });
});
