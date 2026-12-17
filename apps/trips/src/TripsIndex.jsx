import React from 'react';
import TripsHeader from './TripsHeader.jsx';
import {ilowaBusan} from './data/ilowaBusan.js';
import {regroundJeju} from './data/regroundJeju.js';
import './trips-index.css';

const featured = [ilowaBusan, regroundJeju];

function TripPoster({trip, eager = true, priority = false}) {
  return (
    <img
      src={trip.directoryPoster ?? trip.hero}
      width={trip.directoryPoster ? 787 : 1024}
      height={trip.directoryPoster ? 1000 : 1280}
      alt=""
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
    />
  );
}

function TripGallery() {
  return (
    <section
      className="ti-gallery"
      id="program-list"
      aria-labelledby="gallery-title">
      <h2 id="gallery-title">여행 프로그램</h2>
      <ul className="ti-trip-gallery">
        {featured.map(trip => (
          <li id={trip.slug} key={trip.slug}>
            <a href={`/trips/${trip.slug}/`}>
              <TripPoster trip={trip} />
              <div className="ti-gallery-copy">
                <p className="ti-gallery-destination">
                  {trip.destination} · {trip.stay.name}
                </p>
                <h3>{trip.title}</h3>
                <p className="ti-gallery-summary">{trip.subtitle}</p>
                <div className="ti-gallery-meta">
                  {trip.recruitmentStatus ? (
                    <span className="ti-gallery-status">
                      {trip.recruitmentStatus}
                    </span>
                  ) : (
                    <span className="ti-gallery-date">{trip.dates}</span>
                  )}
                </div>
                <span className="ti-gallery-action">
                  상세 보기 <span aria-hidden="true">↗</span>
                </span>
              </div>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

const sampleReviews = [
  {
    program: '제주 슬로우 도파민 트립',
    quote:
      '노트북을 챙겨 갔는데, 제일 오래 기억에 남은 건 일을 마치고 다 같이 걸었던 저녁이었어요.',
  },
  {
    program: '부산 일로와 새해맞이',
    quote:
      '혼자 도착해서 처음엔 조금 어색했어요. 자정엔 같이 숫자를 세고, 다음 날엔 나란히 바다를 뛰고 있더라고요.',
  },
  {
    program: '제주 슬로우 도파민 트립',
    quote:
      '각자 할 일을 하다가 밥 먹을 때 다시 모이는 게 편했어요. 혼자 쉬는 시간도 충분해서 좋았고요.',
  },
];

function SampleReviews() {
  return (
    <section
      className="ti-reviews"
      id="traveler-reviews"
      aria-labelledby="reviews-title">
      <header className="ti-reviews-heading">
        <h2 id="reviews-title">여행자들의 이야기</h2>
        <span>예시 후기</span>
      </header>
      <ul
        className="ti-reviews-list"
        tabIndex={0}
        aria-label="좌우로 넘겨 읽는 예시 후기">
        {sampleReviews.map(review => (
          <li key={review.quote}>
            <figure className="ti-review">
              <span className="ti-review-quote-mark" aria-hidden="true">
                “
              </span>
              <blockquote>{review.quote}</blockquote>
              <figcaption>{review.program}</figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TripDirectory() {
  return (
    <div id="program-list">
      <nav className="ti-destinations" aria-label="지역별 트립">
        {featured.map(trip => (
          <a key={trip.slug} href={`#${trip.slug}`}>
            {trip.destination}
            <span>{trip.recruitmentStatus ?? trip.dates}</span>
          </a>
        ))}
      </nav>
      {featured.map((trip, index) => {
        const href = `/trips/${trip.slug}/`;
        return (
          <section
            className="ti-cover ti-directory-cover"
            id={trip.slug}
            key={trip.slug}
            aria-labelledby={`${trip.slug}-title`}>
            <a
              className="ti-cover-poster"
              href={href}
              aria-label={`${trip.title} 자세히 보기`}>
              <TripPoster
                trip={trip}
                eager={index === 0}
                priority={index === 0}
              />
            </a>
            <div className="ti-trip-summary">
              <h2 id={`${trip.slug}-title`}>{trip.title}</h2>
              <dl className="nm-facts ti-directory-facts">
                <div>
                  <dt>{trip.recruitmentStatus ? '모집' : '일정'}</dt>
                  <dd>
                    {trip.recruitmentStatus ??
                      `${trip.dates} · ${trip.duration}`}
                  </dd>
                </div>
                <div>
                  <dt>장소</dt>
                  <dd>{trip.stay.name}</dd>
                </div>
              </dl>
            </div>
            <div className="ti-cover-copy">
              <p>{trip.subtitle}</p>
              <a className="ti-mint-link" href={href}>
                {trip.destination} 트립 자세히 보기{' '}
                <span aria-hidden="true">⟶</span>
              </a>
            </div>
          </section>
        );
      })}
    </div>
  );
}

export default function TripsIndex() {
  return (
    <main id="trip-main" className="nm-program-index ti-editorial-home">
      <a className="nm-skip" href="#program-list">
        여행 프로그램으로 건너뛰기
      </a>
      <TripsHeader />
      <section className="ti-gallery-intro" aria-labelledby="trips-title">
        <img
          className="ti-intro-poster"
          src="/trips-assets/nangman-trips-poster.jpg"
          width="925"
          height="1240"
          alt="붉은 글씨로 NANGMAN TRIPS와 BUSAN · JEJU가 인쇄된 종이봉투 포스터"
          fetchPriority="high"
        />
        <h1 id="trips-title">우리, 같이 떠날까?</h1>
        <p>게딱지와 동네 게스트하우스가 함께 만드는 여행.</p>
      </section>
      <TripGallery />
      <SampleReviews />
    </main>
  );
}
