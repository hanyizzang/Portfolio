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
- 생성 API는 사이트에 필요한 에셋이면 사용자에게 묻지 않고 사용 가능. 단, 메인 시계 모델 생성에는 사용 안 함.

## 에셋
- 글꼴: OFL만. npm 패키지(`@fontsource-variable/*`, `pretendard`)로 번들에 포함, 한글은 동적 서브셋.
- 임시 작업 이미지: `node scripts/gen-works.mjs`로 생성(`public/works/<slug>/`). 실제 작업물이 오면 같은 경로에 교체.
- 이미지: webp 우선. 작업물 커버는 색 왜곡 없도록 원본 색공간(sRGB) 유지.
- 생성 이미지(문양, OG 등)는 적용 전에 사용자에게 보여주고 확인.

## 배포
- GitHub Pages, GitHub Actions(`deploy.yml`). `main` 머지 시 자동 배포.
- Pages 설정 변경, 첫 배포는 사용자 승인 후.
