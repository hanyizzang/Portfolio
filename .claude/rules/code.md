---
paths:
  - "src/**"
  - "index.html"
  - "vite.config.js"
---

# 코드 규칙

## 구조
- 바닐라 JS(ESM). 프레임워크, TypeScript 도입 금지.
- 폴더 책임: `logic/` 순수 함수(DOM, three 의존 없음) · `three/` 3D(stage, watch, director, engraving) · `ui/` DOM 레이어(render, dial, wheel, cursor) · `data/` 콘텐츠 · `styles/` CSS.
- 계산 로직은 `src/logic/`에 순수 함수로 두고 단위 테스트. `ui/`, `three/` 안에 수식 직접 작성 금지.
- 새 의존성 추가 전에 기존 패키지(three, gsap, lenis)나 브라우저 기능으로 되는지 먼저 확인.

## 불변 규칙
- 에셋 경로는 `import.meta.env.BASE_URL` 기준. `/Portfolio/` 하드코딩 금지.
- 시계의 위치·크기·뚜껑·초침 선 길이는 `logic/poses.js`의 자세(`posesFor`)로만 정함. 스크롤 → 자세 → `three/director.js`가 적용.
- 진입 상태는 `<html class="is-gate">` 하나로 표현 (밤 배경, 스크롤 잠금, 메뉴·문구 숨김). 푸는 곳은 `main.js`의 `enter()`뿐.
- 연락처 구간 길이는 `logic/poses.js`의 `CONTACT`와 CSS `.contact` 높이가 같은 값. 화면에 무엇을 보일지는 `contactPhase()` → `data-phase`.
- 2D 다이얼(`ui/dial.js`)은 `director.screen`(화면 좌표)만 읽음. 3D와 2D가 따로 시각을 계산하지 않음.
- 세로 구성 기준은 한 곳: `logic/poses.js`의 `isPortrait`(가로÷세로 < 1.2)와 CSS의 `(max-aspect-ratio: 6/5)`. 둘을 같이 바꿀 것.
- 스크롤 연동은 `main.js`의 `onScroll` 하나에 묶음. ScrollTrigger 등 별도 스크롤 리스너 추가 금지.
- 마크업은 `ui/render.js`에서만 만들고 문자열은 `esc()`를 거침.
- `window.__debug`는 `?debug`일 때만 노출.
- 색, 글꼴, 간격은 `src/styles/tokens.css`의 CSS 변수만 사용. 하드코딩 색 금지 (difference 합성 레이어의 `#fff`, 셰이더 uniform 제외).

## 성능
- 매 프레임 객체 생성 금지 (Vector3 등은 재사용).
- `document.hidden`이거나 시계가 화면 밖이면 렌더 정지, 복귀 시 dt 상한 적용.
- 모바일 픽셀 비율 상한 1.5, 데스크톱 2.

## 접근성
- 휠의 작업 커버는 실제 링크(`<a>`). 탭으로 옮기면 그 작업이 가운데로 옴.
- `prefers-reduced-motion` 분기 유지 (부드러운 스크롤, 흔들림, 화면 전환, 초침 끊김 끔).
- WebGL2가 없어도 내용과 이동이 모두 동작 (`.no-watch`).
