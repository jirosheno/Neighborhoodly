import { apiClient, ApiError } from './api-client.js';

const MOCK_NEIGHBORHOODS = [
  {
    id: 1,
    name: 'Kızılay',
    district: 'Çankaya',
    city: 'Ankara',
    description:
      'The commercial and transport heart of Ankara, centered on Kızılay Square. Busy streets of shops, cafés and offices, with metro and bus connections in every direction.',
    population: 7420,
    ratings: {
      safety: 3.4,
      cleanliness: 3.0,
      facilities: 4.7,
      transportation: 4.9,
      environment: 2.7,
    },
  },
  {
    id: 2,
    name: 'Kocatepe',
    district: 'Çankaya',
    city: 'Ankara',
    description:
      'A dense residential area around Kocatepe Mosque, a short walk from the city center. Older apartment blocks, small businesses and local markets.',
    population: 11380,
    ratings: {
      safety: 4.1,
      cleanliness: 3.8,
      facilities: 3.9,
      transportation: 4.2,
      environment: 3.6,
    },
  },
  {
    id: 3,
    name: 'Meşrutiyet',
    district: 'Çankaya',
    city: 'Ankara',
    description:
      'A lively central neighborhood next to Kızılay, known for its bookshops, cultural venues and café-lined side streets popular with students.',
    population: 9960,
    ratings: {
      safety: 4.0,
      cleanliness: 3.9,
      facilities: 4.3,
      transportation: 4.5,
      environment: 3.6,
    },
  },
  {
    id: 4,
    name: 'Cumhuriyet',
    district: 'Çankaya',
    city: 'Ankara',
    description:
      'A compact neighborhood just north of Kızılay, dominated by offices and public buildings. Crowded during working hours and quiet in the evenings.',
    population: 5240,
    ratings: {
      safety: 3.4,
      cleanliness: 3.0,
      facilities: 4.1,
      transportation: 4.6,
      environment: 2.8,
    },
  },
  {
    id: 5,
    name: 'Bahçelievler',
    district: 'Çankaya',
    city: 'Ankara',
    description:
      'A popular residential neighborhood with tree-lined streets and parks, known for the shops and restaurants along 7th Street.',
    population: 21650,
    ratings: {
      safety: 4.4,
      cleanliness: 4.2,
      facilities: 4.0,
      transportation: 3.8,
      environment: 4.5,
    },
  },
];

export function getNeighborhoods() {
  return apiClient.get('/neighborhoods', {
    mock: () => MOCK_NEIGHBORHOODS.map(({ id, name, district }) => ({ id, name, district })),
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
