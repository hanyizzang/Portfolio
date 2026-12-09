---
paths:
  - "src/**"
  - "index.html"
  - "404.html"
  - "vite.config.js"
---

# 코드 규칙

## 구조
- 바닐라 JS(ESM). 프레임워크, TypeScript 도입 금지.
- 폴더 책임: `logic/` 순수 함수(DOM, three 의존 없음) · `three/` 3D · `scenes/` 장면 연출 · `ui/` DOM 레이어 · `audio/` 소리 · `data/` 콘텐츠.
- 계산 로직은 `src/logic/`에 순수 함수로 두고 단위 테스트. 장면 파일 안에 수식 직접 작성 금지.
- 새 의존성 추가 전에 기존 패키지(three, gsap, troika-three-text)나 브라우저 기능으로 되는지 먼저 확인.

## 불변 규칙
- 에셋 경로는 `import.meta.env.BASE_URL` 기준. `/Portfolio/` 하드코딩 금지.
- 장면 상태는 `src/state.js`의 `setScene()`, `setRecord()`로만 변경 (`body[data-scene]`, `data-record`).
- 연출은 `scenes/journey.js`의 마스터 타임라인 하나에 묶음. 별도 ScrollTrigger 난립 금지.
- 소리는 `audio.play()`로만. 반복 트리거되는 소리는 `throttleMs` 지정.
- `window.__debug`는 `?debug`일 때만 노출.
- 색, 글꼴, 간격은 `src/styles/tokens.css`의 CSS 변수만 사용. 하드코딩 색 금지 (셰이더 uniform 제외, 이 경우 tokens 값과 일치시킬 것).

## 성능
- 매 프레임 객체 생성 금지 (Vector3 등은 재사용).
- `document.hidden`이면 렌더 루프 정지, 복귀 시 dt 상한 적용.
- 모바일 픽셀 비율 상한 1.5, 데스크톱 2.

## 접근성
- 클릭 가능한 3D 요소(용두, 이메일 등)는 투영된 DOM 버튼으로 제공 (포커스, `aria-label`).
- `prefers-reduced-motion` 분기 유지.
- WebGL 텍스트는 같은 내용을 visually-hidden DOM에도 둠.
