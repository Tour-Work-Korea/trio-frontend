import React from 'react';

export default function UpcomingTrip({trip, share}) {
  return (
    <main id="trip-main" className="td-detail td-upcoming">
      <section className="td-detail-hero" aria-labelledby="trip-title">
        <div className="td-detail-intro">
          <p className="td-collaboration">{trip.collaboration}</p>
          <h1 id="trip-title">{trip.title}</h1>
          <p>{trip.subtitle}</p>
          <div className="td-detail-actions">
            <a className="td-status" href="#booking">
              {trip.recruitmentStatus}
            </a>
            {share}
          </div>
        </div>
        <img
          className="td-detail-poster"
          src={trip.cover}
          alt="제주 바다와 해안 풍경"
          width="2000"
          height="1125"
          fetchPriority="high"
        />
      </section>
      <section
        className="td-detail-section"
        id="schedule"
        aria-labelledby="jeju-story-title">
        <h2 id="jeju-story-title">제주에서, 천천히</h2>
        <p>{trip.description}</p>
      </section>
      <section
        className="td-detail-section td-booking"
        id="booking"
        aria-labelledby="booking-title">
        <div>
          <h2 id="booking-title">{trip.recruitmentStatus}</h2>
          <p>
            2기 일정과 신청 방법은 모집이 시작되면 이 페이지에서 안내할게요.
          </p>
        </div>
        <div className="td-venue">
          <h3>{trip.stay.name}</h3>
          <address>{trip.stay.address}</address>
          <a href={trip.stay.url}>
            숙소 자세히 보기 <span aria-hidden="true">↗</span>
          </a>
        </div>
      </section>
    </main>
  );
}
