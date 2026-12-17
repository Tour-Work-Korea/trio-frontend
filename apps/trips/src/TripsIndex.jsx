import React from 'react';
import TripsHeader from './TripsHeader.jsx';
import {ilowaBusan} from './data/ilowaBusan.js';
import {regroundJeju} from './data/regroundJeju.js';
import './trip-directory.css';

const featured = [ilowaBusan, regroundJeju];

export function TripDirectory({title = '어디로 떠나볼까요?'}) {
  return (
    <section
      className="td-directory"
      id="program-list"
      aria-labelledby="program-title">
      <h2 id="program-title">{title}</h2>
      <div className="td-grid">
        {featured.map(trip => (
          <a
            className={`td-card td-card-${trip.slug}`}
            key={trip.slug}
            href={`/trips/${trip.slug}/`}>
            <div className="td-card-image">
              <img src={trip.cover ?? trip.hero} alt="" />
            </div>
            <div className="td-card-copy">
              <div className="td-card-meta">
                <span>{trip.destination}</span>
                {trip.recruitmentStatus && (
                  <span className="td-status">{trip.recruitmentStatus}</span>
                )}
              </div>
              <h3>{trip.title}</h3>
              <p>{trip.subtitle}</p>
              {!trip.recruitmentStatus && (
                <p className="td-card-date">
                  {trip.dates} · {trip.duration}
                </p>
              )}
              <span className="td-card-link">
                트립 자세히 보기 <span aria-hidden="true">↗</span>
              </span>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}

export default function TripsIndex() {
  return (
    <>
      <a className="nm-skip" href="#program-list">
        여행 프로그램으로 건너뛰기
      </a>
      <TripsHeader />
      <main id="trip-main">
        <section className="td-intro" aria-labelledby="directory-title">
          <h1 id="directory-title">낭만모드</h1>
          <p>혼자 떠나도, 함께하게 되는 여행.</p>
          <a href="#program-list">
            여행 프로그램 보기 <span aria-hidden="true">↓</span>
          </a>
        </section>
        <TripDirectory />
      </main>
    </>
  );
}
