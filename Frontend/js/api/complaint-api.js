import { apiClient } from './api-client.js';

const DEMO_DESCRIPTION = 'Illustrative report describing a local issue.';

// Demo records in the same shape and order (newest first) as GET /api/complaints.
const MOCK_COMPLAINTS = [
  { id: 12, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Street lighting', title: 'Lamp needs repair', description: DEMO_DESCRIPTION, lat: 39.9216, lon: 32.8535, status: 'Submitted', priority: 'High', created_at: '2026-12-17T18:42:10' },
  { id: 11, neighborhood: 'Kocatepe', neighborhood_id: 2, category: 'Street lighting', title: 'Dark stretch near the steps', description: DEMO_DESCRIPTION, lat: 39.9172, lon: 32.8619, status: 'Under Review', priority: 'Medium', created_at: '2026-12-16T20:15:33' },
  { id: 10, neighborhood: 'Meşrutiyet', neighborhood_id: 3, category: 'Noise', title: 'Late night noise from venues', description: DEMO_DESCRIPTION, lat: 39.9183, lon: 32.8564, status: 'Submitted', priority: 'Medium', created_at: '2026-12-15T23:05:47' },
  { id: 9, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Waste and cleanliness', title: 'Overflowing bins', description: DEMO_DESCRIPTION, lat: 39.9202, lon: 32.8549, status: 'In Progress', priority: 'High', created_at: '2026-12-14T09:27:02' },
  { id: 8, neighborhood: 'Bahçelievler', neighborhood_id: 5, category: 'Street lighting', title: 'Flickering lights along the park', description: DEMO_DESCRIPTION, lat: 39.9241, lon: 32.8252, status: 'In Progress', priority: 'Medium', created_at: '2026-12-12T19:50:21' },
  { id: 7, neighborhood: 'Cumhuriyet', neighborhood_id: 4, category: 'Road maintenance', title: 'Pavement damage', description: DEMO_DESCRIPTION, lat: 39.9251, lon: 32.8561, status: 'Resolved', priority: 'Medium', created_at: '2026-12-10T11:33:58' },
  { id: 6, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Public transportation', title: 'Bus stop access', description: DEMO_DESCRIPTION, lat: 39.9211, lon: 32.8556, status: 'Submitted', priority: 'Medium', created_at: '2026-12-08T08:12:40' },
  { id: 5, neighborhood: 'Meşrutiyet', neighborhood_id: 3, category: 'Street lighting', title: 'Two lamps out on a side street', description: DEMO_DESCRIPTION, lat: 39.9169, lon: 32.8581, status: 'Resolved', priority: 'Low', created_at: '2026-12-05T21:08:16' },
  { id: 4, neighborhood: 'Bahçelievler', neighborhood_id: 5, category: 'Green spaces', title: 'Broken benches in the park', description: DEMO_DESCRIPTION, lat: 39.9224, lon: 32.8229, status: 'Under Review', priority: 'Low', created_at: '2026-12-03T15:44:29' },
  { id: 3, neighborhood: 'Kocatepe', neighborhood_id: 2, category: 'Traffic and parking', title: 'Cars parked on the pavement', description: DEMO_DESCRIPTION, lat: 39.9158, lon: 32.8598, status: 'Rejected', priority: 'Low', created_at: '2026-11-29T13:20:05' },
];

export function getComplaints() {
  return apiClient.get('/complaints', { mock: () => MOCK_COMPLAINTS });
}

// Public report locations, available without signing in.
export function getPublicReports() {
  return apiClient.get('/map/reports', {
    mock: () => MOCK_COMPLAINTS.map(({ lat, lon, category, neighborhood }) => ({ lat, lon, category, neighborhood })),
  });
}
