import React from 'react';
import TripHero from './TripHero.jsx';
import {SectionTitle} from './TripSections.jsx';
import {formatPrice} from './model.js';
import {loginHref} from './authModel.js';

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

        <nav
          className="nm-section-nav ti-detail-nav"
          aria-label="여행 상세 목차">
          <a href="#highlights">프로그램</a>
          <a href="#schedule">일정</a>
          <a href="#booking">신청 안내</a>
        </nav>

        <section className="nm-section" id="highlights">
          <SectionTitle
            title="마지막 밤부터 첫 아침까지"
            subtitle="혼자 와도 좋아요. 웰컴 드링크를 마시며 인사하고 올해의 이야기를 나눠요."
          />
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
