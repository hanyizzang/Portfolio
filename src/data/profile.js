// 임시 콘텐츠 (스펙 §11): 사용자가 실제 문구를 주면 교체.
export const profile = {
  name: '홍길동',
  nameEn: 'Gildong Hong',
  role: 'Package & Web UI/UX Designer',
  // 뒷면 각인용 (공백 포함 100자 이내)
  intro: '브랜드와 인터페이스를 설계하는 디자이너. 시간이 지나도 남는 디테일을 새깁니다.',
  email: 'hello@example.com',
  links: [
    { label: 'Behance', href: 'https://example.com/behance' },
    { label: 'Instagram', href: 'https://example.com/instagram' },
  ],
  headline: 'Time, Engraved.',
  // ABOUT 섹션 (2026-12-10 기획 수정: HOME / ABOUT / WORKS / CONTACT)
  about: {
    lead: '오래 두고 볼수록 정확해지는 디자인을 만듭니다.',
    body: [
      '패키지의 손끝 감각과 인터페이스의 흐름을 함께 다룹니다. 형태가 먼저 말하고, 설명은 나중에 따라오도록.',
      '작은 눈금 하나까지 이유가 있는 결과물을 목표로, 리서치부터 마감까지 직접 손을 댑니다.',
    ],
    disciplines: ['Package Design', 'Brand Identity', 'Web UI/UX', 'Interaction', 'Prototyping'],
    facts: [
      { k: 'Based in', v: 'Seoul, KR' },
      { k: 'Since', v: '2020' },
      { k: 'Focus', v: 'Packaging · Digital' },
    ],
  },
};
