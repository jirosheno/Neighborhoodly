import { createBaseMap } from './base-map.js';

const MAX_FIT_ZOOM = 15;
const PIN_STYLE = { radius: 7, color: '#f28a45', fillColor: '#f28a45', fillOpacity: 0.8 };

// Built from text nodes because titles are written by users.
function createPopup({ title, category, neighborhood }) {
  const popup = document.createElement('div');
  if (title) {
    const heading = document.createElement('b');
    heading.textContent = title;
    heading.setAttribute('translate', 'no');
    popup.append(heading, document.createElement('br'), `${category} · ${neighborhood}`);
  } else {
    popup.append(`${category} · ${neighborhood} · public report location`);
  }
  return popup;
}

export function createComplaintMap(container) {
  const map = createBaseMap(container, 'The map library is unavailable. The report list remains usable.');
  if (!map) {
    return { showReports() {} };
  }

  const L = window.L;
  const pins = L.featureGroup().addTo(map);

  function showReports(reports) {
    pins.clearLayers();
    reports
      .filter(({ lat, lon }) => Number.isFinite(lat) && Number.isFinite(lon))
      .forEach((report) => {
        L.circleMarker([report.lat, report.lon], PIN_STYLE).bindPopup(createPopup(report)).addTo(pins);
      });

    if (pins.getLayers().length > 0) {
      map.fitBounds(pins.getBounds(), { padding: [30, 30], maxZoom: MAX_FIT_ZOOM });
    }
  }

  return { showReports };
}
