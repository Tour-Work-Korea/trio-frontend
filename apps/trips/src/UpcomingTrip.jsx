import React from 'react';
import TripHero from './TripHero.jsx';
import {SectionTitle} from './TripSections.jsx';

export default function UpcomingTrip({trip, share}) {
  return (
    <main id="trip-main" className="ti-detail ti-upcoming-detail">
      <TripHero trip={trip} share={share} />
      <section className="nm-at-a-glance" aria-label="여행 핵심 정보">
        <dl className="nm-facts">
          <div>
            <dt>모집</dt>
            <dd>{trip.recruitmentStatus}</dd>
          </div>
          <div>
            <dt>장소</dt>
            <dd>
              {trip.stay.name}
              <small>{trip.stay.address}</small>
            </dd>
          </div>
        </dl>
      </section>
      <section className="nm-section" id="schedule">
        <SectionTitle title="제주에서, 천천히" subtitle={trip.description} />
      </section>
      <section className="nm-section nm-stay">
        <SectionTitle title="어디에서 머무나요?" />
        <p className="nm-stay-name">{trip.stay.name}</p>
        <p className="nm-stay-description">{trip.stay.description}</p>
        <div className="ti-places ti-jeju-places">
          <figure>
            <img
              src="/trips-assets/workation-space.jpeg"
              alt="리그라운드 제주 워크스페이스"
              width="733"
              height="1280"
              loading="lazy"
            />
            <figcaption>일하는 공간</figcaption>
          </figure>
          <figure>
            <img
              src="/trips-assets/workation-room.jpeg"
              alt="리그라운드 제주 침실"
              width="900"
              height="675"
              loading="lazy"
            />
            <figcaption>머무는 공간</figcaption>
          </figure>
        </div>
        <a className="nm-text-link" href={trip.stay.url}>
          숙소 자세히 보기 <span aria-hidden="true">↗</span>
        </a>
      </section>
      <section className="nm-section nm-booking" id="booking">
        <SectionTitle
          title={trip.recruitmentStatus}
          subtitle="2기 일정과 신청 방법은 모집이 시작되면 이 페이지에서 안내할게요."
        />
      </section>
    </main>
  );
}
