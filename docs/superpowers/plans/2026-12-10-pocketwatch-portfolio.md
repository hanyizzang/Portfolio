> **대체됨 (2026-12-11)**: 사이트를 처음부터 다시 만들면서 `docs/superpowers/specs/2026-12-11-time-dial-redesign-design.md`가 이 문서를 대체함. 시계 모델 규격(§9)만 유효.

# 회중시계 인터랙티브 포트폴리오 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 은색 헌터 케이스 회중시계를 중심으로 한 스크롤 여정형 3D 포트폴리오 사이트(로딩 → 용두 → 진자 + 핵심 문구 → 숫자판 확대 → 기록 → 뒷면 각인 → 순환)를 GitHub Pages에 배포한다.

**Architecture:** Vite 단일 앱(SPA, History API). Three.js 캔버스 하나가 시계와 WebGL 텍스트를 그리고, 기록, 내비게이션, 상세 페이지는 그 위의 DOM 레이어로 그린다. GSAP 마스터 타임라인 하나가 카메라, 바늘, DOM 레이어, 소리를 스크롤 위치에 묶는다. 수치 로직(진자, 시각, 라우팅, 품질 단계, 데이터 검증)은 순수 함수로 분리해 단위 테스트하고, 연출은 `body[data-scene]`과 디버그 쿼리(`?debug&freeze=`)로 Playwright e2e 테스트를 한다.

**Tech Stack:** Vite, three, gsap(ScrollTrigger), troika-three-text, Vitest, @playwright/test, @gltf-transform/cli. 패키지는 설치 시점의 최신 안정 버전으로 하고, `package-lock.json`으로 고정한다.

**Spec:** `docs/superpowers/specs/2026-12-10-pocketwatch-portfolio-design.md` — 실행자는 이 계획과 스펙을 함께 읽는다. 장면 번호(⓪~⑦)와 §번호는 스펙 기준이다.

## Global Constraints

- Git: `.claude/rules/git.md`를 따른다. 태스크마다 최신 `main`에서 표기된 브랜치를 열고, 커밋과 PR 제목은 `<type>: <명사형 내용>` 형식으로 한다. push와 PR 생성은 사용자 요청 시에만 한다.
- 배포: GitHub Pages, Vite `base: '/Portfolio/'`. 모든 에셋 경로는 `import.meta.env.BASE_URL` 기준으로 잡는다.
- 배경 `#0A0C14`, 실버 `#C9CCD3`. 문구가 시계와 겹치는 부분의 색은 `#0A0C14`. CSS 변수로만 사용한다(`src/styles/tokens.css`).
- 글꼴 후보: Cormorant Garamond(영문 세리프), Noto Serif KR(한글 명조), Pretendard(본문). 모두 OFL 라이선스이며 woff2로 직접 호스팅한다. 최종 선택은 Task 13의 사용자 확인 후 결정한다.
- 시계 노드 이름 규약(스펙 §9): `PendulumPivot`, `Case`, `Lid`, `Crown`, `Bow`, `Chain`, `Dial`, `HourHand`, `MinuteHand`, `SecondHand`, `Glass`, `Back`. 모든 노드는 `PendulumPivot` 아래에 있다.
- 좌표 규약: glTF 기준 Y-up이고 시계 앞면은 +Z를 향한다(Blender에서는 앞면이 −Y, 즉 Front 뷰를 향하게 두고 기본 설정으로 내보내면 된다). 바늘은 로컬 Z축 음의 방향으로 회전하며(앞에서 보면 시계 방향), 각도 0은 12시다.
- 렌더러 픽셀 비율 상한: 터치 기기 1.5, 데스크톱 2.
- 기록 개수는 3 또는 4. 시각 배정은 4개면 `[3,6,9,12]`, 3개면 `[4,8,12]`이다.
- 자기소개(각인)는 공백 포함 100자 이내.
- 외부 API 키(GPT, Meshy, Higgsfield)는 `.env.local`(gitignore)에만 두고 Node 스크립트에서만 읽는다. `VITE_` 접두어를 쓰거나 클라이언트 번들에 포함하는 것은 금지한다.
- 음원은 CC0만 사용하고, 출처를 `public/audio/LICENSES.md`에 기록한다.
- 장면 상태는 `document.body.dataset.scene` ∈ `loading | intro | hero | zoom | record | back | end | work | fallback`으로 노출하고, 현재 기록 인덱스는 `dataset.record`로 노출한다. e2e 테스트가 이 값에 의존한다.
- `?debug`일 때만 `window.__debug`를 노출한다(프로덕션에서는 쿼리 없이 접근 불가). 멤버와 추가하는 Task: `lidOpenCount`, `lidOpen()`, `audioPlays(name)` (T6), `handAngles()` (T5), `pendulumTheta()`, `sampleHeadline()`, `headlineMaskSize` (T7), `journey`, `hourForRecord(i)` (T8), `engraving` (T10), `avgFrameMs` (T11).
- e2e 스펙 파일은 `src/data/records.js`와 `src/data/profile.js`를 직접 import해서 기대값으로 쓴다.

## Review Focus

1. **빠른 스크롤과 역스크롤:** 기록 구간을 빠르게 지나가거나 거꾸로 올려도 바늘은 현재 기록의 시각에 정확히 멈춰야 하고, 틱 소리가 겹쳐 터지면 안 된다. → Task 8 `journey.spec.js`의 `fast scroll lands on correct record`, Task 6 `audio.test.js`의 `throttles repeated plays`.
2. **탭 전환 후 복귀:** 백그라운드에서 돌아오면 dt가 몇 초로 튀는데, 진자가 폭주하면 안 된다. → Task 3 `pendulum.test.js`의 `huge dt is clamped`.
3. **용두를 연타하거나 로딩 중에 클릭:** 뚜껑은 한 번만 열리고, 로딩 중 클릭은 무시해야 한다. → Task 6 `intro.spec.js`의 `crown ignores clicks before ready and double clicks`.
4. **없는 slug로 직접 접속하거나 잘못된 경로:** 멈춘 시계 404가 나와야 한다. → Task 4 `router.test.js`, Task 9 `work.spec.js`의 `unknown slug shows 404`.
5. **모바일 회전이나 창 크기 변경:** 문구 마스크 렌더 타깃과 레이아웃이 새 크기를 따라가야 한다. → Task 7 `hero.spec.js`의 `mask follows resize`.

---

## File Structure

```
index.html                    단일 진입점 (DOM 레이어 골격 포함)
404.html                      멈춘 시계 404
vite.config.js                base, test 설정
playwright.config.js          데스크톱 + 모바일(iPhone 13) 프로젝트
.github/workflows/deploy.yml  빌드 → prerender → Pages
scripts/prerender.mjs         dist/work/<slug>/index.html 생성 (메타, OG)
scripts/optimize-model.mjs    gltf-transform 압축 래퍼
scripts/gen-image.mjs         GPT 이미지 API 호출 (로컬 전용)
scripts/blender/build_watch.py  시계 모델 생성 (Blender MCP로 실행)
scripts/blender/check_watch.py  시계 규격 검사
assets-src/                   Blender 원본, raw glb (gitignore)
public/models/watch.glb       (Task 12에서 추가)
public/env/studio.hdr         Poly Haven CC0 HDRI
public/audio/*.mp3 + LICENSES.md
public/fonts/*.woff2
src/main.js                   부트: WebGL 감지 → 라우트 → 씬 시작
src/state.js                  setScene(name), setRecord(i) — dataset 갱신
src/data/records.js           기록 배열 + validateRecords
src/data/profile.js           이름, 자기소개, 연락처, 핵심 문구
src/logic/clock.js            handAngles, hourSlots, angleForHour
src/logic/pendulum.js         createPendulum, stepPendulum
src/logic/router.js           parseRoute, workPath
src/logic/prefs.js            loadMuted, saveMuted
src/logic/quality.js          pickTier
src/three/stage.js            renderer, camera, env, resize, loop, pause
src/three/watch.js            REQUIRED_NODES, validateWatch, createWatchRig
src/three/placeholderWatch.js 규약을 만족하는 임시 시계
src/three/headline.js         WebGL 문구 + 실루엣 마스크
src/three/engraving.js        뒷면 각인 텍스처 + 스윕 셰이더
src/scenes/loader.js          ⓪ SVG 초침 로딩
src/scenes/intro.js           ①② 용두, 뚜껑
src/scenes/hero.js            ③ 진자, 현재 시각
src/scenes/journey.js         ④⑤⑥⑦ 마스터 타임라인
src/ui/dialNav.js             숫자판 내비게이션
src/ui/recordLayer.js         기록 2D 레이어
src/ui/workPage.js            상세 페이지 + 원형 전환
src/ui/loupe.js               루페 커서
src/ui/muteButton.js          음소거 버튼 + M 키
src/ui/fallback.js            WebGL 미지원 대체 화면
src/audio/audio.js            AudioEngine
src/styles/tokens.css, base.css, layers.css, work.css
tests/unit/*.test.js          Vitest
tests/e2e/*.spec.js           Playwright
```

---

### Task 0: Blender 시계 기본 모델 제작 (Blender MCP)

Task 1~11과 독립적이므로 병렬로 진행할 수 있다. Blender MCP 도구가 로드된 세션에서 실행한다. 모델은 스크립트로 처음부터 재생성할 수 있게 만들고, 사용자는 결과 `.blend`에서 형태와 문양을 다듬는다.

**Files:**
- Create: `scripts/blender/build_watch.py`(전체 모델 생성), `scripts/blender/check_watch.py`(규격 검사), `scripts/gen-image.mjs`, `assets-src/ornament/acanthus-height.png`
- Output (커밋 안 함, `assets-src/`는 gitignore): `assets-src/watch/watch.blend`, `assets-src/watch/watch-raw.glb`

**Interfaces:**
- Produces:
  - `build_watch.py` — 빈 장면에서 실행하면 스펙 §9 규격의 시계 전체를 생성한다. 상단 상수 `CASE_DIAMETER = 0.050`(m), `CASE_THICKNESS = 0.014`, `CHAIN_LENGTH = 0.40`, `HINGE = '6'`(경첩 6시 방향, 뚜껑은 아래로 열림 — 레퍼런스와 동일).
  - `check_watch.py` — 출력: `MISSING: [...]`, `TRIS: <n>`, `PIVOTS: {name: (x,y,z)}`, `ORIENT: ok|fail`(Dial 법선 −Y, 12시 +Z), `PARENT: ok|fail`(전부 `PendulumPivot` 하위). 위반이 있으면 마지막 줄에 `FAIL`, 없으면 `PASS`.
  - `node scripts/gen-image.mjs "<prompt>" <out.png> [--size 1024x1024]` — `.env.local`의 `OPENAI_API_KEY`로 GPT 이미지 API를 호출한다. 키가 없으면 명확한 오류와 함께 종료한다.
  - `assets-src/watch/watch-raw.glb` — Task 12의 입력.

- [ ] **Step 1:** Blender MCP 연결을 확인한다(`get_scene_info`). `.gitignore`에 `assets-src/`, `*.blend`, `*.blend1`, `.env*`가 없으면 추가한다(Task 1보다 먼저 실행될 수 있으므로 파일이 없으면 생성).
- [ ] **Step 2:** `check_watch.py`를 먼저 작성하고, 빈 장면에서 실행한다. 기대 결과: `MISSING`에 12개 전부, 마지막 줄 `FAIL`.
- [ ] **Step 3:** `build_watch.py`를 부품 단위로 작성한다. 한 부품을 추가할 때마다 MCP로 실행하고 뷰포트 스크린샷으로 확인한다.
  - `PendulumPivot`: 체인 맨 위 끝에 Empty, 모든 부품의 루트.
  - `Case`: 회전체(lathe). 레퍼런스처럼 두툼한 베젤 링. `Back`: 케이스 뒷면의 별도 원판, 매끈한 평면(각인용).
  - `Lid`: 돔형 덮개. 원점은 경첩 축(6시 방향 가장자리), 뚜껑이 닫힌 상태로 둔다.
  - `Crown`: 세로 홈이 있는 원통(12시 위). `Bow`: 원환 고리.
  - `Dial`: 은색 원판. 로마 숫자 Ⅰ~Ⅻ와 분 눈금은 2K 다이얼 텍스처로 처리한다(블랙 #111, 세리프). 텍스처는 Blender 안에서 Python으로 이미지에 그려 생성한다. 메시로 만들지 않는다(삼각형 절약).
  - `HourHand`, `MinuteHand`, `SecondHand`: 레퍼런스와 같은 장식형 블랙 바늘. 커브를 extrude하고 메시로 변환한다. 원점은 숫자판 중심, 12시를 가리키는 상태로 둔다.
  - `Glass`: 얇은 돔. 투과 재질.
  - `Chain`: 링크 하나를 곡선을 따라 배열한 뒤 적용, join해서 통짜 메시 하나로 만든다. `Bow`에서 위로 `CHAIN_LENGTH`만큼 이어지게 한다.
  - 재질: 은(metallic 1, roughness 0.22), 다이얼 은(roughness 0.35), 바늘 블랙, 유리. 모두 Principled BSDF로, glTF로 내보낼 수 있는 범위만 사용한다.
- [ ] **Step 4:** 문양을 만든다. `gen-image.mjs`로 아칸서스 문양의 흑백 높이맵(이음매 없이 반복되는 띠, 흰색이 돌출)을 생성한다. **사용자에게 이미지를 보여주고 승인을 받는다.** 승인 후 Blender에서 높이맵을 노멀맵(2K)으로 변환해 `Case` 베젤과 `Lid` 바깥면에 적용한다. 지오메트리는 늘리지 않는다.
- [ ] **Step 5:** HDRI를 적용한다. Poly Haven 스튜디오 HDRI(Task 5와 같은 것)를 월드에 적용하고, 앞면, 뚜껑 열림, 뒷면 세 가지 뷰를 렌더해 사용자에게 보여준다. 피드백에 따라 `build_watch.py` 상수와 형태를 고쳐 다시 생성한다.
- [ ] **Step 6:** `check_watch.py`를 실행한다. 기대 결과: `MISSING: []`, `TRIS` ≤ 150000, `ORIENT: ok`, `PARENT: ok`, 마지막 줄 `PASS`.
- [ ] **Step 7:** 기본 설정(+Y Up)으로 `assets-src/watch/watch-raw.glb`를 내보내고, `watch.blend`를 저장한다. 사용자에게 `.blend` 위치를 알리고, 형태나 문양을 직접 다듬어도 된다고 안내한다. 다듬은 뒤에는 Step 6~7을 다시 실행한다.
- [ ] **Step 8:** 커밋한다. `asset: 시계 기본 모델 생성 스크립트 작성` (브랜치 `asset/task-00-watch-model`). 커밋 대상은 `scripts/blender/*.py`, `scripts/gen-image.mjs`, `assets-src/ornament/acanthus-height.png`를 강제 추가(`git add -f`)한 것, `.gitignore`. 원본 높이맵은 재현성을 위해 예외로 커밋한다.

---

### Task 1: 프로젝트 골격, 디자인 토큰, 배포 파이프라인

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `.gitignore`, `src/main.js`, `src/state.js`, `src/styles/tokens.css`, `src/styles/base.css`, `public/fonts/*`, `.github/workflows/deploy.yml`, `playwright.config.js`, `tests/e2e/smoke.spec.js`

**Interfaces:**
- Produces: `setScene(name: string): void`, `setRecord(i: number|null): void` in `src/state.js`. npm 스크립트는 `dev`, `build`(= `vite build && node scripts/prerender.mjs`, prerender는 Task 9 전까지 no-op 파일), `test`(vitest run), `e2e`(playwright test).

- [ ] **Step 1:** `npm create vite@latest . -- --template vanilla`로 생성한 뒤 데모 파일을 지운다. three, gsap, troika-three-text를 설치하고, 개발 의존성으로 vitest, @playwright/test, @gltf-transform/cli를 설치한다. `.gitignore`에 `node_modules`, `dist`, `.env*`, `test-results`, `playwright-report`, `assets-src/`, `*.blend`, `*.blend1`을 넣는다(Task 0이 먼저 만든 항목이 있으면 합친다).
- [ ] **Step 2:** `vite.config.js`에 `base: '/Portfolio/'`과 `test: { include: ['tests/unit/**/*.test.js'] }`를 설정한다. `playwright.config.js`는 `webServer: npm run dev`를 쓰고, 프로젝트는 `Desktop Chrome`과 `iPhone 13` 두 개를 둔다. baseURL은 `http://localhost:5173/Portfolio/`.
- [ ] **Step 3:** `tokens.css`에 Global Constraints의 색, 글꼴 패밀리 3종, 간격 스케일을 CSS 변수로 정의한다. `@font-face`는 `public/fonts`의 woff2를 가리키고, `font-display: swap`을 쓴다. Noto Serif KR과 Pretendard는 KS X 1001 범위로 서브셋한 파일을 사용한다.
- [ ] **Step 4:** `index.html`은 `<canvas id="stage">`, `<div id="layers">`(nav, record, work, ui), `<button id="mute">`를 갖고, `lang="ko"`로 둔다. `main.js`는 `setScene('loading')`만 호출한다.
- [ ] **Step 5: e2e 스모크 테스트를 작성한다**

```js
test('boots into loading scene', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'loading');
  await expect(page.locator('canvas#stage')).toBeVisible();
});
```
- [ ] **Step 6:** `npx playwright install chromium` 후 `npm run e2e`를 실행한다. 기대 결과: 2 passed(데스크톱, 모바일).
- [ ] **Step 7:** `deploy.yml`을 작성한다. push to `main` → `npm ci` → `npm run build` → `actions/upload-pages-artifact`(dist) → `actions/deploy-pages`. 이 단계에서는 push하지 않는다(Pages 활성화와 첫 push는 Task 13에서 사용자 확인 후 진행).
- [ ] **Step 8:** 커밋한다. `chore: 프로젝트 골격 및 배포 파이프라인 구성` (브랜치 `chore/task-01-scaffold`)

---

### Task 2: 시각 계산과 기록 데이터

**Files:**
- Create: `src/logic/clock.js`, `src/data/records.js`, `src/data/profile.js`, `tests/unit/clock.test.js`, `tests/unit/records.test.js`

**Interfaces:**
- Produces:
  - `handAngles(date: Date) -> { hour: number, minute: number, second: number }` — 라디안, 12시가 0이고 시계 방향이 양수. 시침은 분을, 분침은 초를 반영한다.
  - `hourSlots(n: number) -> number[]` — `12/n*k` (k=1..n). n이 12의 약수가 아니면 throw.
  - `angleForHour(h: number) -> number` — `(h % 12) / 12 * 2π`.
  - `records: Record[]`, `Record = { slug, title, category, year, month, summary, cover: { src, alt }, blocks: Block[] }`, `Block = { type: 'image', src, alt } | { type: 'video', src, poster } | { type: 'link', href, label } | { type: 'text', body }`
  - `validateRecords(list) -> string[]` (오류 메시지 목록)
  - `profile = { name, intro, email, links: [{ label, href }], headline }`

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```js
test('handAngles at 3:00:00', () => {
  const a = handAngles(new Date(2026, 0, 1, 15, 0, 0));
  expect(a.hour).toBeCloseTo(Math.PI / 2);
  expect(a.minute).toBeCloseTo(0);
});
test('hour hand includes minutes', () => {
  expect(handAngles(new Date(2026, 0, 1, 6, 30, 0)).hour).toBeCloseTo((6.5 / 12) * 2 * Math.PI);
});
test('hourSlots', () => {
  expect(hourSlots(4)).toEqual([3, 6, 9, 12]);
  expect(hourSlots(3)).toEqual([4, 8, 12]);
  expect(() => hourSlots(5)).toThrow();
});
test('angleForHour(12) is 0', () => expect(angleForHour(12)).toBe(0));
```
```js
test('placeholder records are valid', () => expect(validateRecords(records)).toEqual([]));
test('rejects count outside 3..4, duplicate slug, bad slug, intro > 100', () => {
  const r = records[0];
  expect(validateRecords([r, r])).toContain('count must be 3 or 4');
  expect(validateRecords([r, r, r]).some(e => e.includes('duplicate slug'))).toBe(true);
  expect(validateRecords([{ ...r, slug: 'Bad Slug' }, records[1], records[2]]).some(e => e.includes('slug'))).toBe(true);
});
test('profile intro within 100 chars', () => expect([...profile.intro].length).toBeLessThanOrEqual(100));
```
- [ ] **Step 2:** `npm test`를 실행한다. 기대 결과: FAIL(모듈 없음).
- [ ] **Step 3:** `clock.js`와 `records.js`를 구현한다. 슬러그 패턴은 `^[a-z0-9-]+$`. 임시 기록 4개를 넣는다: `package-design`(패키지), `web-ui-1`, `web-ui-2`, `untitled`. 커버는 `public/records/placeholder-*.webp`(중립 회색, Task 13에서 실제 작업물로 교체). `profile.js`에는 임시 이름, 100자 이내 임시 소개, 임시 이메일, 임시 핵심 문구 `"Time, Engraved."`를 넣는다.
- [ ] **Step 4:** `npm test`를 실행한다. 기대 결과: PASS.
- [ ] **Step 5:** 커밋한다. `feat: 시각 계산 및 기록 데이터 구현` (브랜치 `feat/task-02-clock-data`)

---

### Task 3: 감쇠 진자

**Files:**
- Create: `src/logic/pendulum.js`, `tests/unit/pendulum.test.js`

**Interfaces:**
- Produces: `createPendulum({ theta0 = 0.45, length = 1.2, damping = 0.35, floor = 0.03 } = {}) -> { theta, omega, params }`, `stepPendulum(p, dt) -> p` (in-place로 갱신하고 같은 객체를 반환), `nudge(p, impulse: number) -> p`.

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```js
const run = (p, seconds) => { for (let t = 0; t < seconds; t += 1 / 60) stepPendulum(p, 1 / 60); return p; };
const amp = (p, seconds) => { let m = 0; for (let t = 0; t < seconds; t += 1 / 60) { stepPendulum(p, 1 / 60); m = Math.max(m, Math.abs(p.theta)); } return m; };

test('decays', () => expect(amp(run(createPendulum(), 10), 3)).toBeLessThan(0.2));
test('never fully stops (floor)', () => expect(amp(run(createPendulum(), 120), 3)).toBeGreaterThan(0.02));
test('huge dt is clamped', () => {
  const p = createPendulum();
  stepPendulum(p, 5);
  expect(Math.abs(p.theta)).toBeLessThanOrEqual(0.45 + 1e-6);
  expect(Number.isFinite(p.omega)).toBe(true);
});
test('nudge adds swing', () => {
  const p = run(createPendulum(), 120);
  nudge(p, 1.0);
  expect(amp(p, 2)).toBeGreaterThan(0.1);
});
```
- [ ] **Step 2:** `npm test -- pendulum`을 실행한다. 기대 결과: FAIL.
- [ ] **Step 3:** 구현한다. θ'' = −(g/L)·sinθ − c·θ' (g = 9.81)를 semi-implicit Euler로 적분하고, dt는 `min(dt, 1/30)`으로 자른 뒤 1/240 이하 서브스텝으로 나눈다. 진폭 바닥 유지는 이렇게 한다: θ가 0을 지나갈 때 현재 에너지가 floor 진폭에 해당하는 에너지보다 작으면 omega를 그 에너지에 맞게 보정한다.
- [ ] **Step 4:** `npm test -- pendulum`을 실행한다. 기대 결과: PASS.
- [ ] **Step 5:** 커밋한다. `feat: 감쇠 진자 구현` (브랜치 `feat/task-03-pendulum`)

---

### Task 4: 라우팅, 환경설정, 품질 단계

**Files:**
- Create: `src/logic/router.js`, `src/logic/prefs.js`, `src/logic/quality.js`, `tests/unit/router.test.js`, `tests/unit/prefs.test.js`, `tests/unit/quality.test.js`

**Interfaces:**
- Consumes: `records` (Task 2)
- Produces:
  - `parseRoute(pathname: string, base = '/Portfolio/', slugs: string[]) -> { name: 'home' } | { name: 'work', slug } | { name: 'notFound' }`
  - `workPath(slug, base = '/Portfolio/') -> string` → `/Portfolio/work/<slug>/`
  - `loadMuted(storage = localStorage) -> boolean` (기본값 false, 키는 `pw.muted`), `saveMuted(v, storage)`
  - `pickTier({ dpr, isTouch, avgFrameMs }) -> { name: 'high'|'medium'|'low', pixelRatio, envMapSize }`

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```js
const slugs = ['package-design', 'web-ui-1'];
test.each([
  ['/Portfolio/', { name: 'home' }],
  ['/Portfolio', { name: 'home' }],
  ['/Portfolio/work/web-ui-1/', { name: 'work', slug: 'web-ui-1' }],
  ['/Portfolio/work/web-ui-1', { name: 'work', slug: 'web-ui-1' }],
  ['/Portfolio/work/nope/', { name: 'notFound' }],
  ['/Portfolio/zzz', { name: 'notFound' }],
])('%s', (p, r) => expect(parseRoute(p, '/Portfolio/', slugs)).toEqual(r));
test('workPath', () => expect(workPath('web-ui-1')).toBe('/Portfolio/work/web-ui-1/'));
```
```js
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
test('muted default false, persists', () => { const s = mem(); expect(loadMuted(s)).toBe(false); saveMuted(true, s); expect(loadMuted(s)).toBe(true); });
test('storage throwing -> default', () => expect(loadMuted({ getItem() { throw new Error(); } })).toBe(false));
```
```js
test('touch caps dpr 1.5', () => expect(pickTier({ dpr: 3, isTouch: true, avgFrameMs: 10 }).pixelRatio).toBe(1.5));
test('desktop caps dpr 2', () => expect(pickTier({ dpr: 3, isTouch: false, avgFrameMs: 10 }).pixelRatio).toBe(2));
test('slow frames downgrade', () => {
  expect(pickTier({ dpr: 2, isTouch: true, avgFrameMs: 22 }).name).toBe('medium');
  expect(pickTier({ dpr: 2, isTouch: true, avgFrameMs: 35 })).toMatchObject({ name: 'low', pixelRatio: 1 });
});
```
- [ ] **Step 2:** `npm test`를 실행한다. 기대 결과: FAIL.
- [ ] **Step 3:** 구현한다. 품질 기준값: `avgFrameMs ≤ 20`이면 high(envMapSize 256), `≤ 30`이면 medium(pixelRatio는 상한과 1.25 중 작은 값, envMapSize 128), 그 이상이면 low(pixelRatio 1, envMapSize 64).
- [ ] **Step 4:** `npm test`를 실행한다. 기대 결과: PASS.
- [ ] **Step 5:** 커밋한다. `feat: 라우팅, 음소거 설정, 품질 단계 구현` (브랜치 `feat/task-04-router-prefs`)

---

### Task 5: 3D 무대와 시계 리그 (임시 모델)

**Files:**
- Create: `src/three/stage.js`, `src/three/watch.js`, `src/three/placeholderWatch.js`, `public/env/studio.hdr`, `tests/unit/watch.test.js`

**Interfaces:**
- Consumes: `pickTier` (Task 4)
- Produces:
  - `createStage(canvas) -> { renderer, scene, camera, setTier(tier), onFrame(cb: (dt, t) => void), pause(), resume(), size: { w, h }, onResize(cb) }`. 카메라는 PerspectiveCamera(fov 30)이고 HDRI는 PMREM으로 처리해 `scene.environment`로 쓴다. 배경은 `#0A0C14`에 미세한 노이즈(셰이더 배경 plane)를 깐다. `document.hidden`이면 루프를 멈춘다.
  - `REQUIRED_NODES: string[]` (Global Constraints의 12개)
  - `validateWatch(root: Object3D) -> string[]` (없는 노드 이름 목록)
  - `createPlaceholderWatch() -> Group` (규약을 만족하는 원기둥, 박스 조합. 은 재질 metalness 1, roughness 0.25. 다이얼에는 로마 숫자 CanvasTexture를 쓴다)
  - `loadWatch(url) -> Promise<Group>` (GLTFLoader + DRACOLoader + KTX2Loader + MeshoptDecoder. 실패하면 placeholder를 반환하고 console.warn)
  - `createWatchRig(root) -> { root, pivot, lid, crown, back, hands: { hour, minute, second }, setHandAngles({ hour, minute, second }), setLidOpen(t: 0..1), setCrownGlow(v: 0..1) }`. 뚜껑 열림 각도와 축은 `WATCH_CONFIG = { lidAxis: 'x', lidOpenAngle: -1.95 }` 상수로 두고, Task 12에서 실제 모델에 맞춰 조정한다.

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```js
test('placeholder satisfies node contract', () => expect(validateWatch(createPlaceholderWatch())).toEqual([]));
test('validateWatch reports missing', () => {
  const g = createPlaceholderWatch(); g.getObjectByName('Lid').name = 'Lid.001';
  expect(validateWatch(g)).toEqual(['Lid']);
});
test('all nodes under PendulumPivot', () => {
  const g = createPlaceholderWatch(); const pivot = g.getObjectByName('PendulumPivot');
  for (const n of REQUIRED_NODES.filter(n => n !== 'PendulumPivot')) expect(pivot.getObjectByName(n)).toBeTruthy();
});
test('rig sets hand rotation clockwise', () => {
  const rig = createWatchRig(createPlaceholderWatch());
  rig.setHandAngles({ hour: Math.PI / 2, minute: 0, second: 0 });
  expect(rig.hands.hour.rotation.z).toBeCloseTo(-Math.PI / 2);
});
```
- [ ] **Step 2:** `npm test -- watch`를 실행한다. 기대 결과: FAIL.
- [ ] **Step 3:** 위 Interfaces대로 구현한다. HDRI는 Poly Haven의 CC0 스튜디오 HDRI 1K(예: `studio_small_09`)를 받아 `public/env/studio.hdr`에 둔다. 출처는 `public/env/LICENSES.md`에 기록한다.
- [ ] **Step 4:** `npm test`를 실행한다. 기대 결과: PASS. `main.js`에서 `?debug` 쿼리일 때 임시 시계를 화면 중앙에 띄우고, `npm run dev`로 띄워 Playwright MCP 스크린샷으로 은 반사가 보이는지 확인한다.
- [ ] **Step 5:** 커밋한다. `feat: 3D 무대 및 임시 시계 리그 구현` (브랜치 `feat/task-05-stage-rig`)

---

### Task 6: ⓪ 로딩, ①② 용두와 뚜껑, 소리 엔진, 음소거

**Files:**
- Create: `src/scenes/loader.js`, `src/scenes/intro.js`, `src/audio/audio.js`, `src/ui/muteButton.js`, `public/audio/*.mp3`, `public/audio/LICENSES.md`, `tests/unit/audio.test.js`, `tests/e2e/intro.spec.js`

**Interfaces:**
- Consumes: `createStage`, `loadWatch`, `createWatchRig` (Task 5), `loadMuted/saveMuted` (Task 4), `setScene` (Task 1)
- Produces:
  - `createAudio({ ctxFactory, fetcher }) -> { load(manifest): Promise, unlock(): Promise, play(name, { throttleMs = 0, volume = 1 }): boolean, loop(name): void, stop(name, fadeMs): void, setMuted(bool): void, muted: boolean, unlocked: boolean }`. `play`는 실제로 재생했을 때만 true를 반환한다.
  - 음원 이름: `crown`, `lidOpen`, `tickLoop`, `handTick`, `engrave`, `lidClose`
  - `runLoader(onProgress) -> Promise<{ rig, stage }>` — SVG 초침 진행률. `renderer.compileAsync`까지 포함한다.
  - `runIntro({ rig, audio }) -> Promise<void>` — 용두 클릭을 기다린 뒤 뚜껑을 연다. 완료되면 resolve된다.
  - `mountMuteButton(audio)` — `#mute` 버튼과 `M` 키. `aria-pressed`를 갱신한다.

- [ ] **Step 1: 실패하는 단위 테스트를 작성한다** (가짜 AudioContext 주입)

```js
test('play before unlock does nothing', () => expect(audio.play('crown')).toBe(false));
test('throttles repeated plays', async () => {
  await audio.unlock();
  expect(audio.play('handTick', { throttleMs: 80 })).toBe(true);
  expect(audio.play('handTick', { throttleMs: 80 })).toBe(false);
});
test('muted engine sets master gain to 0', async () => { await audio.unlock(); audio.setMuted(true); expect(fakeGain.gain.value).toBe(0); });
```
- [ ] **Step 2: 실패하는 e2e 테스트를 작성한다**

```js
test('crown ignores clicks before ready and double clicks', async ({ page }) => {
  await page.goto('./?debug&slowload=1500');
  await page.locator('#crown-hit').click({ force: true });
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'loading');
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'intro', { timeout: 10000 });
  await page.locator('#crown-hit').dblclick();
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'hero', { timeout: 5000 });
  expect(await page.evaluate(() => window.__debug.lidOpenCount)).toBe(1);
});
test('mute toggles with M and persists', async ({ page }) => {
  await page.goto('./?debug&skipintro');
  await page.keyboard.press('m');
  await expect(page.locator('#mute')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('#mute')).toHaveAttribute('aria-pressed', 'true');
});
```
- [ ] **Step 3:** `npm test && npm run e2e -- intro`를 실행한다. 기대 결과: FAIL.
- [ ] **Step 4:** 구현한다. 용두 클릭 영역 `#crown-hit`은 용두의 화면 투영 위치를 매 프레임 따라가는 DOM 버튼으로 만든다(키보드 포커스 가능, `aria-label="용두를 눌러 시작"`). 로딩이 끝나기 전에는 `disabled`. 첫 클릭에서 `audio.unlock()` → `crown` → `lidOpen` → `tickLoop`를 재생하고, 뚜껑은 0.6초 back.out 이징으로 연다. 디버그 쿼리는 `debug`(window.__debug 노출), `slowload=<ms>`, `skipintro`(③으로 바로 진입), `freeze=<theta>`(진자 고정). 음원은 CC0 출처(예: Freesound CC0 필터, Pixabay 효과음은 라이선스가 CC0가 아니므로 제외)에서 고르고, mp3 128kbps 모노, 각 50KB 이하로 만든다.
- [ ] **Step 5:** `npm test && npm run e2e -- intro`를 실행한다. 기대 결과: PASS.
- [ ] **Step 6:** 커밋한다. `feat: 로딩, 용두 인트로, 소리 엔진 구현` (브랜치 `feat/task-06-intro-audio`)

---

### Task 7: ③ 메인 — 진자, 현재 시각, 마스크 반전 문구

**Files:**
- Create: `src/three/headline.js`, `src/scenes/hero.js`, `tests/e2e/hero.spec.js`

**Interfaces:**
- Consumes: `createPendulum/stepPendulum/nudge` (Task 3), `handAngles` (Task 2), rig/stage (Task 5), `profile.headline` (Task 2)
- Produces:
  - `createHeadline(stage, rig, text) -> { mesh, setText(text), setVisible(bool), dispose() }`. 시계 실루엣 마스크 렌더 타깃(캔버스 크기의 0.5배)을 매 프레임 갱신하고, troika Text 머티리얼에서 `gl_FragCoord`로 마스크를 샘플링해 `#C9CCD3`과 `#0A0C14` 중 하나를 고른다. 리사이즈하면 렌더 타깃 크기를 다시 맞춘다. 시맨틱용으로 `<h1 class="visually-hidden">`에 같은 문구를 둔다.
  - `startHero({ stage, rig, audio }) -> { stop(): Promise<void> }` — `stop()`은 진자를 0.8초에 걸쳐 θ = 0으로 감쇠시키고 resolve된다(④의 시작 조건).
  - `window.__debug.headlineMaskSize -> [w, h]`

- [ ] **Step 1: 실패하는 e2e 테스트를 작성한다**

```js
test('text over watch is dark, off watch is silver', async ({ page }) => {
  await page.goto('./?debug&skipintro&freeze=0');
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'hero');
  const { over, off } = await page.evaluate(() => window.__debug.sampleHeadline());
  expectColor(over, [10, 12, 20]);   // #0A0C14, 채널당 ±3
  expectColor(off, [201, 204, 211]); // #C9CCD3
});
test('mask follows resize', async ({ page }) => {
  await page.goto('./?debug&skipintro');
  await page.setViewportSize({ width: 800, height: 600 });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__debug.headlineMaskSize)).toEqual([400, 300]);
});
test('hands show current time', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 0, 1, 15, 0, 0));
  await page.goto('./?debug&skipintro');
  expect(await page.evaluate(() => window.__debug.handAngles().hour)).toBeCloseTo(Math.PI / 2, 2);
});
```
`sampleHeadline()`은 `freeze=0`일 때 문구 글리프 내부의 두 지점(시계 중심선 위, 화면 가장자리 쪽)을 `readRenderTargetPixels`로 읽어 `{ over: [r,g,b], off: [r,g,b] }`를 반환하는 디버그 함수다. `expectColor(actual, expected, tol = 3)`는 `tests/e2e/helpers.js`에 둔다.
- [ ] **Step 2:** `npm run e2e -- hero`를 실행한다. 기대 결과: FAIL.
- [ ] **Step 3:** 구현한다. 문구는 시계 앞 레이어(renderOrder 상위, depthTest off)에 둔다. 위치는 화면 하단 1/3이고, 크기는 화면 너비의 약 80%에 맞춘다. 진자 각도는 `PendulumPivot.rotation.z`에 적용하고, 시계 위로 포인터를 빠르게 지나가면 `nudge`한다(데스크톱만). `prefers-reduced-motion`이면 진자를 0.03 rad로 고정한다.
- [ ] **Step 4:** `npm run e2e -- hero`를 실행한다. 기대 결과: PASS. 데스크톱과 모바일 스크린샷을 Playwright MCP로 확인한다.
- [ ] **Step 5:** 커밋한다. `feat: 진자 장면 및 마스크 반전 문구 구현` (브랜치 `feat/task-07-hero`)

---

### Task 8: ④⑤ 확대, 기록 여정, 숫자판 내비게이션

**Files:**
- Create: `src/scenes/journey.js`, `src/ui/dialNav.js`, `src/ui/recordLayer.js`, `src/styles/layers.css`, `tests/e2e/journey.spec.js`

**Interfaces:**
- Consumes: `hourSlots/angleForHour` (Task 2), `records`, `startHero().stop` (Task 7), rig, audio, `setScene/setRecord`
- Produces:
  - `createJourney({ stage, rig, audio, records }) -> { timeline, goToRecord(i, { instant = false } = {}), goToLabel(label, { instant = false } = {}), progressLabel(): string, destroy() }`. 타임라인 라벨: `hero`, `zoom`, `record-0`…`record-{n-1}`, `flip`, `back`, `end`. `back` 라벨은 각인 reveal이 끝난 지점에 둔다. ScrollTrigger는 `scrub: 1`과 섹션 높이로 구동하며, 라벨 사이로 snap한다.
  - `mountDialNav(journey, records)` — 고정된 작은 숫자판. 기록 위치에 로마 숫자 버튼을 둔다(`aria-label`은 기록 제목). 현재 기록은 `aria-current`로 표시한다.
  - `renderRecordLayer(record, index) -> HTMLElement` — 제목, 분야, 연월, 한 줄 설명, 커버. 일련번호 `No. 00{index+1}`. 클릭하면 `openWork(slug)`(Task 9)를 호출한다.
- 바늘: `record-i`에서 분침은 0(12시), 시침은 `angleForHour(slots[i])`. 바늘이 넘어갈 때 `audio.play('handTick', { throttleMs: 80 })`. 기록 인덱스가 바뀔 때만 `setRecord(i)`.

- [ ] **Step 1: 실패하는 e2e 테스트를 작성한다**

```js
test('scroll reaches each record with matching hour', async ({ page }) => {
  await page.goto('./?debug&skipintro');
  for (const [i, h] of [[0, 3], [1, 6], [2, 9], [3, 12]]) {
    await page.evaluate(i => window.__debug.journey.goToRecord(i, { instant: true }), i);
    await expect(page.locator('body')).toHaveAttribute('data-record', String(i));
    expect(await page.evaluate(() => window.__debug.handAngles().hour)).toBeCloseTo(((h % 12) / 12) * 2 * Math.PI, 2);
  }
});
test('fast scroll lands on correct record', async ({ page }) => {
  await page.goto('./?debug&skipintro');
  await page.mouse.wheel(0, 20000); await page.mouse.wheel(0, -9000);
  await page.waitForTimeout(1500);
  const { actual, expected } = await page.evaluate(() => {
    const i = Number(document.body.dataset.record);
    return { actual: window.__debug.handAngles().hour, expected: window.__debug.hourForRecord(i) };
  });
  expect(actual).toBeCloseTo(expected, 2);
  expect(await page.evaluate(() => window.__debug.audioPlays('handTick'))).toBeLessThan(10);
});
test('dial nav jumps to record', async ({ page }) => {
  await page.goto('./?debug&skipintro');
  await page.getByRole('button', { name: records[2].title }).click();
  await expect(page.locator('body')).toHaveAttribute('data-record', '2');
});
```
(`hourForRecord(i)`는 `angleForHour(hourSlots(records.length)[i])`다. 빠른 스크롤 중이라도 skipintro 상태에서는 소리가 unlock되어 있어야 하므로, `skipintro`는 디버그 전용으로 `audio.unlock()`을 바로 호출한다.)
- [ ] **Step 2:** `npm run e2e -- journey`를 실행한다. 기대 결과: FAIL.
- [ ] **Step 3:** 구현한다. ④는 진자가 정지한 뒤(`hero.stop()` 완료) 카메라가 숫자판 정면 근접 거리로 이동하는 1.2초 구간이다. 문구는 같은 구간에서 페이드아웃한다. 기록 레이어 배경은 커버 이미지 주변만 중립 회색 `#1A1C22` 패널로 둔다(색 왜곡 방지). 데스크톱에서는 커버가 화면 높이의 60%, 모바일에서는 너비의 88%를 차지한다.
- [ ] **Step 4:** `npm run e2e -- journey`를 실행한다. 기대 결과: PASS. 모바일 프로젝트에서도 PASS여야 한다.
- [ ] **Step 5:** 커밋한다. `feat: 숫자판 확대 및 기록 여정 구현` (브랜치 `feat/task-08-journey`)

---

### Task 9: 상세 페이지, 원형 전환, 직접 진입, 루페, prerender, 404

**Files:**
- Create: `src/ui/workPage.js`, `src/ui/loupe.js`, `src/styles/work.css`, `scripts/prerender.mjs`, `404.html`, `tests/e2e/work.spec.js`
- Modify: `src/main.js` (라우팅 분기, popstate)

**Interfaces:**
- Consumes: `parseRoute/workPath` (Task 4), `records`, journey (Task 8), `stage.pause/resume`, audio
- Produces:
  - `openWork(slug, { from: { x, y } | null })` — `history.pushState`, `clip-path: circle()` 확장 0.7초, 완료되면 `stage.pause()`, `setScene('work')`.
  - `closeWork()` — 원 축소, `stage.resume()`, `journey.goToRecord(i, { instant: true })`, `history.back()` 또는 replaceState.
  - `mountLoupe(root)` — `(pointer: fine)`일 때만. 180px 원형 렌즈, 2.5배 확대.
  - 직접 진입(`parseRoute` → work): 로딩과 용두 단계를 건너뛰고 상세 페이지를 바로 렌더한다. 3D는 `requestIdleCallback`에서 로드한다. "돌아가기"를 누르면 소리 잠금 상태로 `record-i`에 도착한다(음소거 버튼을 누르면 unlock).
  - `prerender.mjs`: `dist/index.html`을 복제해 `dist/work/<slug>/index.html`을 생성한다(`<title>`: `{title} — {profile.name}`, description, og:title, og:image = 커버). `404.html`도 빌드 입력에 포함한다.

- [ ] **Step 1: 실패하는 e2e 테스트를 작성한다**

```js
test('click record opens work url and back restores record', async ({ page }) => {
  await page.goto('./?debug&skipintro');
  await page.evaluate(() => window.__debug.journey.goToRecord(1, { instant: true }));
  await page.locator('.record-layer[data-index="1"] .record-open').click();
  await expect(page).toHaveURL(/\/work\/web-ui-1\/$/);
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'work');
  await page.goBack();
  await expect(page.locator('body')).toHaveAttribute('data-record', '1');
});
test('direct entry skips intro', async ({ page }) => {
  await page.goto('./work/web-ui-1/');
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'work');
  await expect(page.locator('h1')).toHaveText(records[1].title);
});
test('unknown slug shows 404', async ({ page }) => {
  await page.goto('./work/nope/');
  await expect(page.locator('[data-404]')).toBeVisible();
});
```
- [ ] **Step 2:** `npm run e2e -- work`를 실행한다. 기대 결과: FAIL.
- [ ] **Step 3:** Interfaces대로 구현한다. 개발 서버에서 `/work/*` 경로를 index.html로 보내도록 Vite의 기본 SPA fallback을 쓴다. 404 화면은 앱 안의 `notFound` 라우트와 정적 `404.html`이 같은 마크업(멈춘 시계 SVG, Ⅻ 정지, "이 시간은 존재하지 않습니다", 홈 링크)을 공유한다.
- [ ] **Step 4:** `npm run build && npx vite preview --base /Portfolio/` 후 `/Portfolio/work/web-ui-1/`의 HTML 소스에 og:title이 있는지 curl로 확인한다. 기대 결과: `<meta property="og:title" content="...">`가 출력된다.
- [ ] **Step 5:** `npm run e2e -- work`를 실행한다. 기대 결과: PASS.
- [ ] **Step 6:** 커밋한다. `feat: 상세 페이지 및 원형 전환 구현` (브랜치 `feat/task-09-work-pages`)

---

### Task 10: ⑥ 뒷면 각인, ⑦ 순환 엔딩

**Files:**
- Create: `src/three/engraving.js`, `tests/e2e/back.spec.js`
- Modify: `src/scenes/journey.js` (`flip`, `back`, `end` 구간)

**Interfaces:**
- Consumes: rig.back, `profile` (Task 2), journey, audio
- Produces:
  - `createEngraving(rig, profile) -> { setReveal(t: 0..1), lineCount, emailScreenRect(): DOMRect, dispose() }`. `document.fonts.ready` 이후 2048² CanvasTexture에 원형 레이아웃(이름 / 소개 / 연락처)으로 그리고, `Back` 면 위 0.1mm 앞에 원형 디칼 메시를 둔다. 셰이더 uniform `uReveal`은 줄 단위 밴드로 처리한다. 현재 줄은 왼쪽에서 오른쪽으로 드러나며, 드러나는 경계에 밝은 실버 글로우를 준다. 소개 문구는 캔버스에서 원 안쪽 폭에 맞춰 줄바꿈한다.
  - DOM: `<address class="visually-hidden">`에 같은 정보를 두고, 이메일 위치에 투영된 투명 `<button class="copy-email">`을 둔다. 클릭하면 `navigator.clipboard.writeText` 후 "Copied" 토스트를 1.5초 보여준다.
- 타임라인: `flip`(시계를 Y축으로 π 회전하며 뒷면으로 확대, 원이 화면 짧은 변의 92%를 채움) → `back`(reveal 0→1, 그동안 `engrave` loop, 끝나면 stop) → `end`(앞면으로 복귀, 뚜껑 닫힘 + `lidClose`, "처음으로" 버튼 노출). "처음으로"를 누르면 `goToLabel('hero')`로 가서 뚜껑을 다시 연다(`lidOpen` 소리, 용두 단계 없음).

- [ ] **Step 1: 실패하는 e2e 테스트를 작성한다**

```js
test('back reveals engraving and copies email', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./?debug&skipintro');
  await page.evaluate(() => window.__debug.journey.goToLabel('back', { instant: true }));
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'back');
  await page.locator('.copy-email').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(profile.email);
});
test('end closes lid and restart returns to hero', async ({ page }) => {
  await page.goto('./?debug&skipintro');
  await page.evaluate(() => window.__debug.journey.goToLabel('end', { instant: true }));
  expect(await page.evaluate(() => window.__debug.lidOpen())).toBeLessThan(0.01);
  await page.getByRole('button', { name: '처음으로' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'hero');
});
test('intro text fits circle on mobile', async ({ page }) => {
  await page.goto('./?debug&skipintro');
  expect(await page.evaluate(() => window.__debug.engraving.overflow)).toBe(false);
});
```
- [ ] **Step 2:** `npm run e2e -- back`를 실행한다. 기대 결과: FAIL.
- [ ] **Step 3:** Interfaces대로 구현한다. `overflow`는 캔버스 레이아웃 단계에서 어떤 줄이 원 밖으로 나가면 true가 된다.
- [ ] **Step 4:** `npm run e2e -- back`를 실행한다. 기대 결과: PASS.
- [ ] **Step 5:** 커밋한다. `feat: 뒷면 각인 및 순환 엔딩 구현` (브랜치 `feat/task-10-back`)

---

### Task 11: 품질 단계 적용, 접근성, 대체 화면

**Files:**
- Create: `src/ui/fallback.js`, `public/fallback.webp`, `tests/e2e/a11y.spec.js`
- Modify: `src/main.js`, `src/three/stage.js`, `src/scenes/journey.js`

**Interfaces:**
- Consumes: `pickTier` (Task 4), stage, journey
- Produces: 부팅 후 ③에서 첫 2초 동안 평균 프레임 시간을 측정해 `stage.setTier(pickTier(...))`. `?tier=low` 쿼리로 강제할 수 있다. WebGL2를 쓸 수 없으면 `renderFallback(records, profile)`과 `setScene('fallback')`.

- [ ] **Step 1: 실패하는 e2e 테스트를 작성한다**

```js
test('reduced motion: no pendulum swing, journey still navigable', async ({ browser }) => {
  const page = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage();
  await page.goto('./?debug&skipintro');
  const a = await page.evaluate(() => window.__debug.pendulumTheta());
  await page.waitForTimeout(1000);
  expect(Math.abs((await page.evaluate(() => window.__debug.pendulumTheta())) - a)).toBeLessThan(0.001);
  await page.evaluate(() => window.__debug.journey.goToRecord(2, { instant: true }));
  await expect(page.locator('body')).toHaveAttribute('data-record', '2');
});
test('keyboard reaches crown, nav, mute', async ({ page }) => {
  await page.goto('./?debug');
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'intro', { timeout: 10000 });
  await page.keyboard.press('Tab');
  await expect(page.locator('#crown-hit')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'hero');
});
test('no webgl shows fallback list', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'fallback');
  await expect(page.locator('.fallback a')).toHaveCount(records.length);
});
```
- [ ] **Step 2:** `npm run e2e -- a11y`를 실행한다. 기대 결과: FAIL.
- [ ] **Step 3:** 구현한다. reduced motion에서는 카메라 이동 트윈을 opacity 크로스페이드로 바꾼다(타임라인 생성 시 분기). 포커스 링은 실버 2px 외곽선. `public/fallback.webp`은 Task 12 이후 실제 모델 렌더로 교체하고, 지금은 임시 시계 스크린샷을 쓴다.
- [ ] **Step 4:** `npm run e2e`(전체)를 실행한다. 기대 결과: 전부 PASS.
- [ ] **Step 5:** 커밋한다. `feat: 품질 단계 및 접근성 대응 구현` (브랜치 `feat/task-11-a11y-quality`)

---

### Task 12: Blender 시계 모델 통합 (Task 0 완료 후)

**Files:**
- Create: `scripts/optimize-model.mjs`, `public/models/watch.glb`
- Modify: `src/three/watch.js` (`WATCH_CONFIG`), `src/main.js` (모델 URL)

**Interfaces:**
- Consumes: `validateWatch`, `createWatchRig` (Task 5)
- Produces: `node scripts/optimize-model.mjs <in.glb>` → `public/models/watch.glb`. 처리 내용: `gltf-transform optimize --compress meshopt --texture-compress ktx2 --texture-size 2048`. 출력에 원본/결과 용량, 삼각형 수, `validateWatch` 결과를 출력한다.

- [ ] **Step 1:** Task 0의 `assets-src/watch/watch-raw.glb`(사용자가 다듬었다면 그 최신본)로 `node scripts/optimize-model.mjs assets-src/watch/watch-raw.glb`를 실행한다. 기대 결과: 누락 노드 0개, 삼각형 150k 이하, 파일 8MB 이하. 하나라도 어긋나면 Blender MCP로 원인을 고치고 Task 0 Step 6~7을 다시 실행한다.
- [ ] **Step 2:** `WATCH_CONFIG`(뚜껑 축, 열림 각도, 카메라 거리)를 실제 모델에 맞춘다. `?debug`에서 뚜껑이 경첩을 축으로 열리는지 Playwright 스크린샷으로 확인한다.
- [ ] **Step 3:** `npm run e2e`(전체)를 실행한다. 기대 결과: 전부 PASS. 특히 `hero.spec`의 색 샘플 좌표가 실제 실루엣에서도 유효한지 확인한다.
- [ ] **Step 4:** 모바일 프로젝트에서 ③의 평균 프레임 시간을 `window.__debug.avgFrameMs`로 기록한다. 20ms를 넘으면 텍스처 해상도와 노멀맵 크기부터 낮춘다.
- [ ] **Step 5:** 커밋한다. `asset: Blender 시계 모델 적용` (브랜치 `asset/task-12-watch-model`)

---

### Task 13: 비주얼 마감, 생성 에셋, 사용자 확인, 배포

**Files:**
- Create: `public/og.jpg`, `public/ornament/*.svg`
- Modify: `src/styles/*`, `src/data/records.js`, `src/data/profile.js`

**Interfaces:**
- Consumes: 전체
- Consumes: `scripts/gen-image.mjs` (Task 0), `assets-src/ornament/acanthus-height.png` (Task 0)

- [ ] **Step 1:** 글꼴 비교 시안을 만든다. 핵심 문구와 기록 제목을 후보 조합 2~3개로 렌더링한 페이지를 사용자에게 보여주고, 선택을 받아 `tokens.css`에 반영한다.
- [ ] **Step 2:** 아칸서스 문양 구분선을 만든다. Task 0의 승인된 문양과 같은 스타일로 흑백 라인아트를 생성하고, Adobe `image_vectorize`로 SVG로 바꿔 `public/ornament/`에 둔다. 사용자가 확인한 뒤 적용한다.
- [ ] **Step 3:** OG 이미지(1200×630)를 실제 모델의 ③ 장면 스크린샷 기반으로 만들어 `public/og.jpg`에 둔다.
- [ ] **Step 4:** 사용자에게서 핵심 문구, 기록 콘텐츠, 자기소개, 연락처를 받아 `records.js`와 `profile.js`를 교체한다. `npm test`를 실행한다(검증 함수가 100자 제한과 개수를 확인한다). 기대 결과: PASS.
- [ ] **Step 5:** `npm test && npm run build && npm run e2e`를 실행한다. 기대 결과: 전부 PASS.
- [ ] **Step 6:** 사용자 확인 후 GitHub 레포 Settings → Pages → Source를 "GitHub Actions"로 설정하고(사용자가 직접 하거나 `gh api`로, 사용자 승인 후), `main`을 push한다. Actions 성공 후 `https://hanyizzang.github.io/Portfolio/`를 Playwright로 열어 데스크톱과 모바일 스크린샷을 확인한다.
- [ ] **Step 7:** 커밋한다. `feat: 비주얼 마감 및 콘텐츠 적용` (브랜치 `feat/task-13-finish`)
