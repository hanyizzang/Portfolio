// 임시 작업물: 브랜드, 문구, 이미지 모두 가상(이미지는 scripts/gen-works.mjs로 생성).
// 실제 작업물을 받으면 이 파일과 public/works/를 교체.
// weeks는 작업 기간(주): 상세 페이지의 보조 다이얼이 가리킴.
// 이미지 src는 public/ 기준 경로 (UI에서 BASE_URL을 붙임). w/h는 원본 비율(레이아웃 자리 확보용).
const WIDE = { w: 1536, h: 1024 };
const TALL = { w: 1024, h: 1536 };
const img = (slug, name, size, alt) => ({ src: `works/${slug}/${name}.webp`, ...size, alt });

export const works = [
  {
    slug: 'dalmuri-tea',
    color: '#1f2f5c', // 휠에서 이 작업을 가리키는 선의 색
    title: 'Dalmuri Tea',
    kind: '패키지 디자인',
    year: 2026,
    summary: '달무리처럼 은은하게 번지는 전통차 브랜드의 패키지 리뉴얼.',
    weeks: 18,
    meta: { client: '달무리 티하우스', role: '패키지 디자인, 아트 디렉션', period: '2026.03 — 2026.07', scope: '틴케이스 3종, 지함 2종, 선물 세트' },
    cover: img('dalmuri-tea', 'cover', WIDE, '남색, 청자색, 아이보리 틴케이스와 지함으로 구성된 달무리 티 패키지'),
    sections: [
      {
        heading: '배경',
        body: ['선물용으로만 팔리던 전통차를 매일 마시는 차로 바꾸고 싶다는 요청에서 시작했습니다. 기존 패키지는 격식이 강해서 혼자 마시려고 사기에는 부담스럽다는 의견이 많았습니다.'],
        images: [img('dalmuri-tea', 'detail-1', WIDE, '달무리 엠보싱이 들어간 남색 틴케이스 뚜껑과 라벨 근접 사진')],
      },
      {
        heading: '접근',
        body: ['달 둘레에 번지는 빛, 달무리를 얇은 선 하나로 줄였습니다. 색은 차 종류마다 한 가지씩만 쓰고, 라벨 종이는 코팅하지 않아 손에 닿는 결이 남도록 했습니다.', '틴케이스는 다 마신 뒤에도 쓸 수 있게 라벨이 깨끗하게 떨어지는 접착 방식을 골랐습니다.'],
        images: [img('dalmuri-tea', 'detail-2', WIDE, '틴케이스 세 개가 종이 트레이에 담긴 선물 세트를 위에서 본 모습')],
      },
      {
        heading: '결과',
        body: ['출시 석 달 만에 온라인 재구매율이 이전 패키지보다 1.8배 높아졌고, 선물 세트가 아닌 단품 판매 비중이 처음으로 절반을 넘었습니다.'],
        images: [],
      },
    ],
  },
  {
    slug: 'onda-bank',
    color: '#2f6fe4', // 휠에서 이 작업을 가리키는 선의 색
    title: 'Onda Bank',
    kind: '모바일 앱 UI/UX',
    year: 2026,
    summary: '숫자가 먼저 보이는 인터넷은행 앱 리디자인.',
    weeks: 22,
    meta: { client: '온다뱅크', role: 'UI/UX 디자인, 디자인 시스템', period: '2025.11 — 2026.04', scope: '홈, 이체, 소비 분석, 컴포넌트 라이브러리' },
    cover: img('onda-bank', 'cover', WIDE, '잔액 홈, 이체, 소비 분석 화면을 보여 주는 스마트폰 세 대'),
    sections: [
      {
        heading: '배경',
        body: ['기능이 늘어나면서 홈 화면에 배너와 메뉴가 쌓였고, 잔액 확인이라는 가장 잦은 행동이 세 번째 스크롤까지 밀려나 있었습니다.'],
        images: [img('onda-bank', 'detail-2', TALL, '이체 확인 화면이 떠 있는 스마트폰 한 대')],
      },
      {
        heading: '접근',
        body: ['사용 기록을 다시 살펴 홈에 남길 것을 잔액, 최근 거래, 이체 세 가지로 줄였습니다. 금액은 화면에서 가장 큰 글자로 두고, 강조색은 누를 수 있는 곳에만 썼습니다.', '컴포넌트는 스물네 개로 정리해 개발팀과 같은 이름으로 부르도록 맞췄습니다.'],
        images: [img('onda-bank', 'detail-1', WIDE, '버튼, 색상, 글자 크기, 카드가 정리된 디자인 시스템 보드')],
      },
      {
        heading: '결과',
        body: ['이체 완료까지 걸리는 시간이 평균 41초에서 23초로 줄었고, 고객센터의 메뉴 위치 문의가 한 분기 만에 30% 감소했습니다.'],
        images: [],
      },
    ],
  },
  {
    slug: 'soom-skincare',
    color: '#6f8468', // 휠에서 이 작업을 가리키는 선의 색
    title: 'Soom Skincare',
    kind: '패키지 · 브랜드 아이덴티티',
    year: 2025,
    summary: '숨 쉬듯 가벼운 비건 스킨케어 라인의 첫 패키지.',
    weeks: 20,
    meta: { client: '숨 코스메틱', role: '브랜드 아이덴티티, 패키지 디자인', period: '2025.05 — 2025.10', scope: '로고, 용기 3종, 단상자, 인쇄 가이드' },
    cover: img('soom-skincare', 'cover', TALL, '세이지색 뚜껑의 반투명 유리병과 엠보싱 단상자로 구성된 숨 스킨케어'),
    sections: [
      {
        heading: '배경',
        body: ['성분은 덜어 냈는데 패키지는 여전히 말이 많았습니다. 브랜드가 내세우는 가벼움이 상자에서도 느껴져야 했습니다.'],
        images: [img('soom-skincare', 'detail-1', WIDE, '숨결 모양 엠보싱이 들어간 미색 단상자 근접 사진')],
      },
      {
        heading: '접근',
        body: ['잉크를 거의 쓰지 않고 형압만으로 로고를 올렸습니다. 글자는 꼭 필요한 정보만 뒷면 한 곳에 모으고, 상자를 펼치면 사용 순서가 보이도록 안쪽에 인쇄했습니다.'],
        images: [img('soom-skincare', 'detail-2', WIDE, '펼친 단상자 전개도와 색상 교정지, 자가 놓인 작업대')],
      },
      {
        heading: '결과',
        body: ['단상자 잉크 사용량을 기존 시안보다 70% 줄였고, 출시 첫 달 편집숍 세 곳에 입점했습니다.'],
        images: [],
      },
    ],
  },
  {
    slug: 'mokryeon-bakery',
    color: '#a8793f', // 휠에서 이 작업을 가리키는 선의 색
    title: 'Mokryeon Bakery',
    kind: '브랜드 아이덴티티 · 패키지',
    year: 2025,
    summary: '목련 한 송이로 기억되는 동네 빵집의 브랜드 키트.',
    weeks: 14,
    meta: { client: '목련 베이커리', role: '브랜드 아이덴티티, 패키지 디자인', period: '2025.01 — 2025.04', scope: '로고, 쇼핑백, 상자, 스티커, 쿠폰' },
    cover: img('mokryeon-bakery', 'cover', WIDE, '크라프트 쇼핑백, 버터색 상자, 스티커, 컵, 명함으로 구성된 목련 베이커리 키트'),
    sections: [
      {
        heading: '배경',
        body: ['십 년 된 동네 빵집이 2호점을 준비하며 처음으로 로고를 만들기로 했습니다. 단골이 낯설어하지 않으면서 새 동네에서도 한눈에 알아볼 표식이 필요했습니다.'],
        images: [img('mokryeon-bakery', 'detail-1', WIDE, '목련 스티커로 봉한 버터색 빵 상자와 크루아상')],
      },
      {
        heading: '접근',
        body: ['가게 앞 목련 나무에서 그림을 가져와 선 하나로 그렸습니다. 도장, 스티커, 테이프처럼 사장님이 직접 찍고 붙일 수 있는 도구 위주로 구성해 인쇄비 부담을 낮췄습니다.'],
        images: [img('mokryeon-bakery', 'detail-2', TALL, '목련 그림이 크게 인쇄된 크라프트 쇼핑백')],
      },
      {
        heading: '결과',
        body: ['2호점 개점 첫 주에 준비한 쇼핑백 이천 장이 모두 나갔고, 포장 사진이 손님들의 후기로 꾸준히 올라오고 있습니다.'],
        images: [],
      },
    ],
  },
  {
    slug: 'haru-planner',
    color: '#c4563a', // 휠에서 이 작업을 가리키는 선의 색
    title: 'Haru Planner',
    kind: '웹 UI/UX',
    year: 2024,
    summary: '하루를 한 화면에 담는 일정 관리 웹 서비스.',
    weeks: 21,
    meta: { client: '하루랩', role: 'UX 리서치, UI 디자인', period: '2024.06 — 2024.11', scope: '주간 보기, 할 일, 반응형 화면, 프로토타입' },
    cover: img('haru-planner', 'cover', WIDE, '주간 일정과 할 일 카드가 보이는 하루 플래너 웹 화면'),
    sections: [
      {
        heading: '배경',
        body: ['달력과 할 일 목록을 따로 쓰는 사람이 대부분이었습니다. 두 가지를 오가는 사이에 놓치는 일이 생긴다는 점이 인터뷰에서 반복해서 나왔습니다.'],
        images: [img('haru-planner', 'detail-2', WIDE, '화면 흐름을 화살표로 이은 와이어프레임 보드')],
      },
      {
        heading: '접근',
        body: ['할 일을 시간표 위로 끌어다 놓으면 일정이 되도록 한 화면에 합쳤습니다. 색은 한 가지만 쓰고, 지금 시각을 가리키는 선을 가장 눈에 띄게 두었습니다.'],
        images: [img('haru-planner', 'detail-1', WIDE, '태블릿과 스마트폰에서 본 하루 플래너 화면')],
      },
      {
        heading: '결과',
        body: ['베타 사용자의 4주 유지율이 52%를 기록했고, 가장 많이 쓰인 기능은 예상대로 끌어다 놓기였습니다.'],
        images: [],
      },
    ],
  },
  {
    slug: 'noir-roastery',
    color: '#4a2f22', // 휠에서 이 작업을 가리키는 선의 색
    title: 'Noir Roastery',
    kind: '패키지 디자인',
    year: 2024,
    summary: '검은 봉투에 동박 한 줄, 로스터리의 원두 패키지.',
    weeks: 12,
    meta: { client: '누아르 로스터리', role: '패키지 디자인', period: '2024.02 — 2024.05', scope: '원두 봉투, 틴케이스, 산지 라벨 체계' },
    cover: img('noir-roastery', 'cover', TALL, '동박 라벨이 붙은 무광 검정 원두 봉투와 틴케이스'),
    sections: [
      {
        heading: '배경',
        body: ['산지가 계절마다 바뀌는데 그때마다 봉투를 새로 찍을 수는 없었습니다. 봉투는 그대로 두고 라벨만 바꾸는 체계가 필요했습니다.'],
        images: [img('noir-roastery', 'detail-1', WIDE, '빛을 받은 동박 글자가 보이는 검정 원두 봉투 라벨 근접 사진')],
      },
      {
        heading: '접근',
        body: ['봉투에는 이름만 동박으로 올리고, 산지 정보는 색 띠 라벨 한 장에 모았습니다. 띠 색만 봐도 진열대에서 원두를 구분할 수 있습니다.'],
        images: [img('noir-roastery', 'detail-2', WIDE, '산지별로 색 띠가 다른 검정 원두 봉투 다섯 개')],
      },
      {
        heading: '결과',
        body: ['라벨 교체만으로 신규 원두를 내놓게 되어 포장 준비 기간이 3주에서 4일로 줄었습니다.'],
        images: [],
      },
    ],
  },
];

export const workBySlug = (slug) => works.find((w) => w.slug === slug) ?? null;
export const nextWork = (slug) => works[(works.findIndex((w) => w.slug === slug) + 1) % works.length];

const REQUIRED = ['slug', 'title', 'kind', 'year', 'weeks', 'summary', 'meta', 'cover', 'sections'];

export function validateWorks(list) {
  const errors = [];
  const seen = new Set();
  for (const w of list) {
    const id = w.slug ?? '(no slug)';
    for (const k of REQUIRED) if (w[k] === undefined || w[k] === '') errors.push(`${id}: missing ${k}`);
    if (typeof w.slug === 'string') {
      if (!/^[a-z0-9-]+$/.test(w.slug)) errors.push(`${id}: invalid slug`);
      if (seen.has(w.slug)) errors.push(`duplicate slug: ${w.slug}`);
      seen.add(w.slug);
    }
    const images = [w.cover, ...(w.sections ?? []).flatMap((s) => s.images ?? [])];
    for (const i of images) if (!i?.src || !i?.alt || !i?.w || !i?.h) errors.push(`${id}: image needs src, alt, w, h`);
  }
  return errors;
}
