import { apiClient } from './api-client.js';

// Demo records in the same shape as GET /api/facilities.
const MOCK_TYPES = [
  { name: 'Public park', kind: 'Park' },
  { name: 'Public library', kind: 'Library' },
  { name: 'Health centre', kind: 'Health' },
  { name: 'Transit stop', kind: 'Transit' },
];

const MOCK_AREAS = [
  { id: 1, name: 'Kızılay', lat: 39.9208, lon: 32.8541, facilityCount: 4 },
  { id: 2, name: 'Kocatepe', lat: 39.9166, lon: 32.8607, facilityCount: 2 },
  { id: 3, name: 'Meşrutiyet', lat: 39.9176, lon: 32.8572, facilityCount: 3 },
  { id: 4, name: 'Cumhuriyet', lat: 39.9243, lon: 32.8552, facilityCount: 4 },
  { id: 5, name: 'Bahçelievler', lat: 39.923, lon: 32.824, facilityCount: 2 },
];

export const MOCK_FACILITIES = MOCK_AREAS.flatMap((area) =>
  MOCK_TYPES.slice(0, area.facilityCount).map((type, index) => ({
    id: area.id * 10 + index,
    name: `${area.name} ${type.name}`,
    kind: type.kind,
    description: 'Illustrative facility listing; check with the relevant district municipality for current services.',
    neighborhood_id: area.id,
    neighborhood: area.name,
    lat: area.lat + index * 0.001,
    lon: area.lon - index * 0.001,
  })),
);

// Returns the facilities of every neighborhood when no id is given.
export function getFacilities(neighborhoodId) {
  const query = neighborhoodId ? `?neighborhood_id=${encodeURIComponent(neighborhoodId)}` : '';
  return apiClient.get(`/facilities${query}`, {
    mock: () => MOCK_FACILITIES.filter((item) => !neighborhoodId || item.neighborhood_id === Number(neighborhoodId)),
  });
}
