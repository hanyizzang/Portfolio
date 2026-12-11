const name = '장한';

export const profile = {
  name,
  nameEn: 'Hanyi Jang',
  role: '패키지, 웹 UI/UX 디자이너',
  roleEn: 'Package & Web UI/UX Designer',
  city: '서울',
  cityEn: 'Seoul',
  utcOffset: 9, // 시계와 상단 시각이 가리키는 시간대 (KST, 서머타임 없음)
  email: 'hoeny540211@naver.com',
  // HOME의 큰 문구. 좁은 화면에서는 줄 단위로 나뉨.
  headline: ['Time,', 'Engraved.'],
  description: `시간을 들여 오래 가는 것을 만드는 패키지, 웹 UI/UX 디자이너 ${name}의 포트폴리오.`,
  links: [
    { label: 'Behance', href: 'https://example.com/behance' },
    { label: 'Instagram', href: 'https://example.com/instagram' },
    { label: 'LinkedIn', href: 'https://example.com/linkedin' },
  ],
  about: {
    lead: '오늘의 변화에서 내일의 가능성을 발견하는 디자이너입니다.',
    skills: ['Illustrator', 'Photoshop', 'Figma', 'Premiere Pro', 'Indesign'],
    education: [
      { school: '홍익디자인고등학교', date: '2023-02', status: '졸업' },
      { school: '경희대학교 시각디자인학과', date: '2023-03', status: '입학' },
    ],
    designFields: ['UI/UX Design', 'Brand Design', 'Package Design'],
  },
  contact: {
    roleEn: 'UI/UX & Brand & Package Designer',
    // 시계 뒷면에 새기는 한 문장 (공백 포함 40자 안팎)
    engraving: '시간 내주시면, 시간 들여 답하겠습니다.',
  },
};
