import React from 'react';
import {formatPrice} from './model.js';

export default function BusanTrip({trip, share}) {
  const ended = Date.now() >= Date.parse(trip.endDate);
  return (
    <main id="trip-main" className="td-detail td-busan">
      <section className="td-detail-hero" aria-labelledby="trip-title">
        <div className="td-detail-intro">
          <p className="td-collaboration">{trip.collaboration}</p>
          <h1 id="trip-title">{trip.title}</h1>
          <p>{trip.subtitle}</p>
          <p className="td-detail-date">
            {trip.dates} · {trip.duration}
          </p>
          <div className="td-detail-actions">
            <a className="td-button" href="#booking">
              참가 안내 <span aria-hidden="true">↓</span>
            </a>
            {share}
          </div>
        </div>
        <img
          className="td-detail-poster"
          src={trip.hero}
          alt={trip.heroAlt}
          width="1024"
          height="1280"
          fetchPriority="high"
        />
      </section>

      <nav className="td-section-nav" aria-label="여행 상세 목차">
        <a href="#highlights">프로그램</a>
        <a href="#schedule">시간표</a>
        <a href="#booking">참가 안내</a>
      </nav>

      <section
        className="td-detail-section"
        id="highlights"
        aria-labelledby="highlights-title">
        <h2 id="highlights-title">마지막 밤부터 첫 아침까지</h2>
        <p>
          혼자 와도 좋아요. 웰컴 드링크를 마시며 인사하고 올해의 이야기를
          나눠요.
        </p>
        <div className="td-highlights">
          {trip.highlights.map(item => (
            <article key={item.title}>
              <img
                src={item.image}
                alt=""
                width="1024"
                height="1280"
                loading="lazy"
              />
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section
        className="td-detail-section"
        id="schedule"
        aria-labelledby="schedule-title">
        <h2 id="schedule-title">1박 2일 시간표</h2>
        <div className="td-schedule">
          {trip.schedule.map(day => (
            <article key={day.date}>
              <p>{day.date}</p>
              <h3>{day.title}</h3>
              <dl>
                {day.entries.map(([time, title]) => (
                  <div key={time}>
                    <dt>{time}</dt>
                    <dd>{title}</dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}
        </div>
      </section>

      <section
        className="td-detail-section td-booking"
        id="booking"
        aria-labelledby="booking-title">
        <div>
          <h2 id="booking-title">참가 안내</h2>
          <p>숙박 없이 프로그램만 참여할 수 있어요.</p>
          <dl className="td-options">
            {trip.priceOptions.map(option => (
              <div key={option.id}>
                <dt>{option.name}</dt>
                <dd>{formatPrice(option.amount)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="td-venue">
          <h3>{trip.stay.name}</h3>
          <address>{trip.stay.address}</address>
          <a href={trip.stay.url}>
            숙소 자세히 보기 <span aria-hidden="true">↗</span>
          </a>
          <a className="td-button" href={trip.contentUrl}>
            {ended ? '게딱지에서 지난 프로그램 보기' : '게딱지에서 신청하기'}{' '}
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </section>
    </main>
  );
}
