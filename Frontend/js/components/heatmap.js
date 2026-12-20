import { getPublicReports } from '../api/complaint-api.js';
import { getFacilities } from '../api/facility-api.js';
import { getNeighborhoods } from '../api/neighborhood-api.js';
import { createBaseMap } from './base-map.js';

const PLACES_CAPTION =
  'Neighborhood center markers and publicly shared report locations. Scores and seeded records are illustrative, not official measurements. © OpenStreetMap contributors.';
const HEAT_OPTIONS = {
  radius: 30,
  blur: 20,
  // Points reach full heat at this zoom, so a single report looks lighter than a cluster.
  maxZoom: 16,
  gradient: { 0.15: '#ffe4df', 0.4: '#ff9b87', 0.7: '#e94c3c', 1: '#8f1616' },
};
const PIN_COLORS = { reports: '#f28a45', facilities: '#579bee' };

const hasLocation = ({ lat, lon }) => Number.isFinite(lat) && Number.isFinite(lon);

// Built from text nodes so names from the API are never read as HTML.
function createPopup(title, ...lines) {
  const popup = document.createElement('div');
  const heading = document.createElement('b');
  heading.textContent = title;
  popup.append(heading, ...lines.flatMap((line) => [document.createElement('br'), line]));
  return popup;
}

// The homepage map: places with pins, or a heatmap of reports or facilities.
export async function createHeatmap(root) {
  const caption = root.querySelector('.caption');
  const categoryFilter = root.querySelector('#map-category');
  const buttons = [...root.querySelectorAll('[data-map-mode]')];
  const controls = [categoryFilter, ...buttons];
  const map = createBaseMap(
    root.querySelector('.map'),
    'The map library is unavailable. The neighborhood list remains usable.',
  );
  if (!map) {
    caption.hidden = true;
    return;
  }

  const L = window.L;
  const pins = L.featureGroup().addTo(map);
  const heatLayer = L.heatLayer?.([], HEAT_OPTIONS);
  let mode = 'places';
  let neighborhoods;
  let points;

  // The filter value is "reports|Noise" or "facilities|Park"; empty means every report.
  function getSelection() {
    const [source, category] = categoryFilter.value ? categoryFilter.value.split('|') : ['reports'];
    return { source, records: points[source].filter((point) => !category || point.category === category) };
  }

  function drawPins({ source, records }) {
    const label = source === 'reports' ? 'Public report location' : 'Facility location';
    const color = PIN_COLORS[source];
    records.forEach(({ lat, lon, title, category, neighborhood }) => {
      L.circleMarker([lat, lon], { radius: 7, color, fillColor: color, fillOpacity: 0.8 })
        .bindPopup(createPopup(title ?? category, title ? `${category} · ${neighborhood}` : neighborhood, label))
        .addTo(pins);
    });
  }

  function drawPlaces() {
    neighborhoods.forEach(({ lat, lon, name, district, overall }) => {
      L.marker([lat, lon], { alt: name })
        .bindPopup(createPopup(name, district, `Neighborhood index: ${overall}`))
        .addTo(pins);
    });
    drawPins(getSelection());
    caption.textContent = PLACES_CAPTION;
  }

  function drawHeat() {
    const selection = getSelection();
    const { source, records } = selection;
    if (records.length === 0) {
      caption.textContent =
        'No geocoded records exist for this category. No heat has been generated. © OpenStreetMap contributors.';
      return;
    }

    if (heatLayer) {
      heatLayer.addTo(map).setLatLngs(records.map(({ lat, lon }) => [lat, lon, 1]));
    } else {
      drawPins(selection);
    }
    const name = source === 'reports' ? 'public report' : 'facility';
    const fallback = heatLayer ? '' : ' Heat plugin unavailable; showing points at their actual locations.';
    caption.textContent = `Showing ${records.length} geocoded ${name} records.${fallback} Scores and seeded records are illustrative, not official measurements. © OpenStreetMap contributors.`;
  }

  function draw() {
    pins.clearLayers();
    heatLayer?.remove();
    if (mode === 'places') {
      drawPlaces();
    } else {
      drawHeat();
    }
  }

  function setMode(nextMode) {
    mode = nextMode;
    buttons.forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.mapMode === mode));
    });
    draw();
  }

  function addCategoryOptions() {
    const createOptions = (source, name) =>
      [...new Set(points[source].map(({ category }) => category))]
        .sort()
        .map((category) => new Option(`${category} · ${name}`, `${source}|${category}`));
    categoryFilter.append(...createOptions('reports', 'report'), ...createOptions('facilities', 'facility'));
  }

  try {
    const [areas, reports, facilities] = await Promise.all([getNeighborhoods(), getPublicReports(), getFacilities()]);
    neighborhoods = areas.filter(hasLocation);
    points = {
      reports: reports.filter(hasLocation),
      facilities: facilities.filter(hasLocation).map((item) => ({ ...item, title: item.name, category: item.kind })),
    };
  } catch (error) {
    console.error(error);
    caption.textContent = 'Could not load the map records. Please try again later.';
    return;
  }

  addCategoryOptions();
  draw();
  if (neighborhoods.length > 0) {
    map.fitBounds(L.latLngBounds(neighborhoods.map(({ lat, lon }) => [lat, lon])), { padding: [40, 40], maxZoom: 15 });
  }
  categoryFilter.addEventListener('change', draw);
  buttons.forEach((button) => button.addEventListener('click', () => setMode(button.dataset.mapMode)));
  controls.forEach((control) => {
    control.disabled = false;
  });
}
