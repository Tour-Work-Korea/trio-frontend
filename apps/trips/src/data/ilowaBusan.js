export const ilowaBusan = {
  slug: 'busan',
  partyId: 5068,
  contentUrl: 'https://ddakji.kr/contents/5068',
  destination: '부산',
  title: '2027 일로와 새해맞이',
  collaboration: '게딱지 × 일로와 게스트하우스',
  subtitle:
    '올해 마지막 저녁은 방어로, 새해 첫 아침은 바다 옆 러닝과 떡국으로.',
  hero: '/trips-assets/ilowa-new-year-poster.jpg',
  heroAlt: '2027 일로와 새해맞이 공식 포스터',
  dates: '2026.12.31–2027.01.01',
  endDate: '2027-01-01T11:00:00+09:00',
  duration: '1박 2일',
  priceOptions: [
    {id: 2477, name: '숙박 + 프로그램 (여성)', amount: 99000},
    {id: 2478, name: '숙박 + 프로그램 (남성)', amount: 99000},
    {id: 2479, name: '프로그램만 참여', amount: 50000},
  ],
  stay: {
    name: '일로와 게스트하우스',
    address: '부산 해운대구 구남로29번길 32',
    url: 'https://ddakji.kr/guesthouses/90',
  },
  highlights: [
    {
      title: '방어 먹는 저녁',
      description: '웰컴 드링크로 인사를 나누고 다 같이 방어를 먹어요.',
      image: '/trips-assets/ilowa-new-year-dinner.jpg',
    },
    {
      title: '카운트다운과 신년운세',
      description: '자정에 다시 모여 2027년을 맞이하고 새해 첫 운세를 봐요.',
      image: '/trips-assets/ilowa-new-year-countdown.jpg',
    },
    {
      title: '부산 바다 모닝러닝과 떡국',
      description:
        '바다 옆을 각자의 페이스로 걷거나 뛰어요. 숙소에 돌아오면 따뜻한 떡국을 함께 먹어요.',
      image: '/trips-assets/ilowa-new-year-morning.jpg',
    },
  ],
  schedule: [
    {
      date: '12월 31일 (목)',
      title: '올해의 마지막 밤',
      entries: [
        ['18:00', '웰컴 드링크와 웰컴 카드'],
        ['19:00', '서로 알아가는 시간'],
        ['20:00–23:00', '방어 파티'],
        ['23:00', '자유시간'],
      ],
    },
    {
      date: '1월 1일 (금)',
      title: '새해 첫 아침',
      entries: [
        ['00:00', '새해 카운트다운과 신년운세'],
        ['09:30–10:30', '부산 바다 모닝러닝'],
        ['10:30–11:00', '다 같이 떡국 먹기'],
        ['11:00', '체크아웃'],
      ],
    },
  ],
};
