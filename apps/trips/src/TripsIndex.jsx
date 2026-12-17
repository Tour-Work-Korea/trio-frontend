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
    <main id="trip-main" className="nm-program-index">
      <a className="nm-skip" href="#program-list">
        여행 프로그램으로 건너뛰기
      </a>
      <TripsHeader />
      <section className="ti-gallery-intro" aria-labelledby="trips-title">
        <h1 id="trips-title">
          함께 떠나는
          <br />
          낭만모드 트립
        </h1>
        <p>
          게딱지와 동네 게스트하우스가
          <br />
          함께 준비한 여행이에요.
        </p>
      </section>
      <TripGallery />
    </main>
  );
}
