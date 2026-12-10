// 임시 콘텐츠: 실제 정보를 받으면 이 파일만 교체.
export const profile = {
  name: '홍길동',
  nameEn: 'Gildong Hong',
  role: '패키지, 웹 UI/UX 디자이너',
  roleEn: 'Package & Web UI/UX Designer',
  city: '서울',
  cityEn: 'Seoul',
  utcOffset: 9, // 시계와 상단 시각이 가리키는 시간대 (KST, 서머타임 없음)
  workHours: [10, 19], // 이 시간대의 작업 시간 (연락처 문구에 사용)
  email: 'hello@example.com',
  // HOME의 큰 문구. 좁은 화면에서는 줄 단위로 나뉨.
  headline: ['Time,', 'Engraved.'],
  description: '시간을 들여 오래 가는 것을 만드는 패키지, 웹 UI/UX 디자이너 홍길동의 포트폴리오.',
  links: [
    { label: 'Behance', href: 'https://example.com/behance' },
    { label: 'Instagram', href: 'https://example.com/instagram' },
    { label: 'LinkedIn', href: 'https://example.com/linkedin' },
  ],
  about: {
    lead: '시간을 들인 디자인은 시간을 견딥니다.',
    body: [
      '패키지와 화면을 만듭니다. 급하게 눈에 띄는 것보다 오래 두고 볼수록 정확해지는 것을 만들려고, 프로젝트마다 시간을 어디에 쓸지부터 정합니다.',
    ],
    // 프로젝트 하나를 열두 시간으로 봤을 때 시간을 쓰는 곳 (from/to는 시)
    process: [
      { from: 0, to: 2, title: '듣기', body: '쓰는 사람과 놓일 자리' },
      { from: 2, to: 5, title: '구조', body: '여는 순서, 넘기는 순서' },
      { from: 5, to: 9, title: '디자인', body: '비례, 글자, 색' },
      { from: 9, to: 12, title: '마감', body: '인쇄 감리, 개발 전달' },
    ],
    experience: [
      { period: '2024 — 현재', place: '프리랜서', role: '패키지, UI/UX 디자이너' },
      { period: '2022 — 2024', place: '스튜디오 온결', role: '브랜드 디자이너' },
      { period: '2020 — 2022', place: '핀테크 스타트업 물결', role: 'UI 디자이너' },
    ],
    recognition: [
      { year: '2026', title: 'iF 디자인 어워드', note: '패키징 부문 본상' },
      { year: '2025', title: '펜타워즈', note: '음료 부문 브론즈' },
      { year: '2024', title: 'GD웹 디자인 어워즈', note: '금융 부문 선정' },
    ],
  },
  contact: {
    // 시계 뒷면에 새기는 한 문장 (공백 포함 40자 안팎)
    engraving: '시간 내주시면, 시간 들여 답하겠습니다.',
    // {time}은 지금 시각으로 바뀜
    statusOn: '서울은 지금 {time}. 작업 중인 시간이라 곧 답장합니다.',
    statusOff: '서울은 지금 {time}. 쉬는 시간이라 다음 날 오전에 답장합니다.',
  },
};
