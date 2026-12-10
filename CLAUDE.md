# 회중시계 인터랙티브 포트폴리오

은색 회중시계를 중심으로 한 스크롤 여정형 3D 포트폴리오 사이트. 목표는 사이트 자체가 최고 완성도의 대표 작품이 되는 것.

## 기준 문서
- 스펙(승인됨): `docs/superpowers/specs/2026-12-10-pocketwatch-portfolio-design.md`
- 구현 계획: `docs/superpowers/plans/2026-12-10-pocketwatch-portfolio.md`
- 스펙의 **[결정]** 항목은 사용자 결정. 임의 변경 금지, 필요하면 먼저 제안.

## 스택과 명령
- Vite + Three.js + GSAP(ScrollTrigger) + troika-three-text, 바닐라 JS
- `npm run dev` · `npm test`(Vitest) · `npm run e2e`(Playwright) · `npm run build`
- 배포: GitHub Pages (`hanyizzang/Portfolio`, base `/Portfolio/`)

## 핵심 원칙
- 작업은 항상 `main`에서 기능 브랜치를 열어서. 커밋/PR 메시지는 `feat: 진자 물리 구현` 형식.
- 로직은 `src/logic/` 순수 함수 + 테스트 먼저.
- API 키는 `.env.local`에만, 클라이언트 코드에 절대 포함 금지.
- 시계 3D 노드 이름, 방향 규약은 깨지면 전체가 깨짐. 스펙 §9 준수.

## 세부 규칙 (`.claude/rules/`)
| 파일 | 내용 | 로드 |
|---|---|---|
| `git.md` | 브랜치 전략, 커밋/PR 메시지, 템플릿 | 항상 |
| `code.md` | 구조, 불변 규칙, 성능, 접근성 | `src/**` 작업 시 |
| `testing.md` | 단위/e2e 테스트 방식, 디버그 쿼리 | `tests/**`, `src/logic/**` |
| `3d-model.md` | 시계 모델 규격, 압축, Blender MCP | `src/three/**`, 모델 파일 |
| `design.md` | 색, 글꼴, 언어, 콘텐츠 제약 | 스타일, UI, 장면, 데이터 |
| `assets-and-secrets.md` | API 키, 에셋 라이선스, 배포 | `scripts/**`, `public/**` |
| `captures.md` | 비교·확인 캡처를 Figma 기록 파일에 자동 저장 | 항상 (캡처 시 훅이 상기) |
