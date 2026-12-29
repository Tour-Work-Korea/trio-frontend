import {regroundJeju} from './regroundJeju.js';

const partyId = 5369;
const datesShort = '1.29 금–1.31 일';
const hero = '/trips-assets/slow-dopamine-2-cover.png';
const registrationOpen = Date.now() < Date.parse('2027-01-29T17:00:00+09:00');

export const regroundJejuSecondSeason = {
  slug: regroundJeju.slug,
  destination: regroundJeju.destination,
  collaboration: regroundJeju.collaboration,
  duration: regroundJeju.duration,
  location: '제주 서귀포 · 덕수리',
  stay: {
    ...regroundJeju.stay,
    address: '제주특별자치도 서귀포시 안덕면 덕수회관로 107',
    images: [
      {
        src: '/trips-assets/workation-space.jpeg',
        alt: '리그라운드 제주 워크스페이스',
      },
      {
        src: '/trips-assets/workation-room.jpeg',
        alt: '리그라운드 제주 침실',
      },
      ...regroundJeju.stay.images,
    ],
  },
  title: '제주 슬로우 도파민 트립 2기',
  subtitle: '잘 쉬고, 잘 놀고, 잘 일하는 제주 2박 3일',
  hero,
  heroAlt: '제주 슬로우 도파민 트립 2기 포스터, 2027년 1월 29일부터 31일까지',
  directoryPoster: hero,
  posterSize: {width: 1080, height: 1350},
  partyId,
  contentUrl: `https://ddakji.kr/contents/${partyId}`,
  registrationOpen,
  recruitmentStatus: registrationOpen ? '2기 모집 중' : '2기 모집 마감',
  year: '2027',
  dates: '2027. 1. 29(금) – 1. 31(일)',
  datesShort,
  checkIn: '1월 29일 17:00–19:00 체크인',
  capacity: 14,
  description:
    '반복되는 일상에서 잠시 벗어나 제주의 자연을 즐기고, 새로운 사람들과 이야기를 나누며 내가 좋아하는 것들을 발견해 보세요. 혼자 떠나도 좋은 2박 3일의 제주 여행에 초대합니다.',
  reviews: [
    {
      author: '예원',
      rating: 5,
      text: '처음 보는 사람들과 재밌는 시간을 보냈습니다..! 잊지 못할 추억 만들어주셔서 감사합니다.',
      photo: {
        src: '/trips-assets/slow-dopamine-review-yewon.jpg',
        alt: '리그라운드에서 함께 찍은 단체 사진',
        width: 3024,
        height: 4032,
      },
    },
    {
      author: '연우',
      rating: 4.9,
      text: '눕는 게 쉼인 줄 알았는데, 다른 쉼도 있다는 걸 직접 경험할 수 있어서 좋았어요.',
      photo: {
        src: '/trips-assets/slow-dopamine-review-yeonwoo.jpg',
        alt: '리그라운드 식탁에 둘러앉아 저녁을 함께하는 사람들',
        width: 1200,
        height: 1600,
      },
    },
  ],
  scheduleOptions: [
    {
      id: partyId,
      days: [
        {day: '01', date: '1.29 금요일'},
        {day: '02', date: '1.30 토요일'},
        {day: '03', date: '1.31 일요일'},
      ],
      scheduleImages: [
        {
          src: '/trips-assets/slow-dopamine-2-days-1-2.png',
          alt: '1일차 17시 체크인과 웰컴키트, 19시 포틀럭 디너. 2일차 9시 사계해안 모닝 러닝과 송악산 컬러워크, 11시 브런치, 12시 향기 명상, 13시 자유 여행 또는 자율 작업, 18시 자유 저녁 또는 유료 바비큐, 19시 30분 리그라운드 나잇.',
        },
        {
          src: '/trips-assets/slow-dopamine-2-day-3.png',
          alt: '3일차 9시 SOLV 바레 클래스, 10시 브런치와 모닝페이지, 이후 체크아웃. 12시 자율 작업. 체크아웃 후에도 워크스페이스를 이용할 수 있어요.',
        },
      ],
    },
  ],
  scheduleNote: '시간과 야외 일정은 현장 상황과 날씨에 따라 달라질 수 있어요.',
  priceOptions: [
    {
      id: 2656,
      partyId,
      name: '2박 3일 참가비',
      dates: datesShort,
      amount: 179000,
      originalAmount: 219000,
    },
  ],
  bookingPoster: {
    src: '/trips-assets/slow-dopamine-2-booking.png',
    width: 1122,
    height: 1402,
    alt: '2기 참가 안내. 2027년 1월 29–31일, 리그라운드 제주, 최대 14명. 정가 219,000원에서 얼리버드 할인으로 179,000원. 숙박과 아침 식사, 프로그램, 워크스페이스, 로컬 지도 포함.',
  },
  inclusions: [
    '리그라운드 2박 3일 숙박과 아침 식사 2회',
    '사계해안 러닝, 송악산 컬러워크, 향기 명상, SOLV 바레 클래스',
    '리그라운드 나잇과 모닝페이지',
    '워크스페이스 이용권과 제주 로컬 맛집·명소 추천 지도',
  ],
  exclusions: ['항공권, 개인 교통비 및 개인 여행 경비', '선택 바비큐 비용'],
  classes: [],
};
