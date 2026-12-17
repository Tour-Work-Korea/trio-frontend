import React from 'react';
import TripsHeader from './TripsHeader.jsx';
import {ilowaBusan} from './data/ilowaBusan.js';
import {regroundJeju} from './data/regroundJeju.js';
import './trips-index.css';

const featured = [ilowaBusan, regroundJeju];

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
              <img
                src={trip.directoryPoster ?? trip.hero}
                width={trip.directoryPoster ? 787 : 1024}
                height={trip.directoryPoster ? 1000 : 1280}
                alt=""
                loading={index === 0 ? 'eager' : 'lazy'}
                fetchPriority={index === 0 ? 'high' : undefined}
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
      <h1 className="ti-visually-hidden">낭만모드 트립</h1>
      <TripDirectory />
    </main>
  );
}
