---
paths:
  - "tests/**"
  - "src/logic/**"
  - "playwright.config.js"
---

# 테스트 규칙

- 단위: Vitest, `tests/unit/*.test.js`. 실행 `npm test`.
- e2e: Playwright, `tests/e2e/*.spec.js`. 데스크톱 + iPhone 13 두 프로젝트. 실행 `npm run e2e`.
- 로직 변경은 실패하는 테스트 먼저 작성 → 구현 → 통과 확인.
- e2e는 `body[data-scene]`, `data-record`, `window.__debug`(`?debug`)에 의존. 시간 기반 대기(`waitForTimeout`)보다 속성 대기 우선.
- 결정적 테스트용 쿼리: `debug`, `skipintro`, `freeze=<theta>`, `slowload=<ms>`, `tier=low`.
- 색 비교는 `tests/e2e/helpers.js`의 `expectColor` (채널당 ±3).
- 기대값은 `src/data/records.js`, `profile.js`에서 import. 테스트에 콘텐츠 하드코딩 금지.
- 시각 변경은 테스트 통과 후에도 Playwright 스크린샷(데스크톱, 모바일)으로 직접 확인.
