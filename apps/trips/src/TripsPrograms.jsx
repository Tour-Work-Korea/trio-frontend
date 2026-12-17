import React from 'react';
import TripsHeader from './TripsHeader.jsx';
import {TripDirectory} from './TripsIndex.jsx';
import TripProgramsGrid from './TripProgramsGrid.jsx';
import {trips} from './model.js';
import './trips-index.css';

export default function TripsPrograms({programs = trips}) {
  return (
    <main id="trip-main" className="nm-program-index nm-programs-page">
      <a className="nm-skip" href="#program-list">
        프로그램 목록으로 건너뛰기
      </a>
      <TripsHeader programs />
      <div className="ti-list-heading">
        <h1>프로그램</h1>
      </div>
      <TripDirectory title="여행 프로그램" />
      <TripProgramsGrid
        programs={programs}
        id="optional-programs"
        optionalOnly
      />
    </main>
  );
}
