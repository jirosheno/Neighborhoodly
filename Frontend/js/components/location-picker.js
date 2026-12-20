import { createBaseMap } from './base-map.js';

const CLOSE_ZOOM = 15;

// A small map for choosing one point. Coordinates can still be typed when Leaflet is missing.
export function createLocationPicker(container, onPick) {
  const map = createBaseMap(container, 'The map library is unavailable. Coordinates can be entered manually.');
  if (!map) {
    return { setLocation() {}, clear() {}, showArea() {} };
  }

  const L = window.L;
  let marker = null;

  function setLocation(lat, lon) {
    marker ??= L.marker([lat, lon], { alt: 'Selected location' }).addTo(map);
    marker.setLatLng([lat, lon]);
  }

  function clear() {
    marker?.remove();
    marker = null;
  }

  // Moves the map to a neighborhood until a point is chosen.
  function showArea(lat, lon) {
    if (!marker) {
      map.setView([lat, lon], CLOSE_ZOOM);
    }
  }

  map.on('click', ({ latlng }) => {
    const { lat, lng } = latlng.wrap();
    setLocation(lat, lng);
    onPick(lat, lng);
  });

  return { setLocation, clear, showArea };
}
