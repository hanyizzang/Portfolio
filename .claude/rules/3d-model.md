---
paths:
  - "src/three/**"
  - "public/models/**"
  - "scripts/optimize-model.mjs"
  - "**/*.glb"
  - "**/*.blend"
---

# 3D 모델 규칙

시계 모델 규격의 원본은 이전 스펙(`2026-12-10-pocketwatch-portfolio-design.md`) §9. 요약:

- 노드 이름: `PendulumPivot`, `Case`, `Lid`, `Crown`, `Bow`, `Chain`, `Dial`, `HourHand`, `MinuteHand`, `SecondHand`, `Glass`, `Back`. 모두 `PendulumPivot` 아래.
- 방향: Blender에서 숫자판이 −Y(Front 뷰 정면), 12시가 +Z. glTF 내보내기 기본 설정(+Y Up) → 웹에서 앞면 +Z.
- 회전 기준점: `Lid`는 경첩, 바늘 3개는 숫자판 중심, `PendulumPivot`은 체인 맨 위 끝.
- 바늘 각도: 12시 = 0, 시계 방향 = 로컬 Z 음의 방향.
- 체인은 통짜 메시 하나. 시계와 한 덩어리로 흔들림.
- 예산(2026-12-10 사용자 결정으로 해제): 삼각형 60만, 텍스처 4K, 압축 후 `.glb` 20MB 상한. 열린 시계 베젤과 뚜껑 문양 띠는 이전 모델의 아칸서스(`acanthus-height.png` 노멀맵, 사용자 결정). 다이얼, 숫자, 용두, 고리 비율은 레퍼런스 사진(`assets-src/watch/reference-open.webp`) 기준.
- 압축: `node scripts/optimize-model.mjs <in.glb>` (meshopt + KTX2). 결과는 `public/models/watch.glb`만 커밋.
- 모델 교체 후 `validateWatch()` 누락 노드 0개 확인, `WATCH_CONFIG`(뚜껑 축, 각도) 재조정.
- 조명 환경은 `three/stage.js`에서 코드로 만든 스튜디오(HDRI 파일 없음). 밝기를 바꾸면 은판 배경과 검정 배경 양쪽에서 확인.

## 모델 제작 흐름
- 기본 모델은 `scripts/blender/build_watch.py`로 생성. 헤드리스: `blender -b --factory-startup --python scripts/blender/build_watch.py --python scripts/blender/check_watch.py -- --export` (Blender MCP 없이도 가능). 형태 수정은 `.blend` 직접 편집보다 스크립트 수정 + 재생성 우선.
- 사용자가 `.blend`를 직접 다듬은 뒤에는 스크립트로 재생성하지 말 것 (사용자 작업 덮어씀). 이후 수정은 `.blend`에서.
- 검사: `scripts/blender/check_watch.py` 마지막 줄 `PASS` 확인 후 내보내기.
- 원본 위치: `assets-src/watch/` (커밋 안 함).

## Blender MCP 사용 시
- 애드온 텔레메트리 동의 끔 유지. 외부 생성 기능(Sketchfab, Hyper3D, Meshy 등) 사용 안 함. Poly Haven만 허용.
- 작업 후 뷰포트 스크린샷으로 확인하고 사용자에게 보여줄 것.
