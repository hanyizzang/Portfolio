---
paths:
  - "tests/**"
  - "src/logic/**"
  - "playwright.config.js"
---

# 테스트 규칙

- 단위: Vitest, `tests/unit/*.test.js`. 실행 `npm test`.
- 로직 변경은 실패하는 테스트 먼저 작성 → 구현 → 통과 확인.
- 기대값은 `src/data/works.js`, `profile.js`에서 import. 테스트에 콘텐츠 하드코딩 금지.
- e2e(Playwright)는 재설계 뒤 아직 없음. `playwright.config.js`는 남아 있으나 `tests/e2e/`가 비어 있음. 추가할 때는 `?debug`의 `window.__debug`(`director.screen`, `wheel.active`)에 의존하고 시간 기반 대기보다 상태 대기 우선.
- 시각 변경은 테스트 통과 후에도 브라우저에서 데스크톱(1440×900), 모바일(390×844) 두 크기로 직접 확인.
- 화면 캡처: 개발 서버를 띄운 뒤 `node scripts/capture.mjs <기준 URL> <접두어>`. 시계가 준비되면 용두를 누르고 화면별(진입, HOME, 작업, About, Contact, 끝, 작업 상세)로 데스크톱·모바일을 `captures/`에 저장.
