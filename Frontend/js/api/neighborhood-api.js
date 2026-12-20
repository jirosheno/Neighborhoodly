import { apiClient, ApiError } from './api-client.js';

// The backend weighs safety at 25% and every other score at 15%.
function calculateOverall({ safety, ...others }) {
  const weighted = Object.values(others).reduce((sum, score) => sum + score * 15, safety * 25);
  return Math.round(weighted / 10) / 10;
}

// Demo records in the same shape as GET /api/neighborhoods, with scores out of 100.
export const MOCK_NEIGHBORHOODS = [
  {
    id: 1,
    name: 'Kızılay',
    district: 'Çankaya',
    description:
      'The commercial and transport heart of Ankara, centered on Kızılay Square. Busy streets of shops, cafés and offices, with metro and bus connections in every direction.',
    lat: 39.9208,
    lon: 32.8541,
    scores: {
      safety: 68,
      cleanliness: 60,
      transportation: 98,
      environment: 54,
      facilities: 94,
      community: 74,
    },
  },
  {
    id: 2,
    name: 'Kocatepe',
    district: 'Çankaya',
    description:
      'A dense residential area around Kocatepe Mosque, a short walk from the city center. Older apartment blocks, small businesses and local markets.',
    lat: 39.9166,
    lon: 32.8607,
    scores: {
      safety: 82,
      cleanliness: 76,
      transportation: 84,
      environment: 72,
      facilities: 78,
      community: 76,
    },
  },
  {
    id: 3,
    name: 'Meşrutiyet',
    district: 'Çankaya',
    description:
      'A lively central neighborhood next to Kızılay, known for its bookshops, cultural venues and café-lined side streets popular with students.',
    lat: 39.9176,
    lon: 32.8572,
    scores: {
      safety: 80,
      cleanliness: 78,
      transportation: 90,
      environment: 72,
      facilities: 86,
      community: 80,
    },
  },
  {
    id: 4,
    name: 'Cumhuriyet',
    district: 'Çankaya',
    description:
      'A compact neighborhood just north of Kızılay, dominated by offices and public buildings. Crowded during working hours and quiet in the evenings.',
    lat: 39.9243,
    lon: 32.8552,
    scores: {
      safety: 68,
      cleanliness: 60,
      transportation: 92,
      environment: 56,
      facilities: 82,
      community: 62,
    },
  },
  {
    id: 5,
    name: 'Bahçelievler',
    district: 'Çankaya',
    description:
      'A popular residential neighborhood with tree-lined streets and parks, known for the shops and restaurants along 7th Street.',
    lat: 39.923,
    lon: 32.824,
    scores: {
      safety: 88,
      cleanliness: 84,
      transportation: 76,
      environment: 90,
      facilities: 80,
      community: 84,
    },
  },
].map((neighborhood) => ({ ...neighborhood, overall: calculateOverall(neighborhood.scores) }));

export function getNeighborhoods() {
  return apiClient.get('/neighborhoods', {
    mock: () => MOCK_NEIGHBORHOODS,
  });
}

export function getNeighborhoodById(id) {
  return apiClient.get(`/neighborhoods/${encodeURIComponent(id)}`, {
    mock: () => {
      const neighborhood = MOCK_NEIGHBORHOODS.find((item) => item.id === Number(id));
      if (!neighborhood) {
        throw new ApiError(`Neighborhood ${id} not found`, 404);
      }
      return neighborhood;
    },
  });
}
