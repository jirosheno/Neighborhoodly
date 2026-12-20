import { apiClient, ApiError } from './api-client.js';
import { getMockPosts } from './community-api.js';
import { getMockPublicReports } from './complaint-api.js';
import { MOCK_FACILITIES } from './facility-api.js';
import { MOCK_NEIGHBORHOODS } from './mock-neighborhoods.js';

const MOCK_RECENT_COUNT = 5;

// The detail also has the facilities and the latest public reports and discussions, as in the backend.
function getMockNeighborhood(id) {
  const neighborhood = MOCK_NEIGHBORHOODS.find((item) => item.id === id);
  if (!neighborhood) {
    throw new ApiError('Neighborhood not found.', 404);
  }
  const isHere = (item) => item.neighborhood_id === id;
  return {
    ...neighborhood,
    facilities: MOCK_FACILITIES.filter(isHere),
    recent_reports: getMockPublicReports()
      .filter(isHere)
      .slice(0, MOCK_RECENT_COUNT)
      .map(({ category, status, created_at }) => ({ category, status, created_at })),
    discussions: getMockPosts()
      .filter(isHere)
      .slice(0, MOCK_RECENT_COUNT)
      .map(({ category, body, created_at }) => ({ category, body, created_at })),
  };
}

export function getNeighborhoods() {
  return apiClient.get('/neighborhoods', {
    mock: () => MOCK_NEIGHBORHOODS,
  });
}

export function getNeighborhoodById(id) {
  return apiClient.get(`/neighborhoods/${encodeURIComponent(id)}`, {
    mock: () => getMockNeighborhood(Number(id)),
  });
}
