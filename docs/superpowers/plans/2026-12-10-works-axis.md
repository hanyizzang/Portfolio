> **대체됨 (2026-12-11)**: 사이트를 처음부터 다시 만들면서 `docs/superpowers/specs/2026-12-11-time-dial-redesign-design.md`가 이 문서를 대체함. 시계 모델 규격(§9)만 유효.

# WORKS 바늘 분할선 개편 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** WORKS에 들어설 때 카메라가 숫자판을 뚫고 들어가며, 3D 시침·분침이 2D SVG 세로 분할선으로 바뀌고, 그 축을 기준으로 왼쪽에 이미지, 오른쪽에 설명이 펼쳐지게 한다.

**Architecture:** 스크롤 타임라인(`journey.js`)의 상태 `S`에 `axis`(모핑 0..1), `axisOn`(선 투명도), `spin`(작품 인덱스, 연속값)을 추가한다. 매 프레임 `apply()`가 3D 바늘의 화면 좌표를 투영해 `worksAxis`(SVG 오버레이)에 넘기고, 순수 함수 `src/logic/axis.js`가 바늘 위치와 축 목표 사이를 보간한다. 기록 레이어는 같은 타임라인에서 clip-path 와이프와 줄 단위 마스크로 펼쳐진다.

**Tech Stack:** Vite, Three.js, GSAP ScrollTrigger, 바닐라 JS, Vitest, Playwright

**Spec:** `docs/superpowers/specs/2026-12-10-work-layout-design.md` (상위 스펙: `docs/superpowers/specs/2026-12-10-pocketwatch-portfolio-design.md` §5 ④⑤, §9)

## Global Constraints

- 시계 노드 이름(`HourHand`, `MinuteHand`, `SecondHand` 등)과 각도 규약(0 = 12시, 시계 방향 양수, `rotation.z = -angle`)은 바꾸지 않는다. 스펙 §9.
- 색: 배경 `#0A0C14`, 실버 `#C9CCD3`, 이미지 패널 `#1A1C22`. 기존 토큰(`--color-*`, `--space-*`, `--text-*`, `--font-*`)만 사용한다.
- 축: 데스크톱은 시침 Ⅻ(위로 0.3·h), 분침은 화면 위아래 전체 높이. 세로 화면(`aspect < 0.85`)은 시침 Ⅸ(왼쪽으로 0.3·w), 분침은 전체 너비.
- 축과 콘텐츠 간격 `--space-6`(64px). 이미지 최대 높이 62vh, 최대 너비는 반쪽의 80%. 텍스트 단 최대 34ch.
- 작품 전환: 시침 1바퀴, 분침 2바퀴.
- `prefers-reduced-motion`: 와이프·회전 없이 크로스페이드만 쓰고, 축은 바로 완성 상태로 둔다.
- 상세 페이지 입구(이미지 클릭, "View record")는 없앤다. `workPage.js`와 `/work/<slug>/` 직접 진입은 유지한다.
- 커밋: `<type>: <한국어 명사형>`, 50자 이내. 커밋 본문 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- 시각 확인 캡처는 `.claude/rules/captures.md`대로 Figma 기록 파일에 올린다.

## Review Focus

1. 상단 내비로 HOME에서 WORKS 기록 2로 곧바로 점프 → 축이 완성되어 있고, 3D 바늘과 캔버스는 숨겨져 있으며, 기록 2 레이어만 보인다. 다시 ABOUT으로 올라가면 바늘과 캔버스가 원래대로 보인다. (Task 3 e2e)
2. 마지막 작품에서 CONTACT로 스크롤 → 캔버스가 다시 나타나고, 3D 바늘이 보이며, 축은 사라진다. (Task 3 e2e)
3. 마지막 작품에서 `Next` → CONTACT(`back`)로 이동한다. (Task 4 e2e)
4. WORKS 장면에서 창 크기 변경 또는 가로/세로 회전 → 축 목표가 새 크기로 다시 계산된다(세로 화면이면 가로축). (Task 1 단위 테스트 `axisTargets`, 매 프레임 재계산)
5. `/work/<slug>/`로 직접 들어왔다가 Back → 해당 기록에 축이 완성된 채 도착한다(`.record-cover` 선택자 유지). (기존 `work.spec.js` 두 번째·세 번째 테스트)

---

### Task 0: 브랜치와 문서

**Files:**
- Commit: `docs/superpowers/specs/2026-12-10-work-layout-design.md`, `docs/superpowers/plans/2026-12-10-works-axis.md`

- [ ] **Step 1:** 현재 브랜치(`feat/watch-photo-quality`)의 미커밋 변경을 어떻게 할지 사용자에게 확인한다(해당 브랜치에 먼저 커밋할지 등). 확인 전에는 진행하지 않는다.
- [ ] **Step 2:** 최신 `main`에서 `feat/works-axis` 브랜치를 만든다.
- [ ] **Step 3:** 커밋 `docs: WORKS 분할선 개편 설계 및 계획 작성`

---

### Task 1: 축 보간 순수 함수

**Files:**
- Create: `src/logic/axis.js`
- Test: `tests/unit/axis.test.js`

**Interfaces:**
- Produces:
  - `Segment = { cx, cy, angle, len, tail }`: 화면 px. `angle`은 0 = 위쪽, 시계 방향 양수(rad). `len`은 중심에서 끝까지, `tail`은 반대쪽 길이.
  - `axisTargets(w: number, h: number) → { hour: Segment, minute: Segment }`
  - `morphSegment(a: Segment, b: Segment, t: number) → Segment`: 각도는 최단 경로로 보간한다(`a.angle`에서 `b.angle`까지 ±π 이내).
  - `spinAngles(spin: number) → { hour: number, minute: number }`: 축 목표 각도에 더할 회전량. `{ hour: spin·2π, minute: spin·4π }`
  - `segmentEnds(s: Segment) → { x1, y1, x2, y2 }`: (x1, y1)은 꼬리 끝, (x2, y2)는 머리 끝. 위쪽 = −y.

- [ ] **Step 1: 실패하는 테스트 작성**

```js
import { test, expect } from 'vitest';
import { axisTargets, morphSegment, spinAngles, segmentEnds } from '../../src/logic/axis.js';

test('landscape axis: hour up 30%, minute spans full height', () => {
  const { hour, minute } = axisTargets(1440, 900);
  expect(hour).toMatchObject({ cx: 720, cy: 450, angle: 0, tail: 0 });
  expect(hour.len).toBeCloseTo(270);
  expect(minute).toMatchObject({ cx: 720, cy: 450, angle: Math.PI, len: 450, tail: 450 });
});

test('portrait axis lies horizontal: hour to IX, minute spans full width', () => {
  const { hour, minute } = axisTargets(390, 844);
  expect(hour.angle).toBeCloseTo(-Math.PI / 2);
  expect(hour.len).toBeCloseTo(117);
  expect(minute.angle).toBeCloseTo(Math.PI / 2);
  expect(minute.len + minute.tail).toBeCloseTo(390);
});

test('morphSegment takes the short way round', () => {
  const a = { cx: 0, cy: 0, angle: 0.1, len: 10, tail: 0 };
  const b = { cx: 10, cy: 20, angle: 2 * Math.PI - 0.1, len: 30, tail: 4 };
  const m = morphSegment(a, b, 0.5);
  expect(m.angle).toBeCloseTo(0);
  expect(m).toMatchObject({ cx: 5, cy: 10, len: 20, tail: 2 });
  expect(morphSegment(a, b, 0)).toEqual(a);
});

test('spin: hour one turn, minute two turns per record', () => {
  expect(spinAngles(1)).toEqual({ hour: 2 * Math.PI, minute: 4 * Math.PI });
  expect(spinAngles(0.5).minute).toBeCloseTo(2 * Math.PI);
});

test('segmentEnds: angle 0 points up the screen', () => {
  const e = segmentEnds({ cx: 100, cy: 100, angle: 0, len: 50, tail: 10 });
  expect(e.x2).toBeCloseTo(100); expect(e.y2).toBeCloseTo(50);
  expect(e.y1).toBeCloseTo(110);
});
```

- [ ] **Step 2:** `npx vitest run tests/unit/axis.test.js` 실행 → 모듈이 없어 FAIL.
- [ ] **Step 3:** `src/logic/axis.js`에 위 다섯 함수를 구현한다. 세로 판정은 `w / h < 0.85`(`framing.js`의 `posesFor`와 같다). 세로 화면의 중심은 `(w/2, h·0.42)`로 한다. 시작값이며, Task 5에서 캡처를 보며 조정한다.
- [ ] **Step 4:** `npm test` → 전부 PASS.
- [ ] **Step 5:** 커밋 `feat: 바늘 분할선 보간 함수 구현`

---

### Task 2: 숫자판을 뚫는 `works` 포즈

**Files:**
- Modify: `src/logic/framing.js` (`POSE_ORDER`, `posesFor`)
- Modify: `src/logic/journey.js` (`buildLabels`: `record-0`을 2.6에서 3.0으로)
- Test: `tests/unit/journey.test.js`

**Interfaces:**
- Produces: `POSE_ORDER = ['hero', 'about', 'dial', 'works', 'back', 'end']`. 포즈 인덱스는 dial = 2, works = 3, back = 4, end = 5다. `works` 포즈: 가로 `{ r: 2.6, cx: 0.5, cy: 0.5, yaw: 0, lid: 1 }`, 세로 `{ r: w(2.6), cx: 0.5, cy: 0.42, yaw: 0, lid: 1 }`.

- [ ] **Step 1:** `tests/unit/journey.test.js`에 테스트를 추가한다. `POSE_ORDER`가 `['hero','about','dial','works','back','end']`와 같고, 두 화면 비율 모두에서 `posesFor(a).works.r > posesFor(a).dial.r * 3`이며, `buildLabels(4)['record-0']`가 `3.0`이다.
- [ ] **Step 2:** `npm test` → 새 테스트만 FAIL.
- [ ] **Step 3:** 위 값으로 구현한다. 다른 라벨은 `record-0` 기준 상대값이라 함께 밀린다.
- [ ] **Step 4:** `npm test` → PASS. (`journey.js`의 `movePose(3|4, …)` 인덱스는 Task 3에서 고친다. 이 커밋만으로는 back/end 포즈가 한 칸씩 어긋나므로 Task 3과 같은 PR로 머지한다.)
- [ ] **Step 5:** 커밋 `feat: 숫자판 관통 works 포즈 추가`

---

### Task 3: SVG 축 오버레이와 여정 타임라인 연결

**Files:**
- Create: `src/ui/worksAxis.js`
- Modify: `src/scenes/journey.js`, `src/main.js`(axis 생성·주입, debug 노출), `index.html`(`<svg id="works-axis">` 마운트 지점), `src/styles/layers.css`(축 스타일)
- Test: `tests/e2e/journey.spec.js`

**Interfaces:**
- Consumes: Task 1의 `axisTargets`, `morphSegment`, `spinAngles`, `segmentEnds`, Task 2의 포즈 인덱스.
- Produces:
  - `createWorksAxis(svg: SVGSVGElement) → { update(hour: Segment, minute: Segment, opts: { opacity: number, width: number }), setNumeral(text: string) }`. 선 두 개(`.wa-hour`, `.wa-minute`), 중심 핀(`.wa-pin`: 링 r=5, 점 r=1.5), 축 위쪽 끝의 로마 숫자(`.wa-numeral`)를 가진다. `update`는 속성만 갱신한다(레이아웃 재계산 없음). `opacity`가 1이고 모핑이 끝났을 때 `svg.dataset.formed = 'true'`로 둔다.
  - `createJourney({ …, axis })`: 새 인자 `axis`(위 객체)를 받는다.
  - `window.__debug.handsVisible()` → `rig.hands.hour.visible`

- [ ] **Step 1: 실패하는 e2e 작성** (`tests/e2e/journey.spec.js`)
  - 기존의 "바늘이 기록 시각을 가리킴" 검사(`hourForRecord`)를 아래 두 테스트로 교체한다. 이 규칙은 설계 문서에서 폐기되었다. `main.js`의 `hourForRecord` debug 항목도 함께 지운다.
  - `test('jump to a record forms the axis and hides the 3D hands')`: `bootHero` 후 `__debug.journey.goToRecord(2, { instant: true })`를 호출하고 다음을 기대한다. `#works-axis[data-formed="true"]`, `__debug.handsVisible() === false`, `canvas` computed opacity `'0'`, `body[data-record="2"]`. 이어서 `goToLabel('about', { instant: true })`를 호출하면 `handsVisible() === true`, canvas opacity `'1'`, `#works-axis` opacity `'0'`이다.
  - `test('leaving the last record for contact restores the watch')`: `goToLabel('back', { instant: true })` 후 `handsVisible() === true`, canvas opacity `'1'`이다.
- [ ] **Step 2:** `npx playwright test tests/e2e/journey.spec.js` → FAIL.
- [ ] **Step 3: `worksAxis.js` 구현.** 선 굵기는 `width`(px)를 `stroke-width`로 쓴다. 숫자는 Cormorant 이탤릭 15px, `--color-silver-dim`이다.
- [ ] **Step 4: `journey.js` 수정**
  - `S`에 `axis: 0, axisOn: 0, spin: 0`을 추가한다.
  - 진입 구간(시작값, Task 5에서 조정): `movePose(2, L.about + 0.35, 0.6)`, `movePose(3, L.about + 0.95, 0.7)`. `S.hour`를 `2π`로(현재 `handMix` 1 tween과 같은 구간) 보내서 두 3D 바늘이 Ⅻ로 모이게 한다. `canvas` opacity를 `L['record-0'] - 0.55`부터 0.3 동안 0으로, `S.axisOn`을 `L['record-0'] - 0.75`부터 0.15 동안 1로, `S.axis`를 `L['record-0'] - 0.7`부터 0.55 동안 1로 보낸다.
  - 기록 사이: 기존 `S.hour` 기록별 tween을 지우고, `S.spin`을 `i → i+1`로 `at + 0.35`부터 0.5 동안 보낸다(reducedMotion이면 이 tween을 만들지 않고 `tl.set`으로 바꾼다).
  - 마지막 기록 뒤: `S.axisOn`을 `last + 0.3`부터 0.25 동안 0으로, canvas opacity를 `last + 0.4`부터 0.3 동안 1로 보낸다. 포즈 `movePose(4, last + 0.4, 1.1)`, 엔딩 `movePose(5, …)`로 인덱스를 고친다.
  - `apply()`:
    - `S.axisOn > 0`일 때만 바늘 두 개의 피벗(`getWorldPosition`)과 끝점을 `stage.camera`로 투영해 화면 px `Segment`를 만든다. 끝점은 바늘 로컬 `(0, geometry.boundingBox.max.y, 0)`이다. 바운딩 박스는 처음 한 번 계산해 캐시한다.
    - 그 Segment를 `axisTargets(w, h)`에 `spinAngles(S.spin)`을 더한 목표로 `morphSegment(…, S.axis)` 보간한다.
    - `axis.update(…, { opacity: S.axisOn, width: 3 - 2 * S.axis })`를 호출한다.
    - `rig.hands.hour/minute/second.visible = !(S.axis > 0.001 && S.axisOn > 0.001)`로 둔다. `ponytail:` 주석을 단다. 바늘 재질 투명도 페이드 대신, 캔버스 페이드와 SVG가 정확히 겹치는 것으로 대신한다. 이음매가 보이면 재질 opacity로 올린다.
  - `syncState()`에서 기록이 바뀌면 `axis.setNumeral(roman(hourSlots(n)[r]))`를 호출한다(`roman`은 `src/ui/layers.js`에서 가져온다).
- [ ] **Step 5:** `index.html`의 `#record` 바로 앞에 `<svg id="works-axis" class="works-axis" aria-hidden="true"></svg>`를 둔다. `layers.css`: `.works-axis { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 3; pointer-events: none; }`, 선은 `stroke: var(--color-silver); stroke-linecap: round`이다. `main.js`에서 `createWorksAxis(document.getElementById('works-axis'))`를 만들어 `createJourney`에 넘기고, `handsVisible`을 debug에 추가한다.
- [ ] **Step 6:** `npm test && npx playwright test tests/e2e/journey.spec.js` → PASS.
- [ ] **Step 7:** 커밋 `feat: 바늘의 분할선 전환 구현`

---

### Task 4: 작품 레이어 레이아웃과 다음 작품 이동

**Files:**
- Modify: `src/ui/layers.js` (`renderRecordLayer`, `renderWorksList`), `src/main.js` (렌더 호출부 54–57행), `src/scenes/journey.js` (레이어 fade → 와이프), `src/styles/layers.css` (`/* ⑤ Records */` 블록 전체 교체)
- Test: `tests/e2e/work.spec.js`

**Interfaces:**
- Consumes: `journey.goToRecord(i)`, `journey.goToLabel('back')`
- Produces: `renderRecordLayer(record, index, total, { onNext: (index) => void })`. 마크업:
  - `article.record-layer[data-index]`
    - `figure.record-cover[data-loupe]`: `img` 1개 + `figcaption.record-fig`(`Fig. 0N — Cover`)
    - `div.record-text`: 라벨 `No. 00N — {category 대문자}`, `h2.record-title`, `i.record-rule`, `p.record-summary`, `dl.record-meta`(`YEAR` → `2026.01`, `FIELD` → category)
    - `div.record-next`: `span.record-count`(`01 / 04`), `button.record-next-btn`(텍스트 `Next`, 다음 제목, 마지막이면 `Contact`)
  - 텍스트 줄은 모두 `span.line > span.line-in`으로 감싼다(마스크 리빌용).

- [ ] **Step 1: 실패하는 e2e 작성** (`tests/e2e/work.spec.js`)
  - 첫 테스트(`.record-open` 클릭 → 상세 페이지)를 지운다. 상세 페이지 입구 폐기에 따른 것이다.
  - `test('next moves to the following record')`: 기록 1로 instant 이동 → `.record-layer[data-index="1"] .record-next-btn` 클릭 → `body[data-record="2"]`, URL은 변하지 않는다.
  - `test('next on the last record goes to contact')`: 마지막 기록에서 클릭 → `body[data-scene="back"]`.
  - `test('cover image no longer opens the detail page')`: 커버 클릭 후에도 URL에 `/work/`가 없다.
  - `test('cover sits left of the axis, text right')`(데스크톱 프로젝트만): 기록 0에서 `cover.right <= innerWidth/2 - 40`, `text.left >= innerWidth/2 + 40`이다.
- [ ] **Step 2:** `npx playwright test tests/e2e/work.spec.js` → 새 테스트 FAIL.
- [ ] **Step 3: 마크업 구현.** `main.js`: `renderRecordLayer(r, i, n, { onNext: (k) => k < n - 1 ? app.journey.goToRecord(k + 1) : app.journey.goToLabel('back') })`. `renderWorksList`는 상세 페이지 대신 `goToRecord(i)`로 이동한다.
- [ ] **Step 4: CSS 구현** (가로):
  - `.record-layer`: `grid-template-columns: 1fr 1fr`, 전체 화면을 채운다.
  - 커버: 1열에서 `justify-self: end; margin-right: var(--space-6)`, `align-self: center`. 패널은 `--color-panel`, 안쪽 여백 `clamp(10px,1.2vw,18px)`. `max-height: 62vh; max-width: 40vw`(반쪽의 80%).
  - `.record-fig`: Cormorant 이탤릭 15px, `--color-silver-dim`, 위 여백 `--space-3`.
  - 텍스트: 2열에서 `margin-left: var(--space-6); max-width: 34ch; align-self: center`. 라벨 11px, 자간 `--tracking-label`. 제목 `--font-serif-ko`, `--text-title`, 행간 1.15. `.record-rule`은 48×1px 헤어라인, 위아래 `--space-4`. 요약은 `clamp(16px, 0.6vw + 12px, 20px)`, 행간 1.7, dim. `dl.record-meta`는 2열 그리드로, `dt`는 라벨 스타일, `dd`는 Cormorant 17px.
  - `.record-next`: `position: absolute; right: var(--gutter); bottom: var(--space-6)`, 오른쪽 정렬. 버튼 화살표 선은 44px이고 호버 시 72px이 된다(기존 `.record-open i` 패턴을 옮긴다). `:focus-visible` 아웃라인 1px 실버, offset 6px.
  - 세로 화면(`max-width: 720px`, `max-aspect-ratio: 85/100`): 1열이다. 커버는 축(42vh) 위쪽에 아래 정렬하고 `max-height: 30vh`, 텍스트는 축 아래에 둔다. 요약은 `-webkit-line-clamp: 2`, `.record-next`는 오른쪽 아래.
- [ ] **Step 5: 타임라인 리빌 교체** (`journey.js`의 `layers.forEach`). `fadeIn/fadeOut` 대신 다음을 쓴다.
  - 펼침: 레이어 `autoAlpha` 1과 동시에, 커버 `clipPath: inset(0 0 0 100%) → inset(0 0 0 0%)`(0.45), `.line-in`의 `yPercent: 110 → 0`(0.4, stagger 0.03), `.record-next` opacity 0 → 1.
  - 접힘: 역순(0.3)이다. 커버는 `inset(0 0 0 100%)`로 축 쪽으로 접힌다.
  - 세로 화면의 커버 와이프는 `inset(100% 0 0 0)`(축이 아래쪽에 있으므로)이다. `matchMedia`로 타임라인 생성 시 판정한다.
  - reducedMotion이면 기존처럼 `autoAlpha`만 쓴다.
- [ ] **Step 6:** `npm test && npm run e2e` → 전부 PASS(데스크톱 + iPhone 13).
- [ ] **Step 7:** 커밋 `feat: 분할선 기준 작품 레이아웃 구현`

---

### Task 5: 이음매 조정, 시각 확인, 문서 반영

**Files:**
- Modify (조정만): `src/scenes/journey.js` 타이밍 상수, `src/logic/framing.js`의 `works.r`, `src/logic/axis.js`의 세로 중심
- Modify: `docs/superpowers/specs/2026-12-10-pocketwatch-portfolio-design.md` §5 ④⑤, `.claude/rules/design.md`(시각 배정 줄)

- [ ] **Step 1:** `npm run dev`를 띄우고, ABOUT → 기록 0 → 기록 1 → CONTACT를 천천히 스크롤하며 Playwright로 프레임을 캡처한다. 진입 구간은 최소 4장이다(dial, 관통 중, 모핑 중, 완성). 데스크톱 1440×900과 모바일 390×844 두 가지로 찍는다. 3D 바늘에서 SVG 선으로 넘어갈 때 튀는 부분, 은색이 번쩍이는 부분, 선 굵기가 튀는 부분이 없을 때까지 Task 3의 시작값을 조정한다.
- [ ] **Step 2:** 스펙 §5 ④⑤를 고친다. 확대가 관통으로 이어지는 부분, 바늘이 분할선이 되는 부분, 레이아웃, Ⅲ→Ⅵ→Ⅸ→Ⅻ는 축 숫자와 다이얼 내비에만 남는다는 점, 상세 페이지 입구 보류를 반영한다. 해당 항목에 **[결정] 2026-12-10** 표기를 붙인다. `design.md`의 시각 배정 줄에 "축 숫자·다이얼 내비용"을 덧붙인다.
- [ ] **Step 3:** `npm test && npm run e2e && npm run build` → 전부 통과.
- [ ] **Step 4:** 캡처(데스크톱·모바일 완성 화면, 진입 모핑 중간 1장)를 `captures/2026-12-10_works-axis-*.png`로 저장하고, `.claude/rules/captures.md` 절차대로 Figma 카드로 올린다.
- [ ] **Step 5:** 커밋 `style: 분할선 전환 이음매 조정`, `docs: WORKS 분할선 결정 스펙 반영`(두 커밋으로 나눈다).
