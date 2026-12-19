const DEFAULT_CENTER = [39.92, 32.85];
const DEFAULT_ZOOM = 11;
const MAX_FIT_ZOOM = 15;
const PIN_STYLE = { radius: 7, color: '#f28a45', fillColor: '#f28a45', fillOpacity: 0.8 };

// Built from text nodes because titles are written by users.
function createPopup({ title, category, neighborhood }) {
  const popup = document.createElement('div');
  if (title) {
    const heading = document.createElement('b');
    heading.textContent = title;
    popup.append(heading, document.createElement('br'), `${category} · ${neighborhood}`);
  } else {
    popup.append(`${category} · ${neighborhood} · public report location`);
  }
  return popup;
}

export function createComplaintMap(container) {
  // Leaflet comes from a CDN, so it can be missing.
  const L = window.L;
  if (!L) {
    const message = document.createElement('p');
    message.className = 'caption';
    message.textContent = 'The map library is unavailable. The report list remains usable.';
    container.replaceWith(message);
    return { showReports() {} };
  }

  const map = L.map(container, { scrollWheelZoom: false }).setView(DEFAULT_CENTER, DEFAULT_ZOOM);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19,
    minZoom: 3,
    detectRetina: true,
  }).addTo(map);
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
