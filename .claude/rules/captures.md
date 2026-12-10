# 캡처 기록 규칙

작업 중 **비교·확인용 캡처**(전후 비교, 시각 검증, 버그 재현, 모델 렌더 확인 등)는 Figma 기록 파일에 자동으로 올리고 설명을 붙인다. 사용자에게 묻지 않고 바로 저장.

- 기록 파일: [Portfolio 작업 기록](https://www.figma.com/design/nRFWs7FAoLYreDzSZbvpYQ) · fileKey `nRFWs7FAoLYreDzSZbvpYQ` · 페이지 `0:1`
- 제외: 좌표를 찾거나 화면 상태만 보려는 탐색용 캡처, 직전과 같은 상태의 반복 캡처.
- Adobe는 로컬 파일을 자동 업로드할 수 없어(매번 파일 선택창) 사용하지 않음.

## 1. 파일로 저장
이미지만 돌려주는 도구(브라우저 패널 `computer screenshot`, `blender look` 등)는 파일이 없으니 같은 상태를 파일로 다시 남긴다.

- 브라우저: Playwright MCP `browser_take_screenshot`의 `filename`, 또는 `npx playwright screenshot --viewport-size=1440,900 --wait-for-timeout=3000 <URL> captures/<파일>.png`
- Blender: `execute_blender_code`로 렌더/뷰포트 이미지를 `captures/`에 저장
- 경로: `captures/YYYY-MM-DD_<짧은-설명>.png` (gitignore됨, 커밋 금지)
- 비교 캡처는 전/후를 각각 저장하고 이름에 `-before`, `-after`.

## 2. Figma 업로드
1. `create_session`(fileKey 위 값) → 받은 sessionId를 이후 호출에 사용
2. `upload_assets` (fileKey, `count`=캡처 수, `currentPageId: "0:1"`)
3. 받은 `submitUrl`마다:
   `curl -s -X POST -F "file=@captures/<파일>.png;type=image/png" "<submitUrl>"` → 응답의 `placedOnNodeId` 기록

## 3. 설명 카드로 감싸기
`use_figma`(skillNames `figma-use`)로 아래 코드 실행. 상수 4개만 바꾼다.

- `TITLE`: 무엇을 찍었나, 15자 안팎 (예: `히어로 진자 전후 비교`)
- `SUMMARY`: 1~2문장. 무엇을 확인/비교했고 결과가 어땠는지. 명사형으로 끝맺음.
- `META`: `날짜 · 브랜치 · 뷰포트 · 종류(확인|비교|버그|모델)`

```js
const IMG_ID = "<placedOnNodeId>";
const TITLE = "...";
const SUMMARY = "...";
const META = "2026-12-10 · feat/xxx · 1440×900 · 확인";

await figma.loadFontAsync({ family: "Noto Sans KR", style: "Bold" });
await figma.loadFontAsync({ family: "Noto Sans KR", style: "Regular" });
const img = await figma.getNodeByIdAsync(IMG_ID);
const W = 720, page = figma.currentPage;
const others = page.children.filter(n => n.id !== IMG_ID);
const x = others.length ? Math.max(...others.map(n => n.x + n.width)) + 80 : 0;
const card = figma.createAutoLayout('VERTICAL', { name: `${META.split(' · ')[0]} ${TITLE}`, itemSpacing: 12, paddingTop: 24, paddingBottom: 24, paddingLeft: 24, paddingRight: 24, cornerRadius: 12 });
card.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
page.appendChild(card); card.x = x; card.y = 0;
img.resize(W, Math.round(W * img.height / img.width)); img.name = "capture";
card.appendChild(img);
const mk = (chars, style, size, gray) => {
  const t = figma.createText();
  t.fontName = { family: "Noto Sans KR", style }; t.fontSize = size; t.characters = chars;
  t.fills = [{ type: 'SOLID', color: gray ? { r: .45, g: .45, b: .45 } : { r: .1, g: .1, b: .1 } }];
  card.appendChild(t); t.textAutoResize = 'HEIGHT'; t.resize(W, t.height);
  return t.id;
};
return { cardId: card.id, textIds: [mk(TITLE, "Bold", 20), mk(SUMMARY, "Regular", 14), mk(META, "Regular", 12, true)] };
```

전후 비교는 두 카드를 연달아 실행하면 오른쪽으로 나란히 붙는다.

## 4. 보고
작업 끝에 올린 카드 수와 기록 파일 링크를 한 줄로 알린다.
