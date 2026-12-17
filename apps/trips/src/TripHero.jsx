import React from 'react';

export default function TripHero({trip, share}) {
  return (
    <section className="nm-hero" aria-labelledby="trip-title">
      <div className="nm-hero-photo">
        <img
          src={trip.directoryPoster ?? trip.hero}
          alt={
            trip.directoryPoster
              ? '제주 슬로우 도파민 트립 포스터'
              : trip.heroAlt
          }
          width={trip.directoryPoster ? 787 : 1024}
          height={trip.directoryPoster ? 1000 : 1280}
          fetchPriority="high"
        />
      </div>
      <div className="nm-hero-copy">
        <p className="nm-collaboration">{trip.collaboration}</p>
        <div className="nm-hero-title-row">
          <h1 id="trip-title">{trip.title}</h1>
          {share}
        </div>
        <p className="nm-hero-subtitle">{trip.subtitle}</p>
      </div>
    </section>
  );
}
