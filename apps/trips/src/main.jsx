import React from 'react';
import {createRoot} from 'react-dom/client';
import TripsApp from './TripsApp.jsx';
import {tripRoute} from './model.js';
import './trips.css';

document.documentElement.dataset.trips = 'true';
document.documentElement.lang = 'ko';
const route = tripRoute(window.location.pathname);
if (
  ['index', 'programs', 'busan'].includes(route?.page) ||
  route?.trip?.recruitmentStatus
) {
  document.documentElement.dataset.tripsWide = 'true';
}
createRoot(document.getElementById('root')).render(<TripsApp route={route} />);
