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

## 3. 설명 카드로 감싸서 섹션에 넣기
페이지는 **세션 섹션**(`N · MM-DD 제목 — 브랜치`) 안에 **기능 섹션**(예: `HOME`, `Work · 작업 상세`, `닫힌 뚜껑`)이 위에서 아래로 쌓인 구조. 카드는 기능 섹션 안에서 오른쪽으로 시간순으로 붙는다.

`use_figma`(skillNames `figma-use`)로 아래 코드 실행. 맨 위 상수만 바꾼다.

- `TITLE`: 무엇을 찍었나, 15자 안팎 (예: `히어로 진자 전후 비교`)
- `IMG_NAME`: 이미지 레이어 이름, 12자 안팎. 화면과 상태가 드러나게 (예: `HOME 배경 (전)`, `B안 모바일`)
- `SUMMARY`: 1~2문장. 무엇을 확인/비교했고 결과가 어땠는지. 명사형으로 끝맺음.
- `META`: `날짜 · 브랜치 · 뷰포트 · 종류(확인|비교|버그|모델)`. 날짜와 브랜치로 세션 섹션을 찾는다.
- `GROUP`: 기능 섹션 이름. 먼저 `get_metadata`(페이지 `0:1`)로 해당 세션의 기존 기능 섹션 이름을 확인하고 같은 이름을 쓴다. 없으면 새로 만들어짐.
- `SESSION`: 세션 섹션이 아직 없을 때만 쓰는 짧은 제목 (예: `포트폴리오 리디자인`)

```js
const IMG_ID = "<placedOnNodeId>";
const TITLE = "...";
const IMG_NAME = "...";
const SUMMARY = "...";
const META = "2026-12-11 · feat/xxx · 1440×900 · 확인";
const GROUP = "HOME";
const SESSION = "...";

await figma.loadFontAsync({ family: "Noto Sans KR", style: "Bold" });
await figma.loadFontAsync({ family: "Noto Sans KR", style: "Regular" });
const page = await figma.getNodeByIdAsync("0:1");
await figma.setCurrentPageAsync(page); // 현재 페이지가 이전 호출 상태로 남아 있을 수 있음
const PAD = 80, TOP = 120, GAP = 48, VGAP = 80, SGAP = 240;
const fill = v => [{ type: 'SOLID', color: { r: v, g: v, b: v } }];
const [date, branch] = META.split(' · '), md = date.slice(5);
const bottom = n => n.y + n.height, right = n => n.x + n.width;
const secs = page.children.filter(n => n.type === 'SECTION').sort((a, b) => a.y - b.y);
// 세션 섹션: "N · MM-DD 제목 — 브랜치"
let sess = secs.find(s => s.name.includes(` ${md} `) && s.name.endsWith(`— ${branch}`));
if (!sess) {
  sess = figma.createSection(); sess.name = `${secs.length + 1} · ${md} ${SESSION} — ${branch}`; sess.fills = fill(.96);
  page.appendChild(sess); sess.x = 0; sess.y = secs.length ? Math.max(...secs.map(bottom)) + SGAP : 0;
  sess.resizeWithoutConstraints(PAD * 2, TOP);
}
// 기능 하위 섹션
const subs = () => sess.children.filter(n => n.type === 'SECTION');
let sub = subs().find(s => s.name === GROUP);
if (!sub) {
  const ys = subs().map(bottom);
  sub = figma.createSection(); sub.name = GROUP; sub.fills = fill(.89);
  sess.appendChild(sub); sub.x = PAD; sub.y = ys.length ? Math.max(...ys) + VGAP : TOP;
  sub.resizeWithoutConstraints(PAD * 2, TOP);
}
// 카드
const img = await figma.getNodeByIdAsync(IMG_ID);
const W = img.height > img.width ? 360 : 720; // 세로(모바일) 캡처는 절반 너비
const card = figma.createAutoLayout('VERTICAL', { name: `${date} ${TITLE}`, itemSpacing: 12, paddingTop: 24, paddingBottom: 24, paddingLeft: 24, paddingRight: 24, cornerRadius: 12 });
card.fills = fill(1);
const prev = [...sub.children];
sub.appendChild(card);
img.resize(W, Math.round(W * img.height / img.width)); img.name = IMG_NAME;
card.appendChild(img);
const mk = (chars, style, size, gray) => {
  const t = figma.createText();
  t.fontName = { family: "Noto Sans KR", style }; t.fontSize = size; t.characters = chars;
  t.fills = [{ type: 'SOLID', color: gray ? { r: .45, g: .45, b: .45 } : { r: .1, g: .1, b: .1 } }];
  card.appendChild(t); t.textAutoResize = 'HEIGHT'; t.resize(W, t.height);
  return t.id;
};
const textIds = [mk(TITLE, "Bold", 20), mk(SUMMARY, "Regular", 14), mk(META, "Regular", 12, true)];
card.x = prev.length ? Math.max(...prev.map(right)) + GAP : PAD; card.y = TOP;
// 크기 맞춤: 늘어난 높이만큼 아래 섹션을 밀어냄
const fit = (sec, kids, parentKids) => {
  const oldH = sec.height, oldBottom = bottom(sec);
  sec.resizeWithoutConstraints(Math.max(...kids.map(right)) + PAD, Math.max(...kids.map(bottom)) + PAD);
  const d = sec.height - oldH;
  if (d > 0) parentKids.filter(n => n !== sec && n.y >= oldBottom).forEach(n => { n.y += d; });
};
fit(sub, [...sub.children], subs());
fit(sess, subs(), page.children.filter(n => n.type === 'SECTION'));
return { cardId: card.id, sectionId: sub.id, sessionId: sess.id, textIds };
```

전후 비교는 두 카드를 연달아 실행하면 같은 기능 섹션 안에 나란히 붙는다. 섹션이 커지면 아래쪽 섹션은 자동으로 밀려난다.

## 4. 보고
작업 끝에 올린 카드 수와 기록 파일 링크를 한 줄로 알린다.
