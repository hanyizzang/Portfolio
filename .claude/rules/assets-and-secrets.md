---
paths:
  - "scripts/**"
  - "public/**"
  - ".env*"
  - ".github/workflows/**"
---

# 에셋, 비밀 정보, 배포 규칙

## API 키
- GPT, Meshy, Higgsfield 키는 `.env.local`에만. Node 스크립트(`scripts/`)에서만 읽음.
- `VITE_` 접두어 금지, 클라이언트 코드에서 키 참조 금지. 키 값을 채팅, 로그, 커밋에 출력 금지.
- 예외: Supabase `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`(publishable)는 공개 전제라 `VITE_`로 번들에 포함. 권한은 RLS로만 제한(`events`는 insert만). `SUPABASE_SERVICE_ROLE_KEY`(secret)는 `scripts/`에서만, `VITE_` 금지.
- 배포 빌드는 GitHub 저장소 Variables의 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`를 씀.
- 생성 API는 사이트에 필요한 에셋이면 사용자에게 묻지 않고 사용 가능. 단, 메인 시계 모델 생성에는 사용 안 함.

## 에셋
- 글꼴: OFL만. npm 패키지(`@fontsource-variable/*`, `pretendard`)로 번들에 포함, 한글은 동적 서브셋.
- 작업 커버(`<slug>-cover.webp`)는 Supabase Storage 공개 버킷 `covers`에. 바꿀 때 `node --env-file=.env.local scripts/upload-covers.mjs <폴더>`(같은 이름 덮어씀, 캐시 하루). 상세 이미지는 `public/project-art/`.
- 테이블 정의는 `supabase/*.sql`. 대시보드 SQL Editor에서 실행.
- 이미지: webp 우선. 작업물 커버는 색 왜곡 없도록 원본 색공간(sRGB) 유지.
- 생성 이미지(문양, OG 등)는 적용 전에 사용자에게 보여주고 확인.

## 배포
- GitHub Pages, GitHub Actions(`deploy.yml`). `main` 머지 시 자동 배포.
- Pages 설정 변경, 첫 배포는 사용자 승인 후.
