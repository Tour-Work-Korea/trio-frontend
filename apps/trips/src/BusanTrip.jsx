import React from 'react';
import TripHero from './TripHero.jsx';
import {SectionTitle} from './TripSections.jsx';
import {formatPrice} from './model.js';
import {loginHref} from './authModel.js';

const questions = [
  [
    '혼자 신청해도 되나요?',
    '네. 웰컴 드링크와 웰컴 카드로 인사하고, 새해에 해보고 싶은 일을 이야기하며 서로 알아가는 시간이 있어요.',
  ],
  [
    '숙박 없이 프로그램만 참여할 수 있나요?',
    '네. 신청 화면에서 ‘프로그램만 참여’ 옵션을 선택하면 돼요. 숙소에서 1박하려면 숙박 포함 옵션을 선택해주세요.',
  ],
  [
    '모닝러닝 때 꼭 달려야 하나요?',
    '바다 옆을 각자 편한 속도로 걷거나 뛰면 돼요. 돌아와서는 함께 떡국을 먹어요.',
  ],
  [
    '언제, 어디에서 모이나요?',
    '12월 31일 저녁 6시에 부산 해운대 일로와 게스트하우스에서 시작해요. 주소는 부산 해운대구 구남로29번길 32예요.',
  ],
];

export default function BusanTrip({trip, share}) {
  const started = Date.now() >= Date.parse(trip.startDate);
  const applyHref = loginHref({id: trip.partyId, back: '/trips/#busan'});
  const startingPrice = Math.min(
    ...trip.priceOptions.map(option => option.amount),
  );
  return (
    <>
      <main id="trip-main" className="ti-detail ti-busan-detail">
        <TripHero trip={trip} share={share} />
        <section className="nm-at-a-glance" aria-label="여행 핵심 정보">
          <dl className="nm-facts">
            <div>
              <dt>일정</dt>
              <dd>
                {trip.dates}
                <small>{trip.duration} · 저녁 6시 시작</small>
              </dd>
            </div>
            <div>
              <dt>장소</dt>
              <dd>
                {trip.stay.name}
                <small>{trip.stay.address}</small>
              </dd>
            </div>
            <div>
              <dt>참가비</dt>
              <dd>
                {formatPrice(startingPrice)}부터
                <small>프로그램만 참여 가능</small>
              </dd>
            </div>
          </dl>
        </section>

        <section className="ti-places" aria-label="일로와 게스트하우스 공간">
          <figure>
            <img
              src="/trips-assets/ilowa-common-room.jpg"
              alt="일로와 게스트하우스 공용공간과 식탁"
              loading="lazy"
            />
            <figcaption>공용공간</figcaption>
          </figure>
          <figure>
            <img
              src="/trips-assets/ilowa-dormitory.jpg"
              alt="나무 이층 침대가 있는 일로와 게스트하우스 도미토리"
              loading="lazy"
            />
            <figcaption>도미토리</figcaption>
          </figure>
        </section>

        <nav className="nm-section-nav" aria-label="여행 상세 목차">
          <a href="#reviews">숙박 후기</a>
          <a href="#schedule">일정</a>
          <a href="#faq">Q&A</a>
          <a href="#booking">신청 안내</a>
        </nav>

        <section
          className="nm-section ti-busan-photos"
          id="program-photos"
          aria-label="부산 트립 프로그램 사진">
          <figure className="ti-busan-additional-poster">
            <img
              src={trip.additionalPoster}
              alt={trip.additionalPosterAlt}
              width="1080"
              height="1350"
              loading="lazy"
            />
          </figure>
          <figure className="ti-busan-additional-poster">
            <img
              src="/trips-assets/ilowa-new-year-solo.jpg"
              width="1024"
              height="1280"
              alt="혼자 참여해도 괜찮아요. 일로와 식탁에서 함께 이야기를 나눠요."
              loading="lazy"
            />
          </figure>
          <ul className="nm-highlights ti-poster-highlights">
            {trip.highlights.map(item => (
              <li key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <img
                  src={item.image}
                  alt=""
                  width="1024"
                  height="1280"
                  loading="lazy"
                />
              </li>
            ))}
          </ul>
          <figure className="ti-busan-additional-poster ti-busan-closing-poster">
            <img
              src="/trips-assets/ilowa-new-year-closing.jpg"
              width="1024"
              height="1280"
              alt="12월 31일, 일로와에서 만나요. 러닝은 천천히 걸어도 괜찮아요."
              loading="lazy"
            />
          </figure>
        </section>

        <section
          className="nm-section ti-busan-review"
          id="reviews"
          aria-labelledby="busan-review-title">
          <div className="nm-section-heading">
            <h2 id="busan-review-title">일로와 게스트하우스 숙박 후기</h2>
          </div>
          <figure>
            <p className="ti-busan-review-summary">
              객실이 깨끗했고, 화장실 겸 샤워실이 여러 곳 있었어요. 칫솔도
              제공됐어요.
            </p>
            <figcaption>네이버 지도 방문자 리뷰 요약</figcaption>
          </figure>
          <a
            className="nm-text-link"
            href="https://map.naver.com/p/entry/place/1364571486?placePath=%2Freview">
            네이버에서 전체 후기 보기 <span aria-hidden="true">↗</span>
          </a>
        </section>

        <section className="nm-section nm-schedule" id="schedule">
          <SectionTitle title="1박 2일 시간표" />
          {trip.schedule.map(day => (
            <section className="nm-day-panel ti-busan-day" key={day.date}>
              <h3>
                {day.date}
                <span>{day.title}</span>
              </h3>
              <dl>
                {day.entries.map(([time, title, description]) => (
                  <div className="nm-timeline-row" key={time}>
                    <dt>{time}</dt>
                    <dd>
                      {title}
                      <p className="ti-schedule-note">{description}</p>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </section>

        <section className="nm-section" id="faq">
          <SectionTitle title="자주 묻는 질문" />
          {questions.map(([question, answer]) => (
            <details className="nm-more" key={question}>
              <summary>
                {question} <span aria-hidden="true">＋</span>
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>

        <section className="nm-section nm-booking" id="booking">
          <SectionTitle
            title="참가비와 신청"
            subtitle="게딱지 회원에게만 드리는 할인 혜택이에요. 숙박 없이 프로그램만 참여할 수 있어요."
          />
          <p className="nm-price-caption">
            <span>할인가</span>
            <small>1인 기준</small>
          </p>
          <div className="nm-price-grid">
            {trip.priceOptions.map(option => (
              <article className="nm-price-option" key={option.id}>
                <div className="nm-price-top">
                  <h3>{option.name}</h3>
                </div>
                <div className="nm-price-bottom">
                  <span className="nm-price-discount">
                    <small>정가</small>
                    <del>{formatPrice(option.originalAmount)}</del>
                  </span>
                  <strong className="nm-option-price">
                    {formatPrice(option.amount)}
                  </strong>
                </div>
              </article>
            ))}
          </div>
          <div className="nm-inclusions">
            <div>
              <h3>포함 사항</h3>
              <ul>
                <li>
                  웰컴 드링크와 웰컴 카드, 방어 파티, 새해 카운트다운과 신년운세
                </li>
                <li>부산 바다 모닝러닝과 새해 아침 떡국</li>
                <li>숙박 포함 옵션 선택 시 일로와 게스트하우스 1박</li>
              </ul>
            </div>
            <div>
              <h3>불포함 사항</h3>
              <ul>
                <li>프로그램만 참여 옵션에는 숙박이 포함되지 않아요.</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="nm-section nm-stay">
          <SectionTitle title="어디에서 머무나요?" />
          <p className="nm-stay-name">{trip.stay.name}</p>
          <address>{trip.stay.address}</address>
          <a className="nm-text-link" href={trip.stay.url}>
            숙소 자세히 보기 <span aria-hidden="true">↗</span>
          </a>
        </section>
      </main>
      <aside className="nm-booking-bar" aria-label="부산 트립 신청 안내">
        <div>
          <span>{trip.duration} · 1인 할인가</span>
          <span>
            숙박 포함 정가{' '}
            <del>{formatPrice(trip.priceOptions[0].originalAmount)}</del>
          </span>
          <strong>{formatPrice(startingPrice)}부터</strong>
        </div>
        {started ? (
          <button className="nm-button" type="button" disabled>
            신청 마감
          </button>
        ) : (
          <a className="nm-button" href={applyHref}>
            신청하기 <span aria-hidden="true">↗</span>
          </a>
        )}
      </aside>
    </>
  );
}
