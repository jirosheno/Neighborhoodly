import { createCaption } from '../utils/helpers.js';

const ANKARA_CENTER = [39.92, 32.85];
const ANKARA_ZOOM = 11;

// Returns null and explains why when Leaflet could not be loaded from its CDN.
export function createBaseMap(container, unavailableMessage) {
  const L = window.L;
  if (!L) {
    container.replaceWith(createCaption(unavailableMessage));
    return null;
  }

  const map = L.map(container, { scrollWheelZoom: false }).setView(ANKARA_CENTER, ANKARA_ZOOM);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19,
    minZoom: 3,
    detectRetina: true,
  }).addTo(map);
  // The map can change size with the content next to it.
  new ResizeObserver(() => map.invalidateSize()).observe(container);
  return map;
}
