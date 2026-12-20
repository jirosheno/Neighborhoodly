import { countByCategory } from '../utils/helpers.js';
import { apiClient } from './api-client.js';

const DEMO_DESCRIPTION = 'Illustrative report describing a local issue.';

// Demo records in the same shape and order (newest first) as GET /api/complaints.
const MOCK_OWN_COMPLAINTS = [
  { id: 21, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Street lighting', title: 'Lamp needs repair', description: DEMO_DESCRIPTION, lat: 39.9216, lon: 32.8535, status: 'Submitted', priority: 'High', created_at: '2026-12-17T18:42:10' },
  { id: 20, neighborhood: 'Kocatepe', neighborhood_id: 2, category: 'Street lighting', title: 'Dark stretch near the steps', description: DEMO_DESCRIPTION, lat: 39.9172, lon: 32.8619, status: 'Under Review', priority: 'Medium', created_at: '2026-12-16T20:15:33' },
  { id: 18, neighborhood: 'Meşrutiyet', neighborhood_id: 3, category: 'Noise', title: 'Late night noise from venues', description: DEMO_DESCRIPTION, lat: 39.9183, lon: 32.8564, status: 'Submitted', priority: 'Medium', created_at: '2026-12-15T23:05:47' },
  { id: 15, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Waste and cleanliness', title: 'Overflowing bins', description: DEMO_DESCRIPTION, lat: 39.9202, lon: 32.8549, status: 'In Progress', priority: 'High', created_at: '2026-12-14T09:27:02' },
  { id: 13, neighborhood: 'Bahçelievler', neighborhood_id: 5, category: 'Street lighting', title: 'Flickering lights along the park', description: DEMO_DESCRIPTION, lat: 39.9241, lon: 32.8252, status: 'In Progress', priority: 'Medium', created_at: '2026-12-12T19:50:21' },
  { id: 11, neighborhood: 'Cumhuriyet', neighborhood_id: 4, category: 'Road maintenance', title: 'Pavement damage', description: DEMO_DESCRIPTION, lat: 39.9251, lon: 32.8561, status: 'Resolved', priority: 'Medium', created_at: '2026-12-10T11:33:58' },
  { id: 9, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Public transportation', title: 'Bus stop access', description: DEMO_DESCRIPTION, lat: 39.9211, lon: 32.8556, status: 'Submitted', priority: 'Medium', created_at: '2026-12-08T08:12:40' },
  { id: 6, neighborhood: 'Meşrutiyet', neighborhood_id: 3, category: 'Street lighting', title: 'Two lamps out on a side street', description: DEMO_DESCRIPTION, lat: 39.9169, lon: 32.8581, status: 'Resolved', priority: 'Low', created_at: '2026-12-05T21:08:16' },
  { id: 4, neighborhood: 'Bahçelievler', neighborhood_id: 5, category: 'Green spaces', title: 'Broken benches in the park', description: DEMO_DESCRIPTION, lat: 39.9224, lon: 32.8229, status: 'Under Review', priority: 'Low', created_at: '2026-12-03T15:44:29' },
  { id: 1, neighborhood: 'Kocatepe', neighborhood_id: 2, category: 'Traffic and parking', title: 'Cars parked on the pavement', description: DEMO_DESCRIPTION, lat: 39.9158, lon: 32.8598, status: 'Rejected', priority: 'Low', created_at: '2026-11-29T13:20:05' },
];

// Reports by other residents, which GET /api/complaints does not return to the demo resident.
const MOCK_OTHER_COMPLAINTS = [
  { id: 22, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Street lighting', title: 'No light at the corner', description: DEMO_DESCRIPTION, lat: 39.9205, lon: 32.8528, status: 'Submitted', priority: 'High', created_at: '2026-12-18T19:22:41' },
  { id: 19, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Waste and cleanliness', title: 'Litter around the metro exit', description: DEMO_DESCRIPTION, lat: 39.9207, lon: 32.8559, status: 'Submitted', priority: 'Medium', created_at: '2026-12-16T08:31:55' },
  { id: 17, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Traffic and parking', title: 'Delivery vans block the lane', description: DEMO_DESCRIPTION, lat: 39.92, lon: 32.8533, status: 'Under Review', priority: 'Medium', created_at: '2026-12-15T12:09:20' },
  { id: 16, neighborhood: 'Kocatepe', neighborhood_id: 2, category: 'Street lighting', title: 'Lamp post is damaged', description: DEMO_DESCRIPTION, lat: 39.9161, lon: 32.8612, status: 'Submitted', priority: 'Medium', created_at: '2026-12-14T18:27:08' },
  { id: 14, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Street lighting', title: 'Lamp flickers all night', description: DEMO_DESCRIPTION, lat: 39.9219, lon: 32.8547, status: 'In Progress', priority: 'High', created_at: '2026-12-13T21:36:12' },
  { id: 12, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Street lighting', title: 'Street lamp not working', description: DEMO_DESCRIPTION, lat: 39.9197, lon: 32.8538, status: 'Submitted', priority: 'Medium', created_at: '2026-12-11T18:05:27' },
  { id: 10, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Public transportation', title: 'Crowded stop has no shelter', description: DEMO_DESCRIPTION, lat: 39.9203, lon: 32.8543, status: 'In Progress', priority: 'Medium', created_at: '2026-12-09T07:55:16' },
  { id: 8, neighborhood: 'Cumhuriyet', neighborhood_id: 4, category: 'Road maintenance', title: 'Deep pothole on the main road', description: DEMO_DESCRIPTION, lat: 39.9237, lon: 32.8549, status: 'In Progress', priority: 'High', created_at: '2026-12-07T14:03:52' },
  { id: 7, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Traffic and parking', title: 'Double parking near the square', description: DEMO_DESCRIPTION, lat: 39.9214, lon: 32.8541, status: 'In Progress', priority: 'Medium', created_at: '2026-12-06T17:42:49' },
  { id: 5, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Street lighting', title: 'Dark pedestrian passage', description: DEMO_DESCRIPTION, lat: 39.9212, lon: 32.8522, status: 'Resolved', priority: 'Medium', created_at: '2026-12-04T20:48:03' },
  { id: 3, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Waste and cleanliness', title: 'Recycling container is full', description: DEMO_DESCRIPTION, lat: 39.9221, lon: 32.8529, status: 'Resolved', priority: 'Low', created_at: '2026-12-01T10:14:38' },
  { id: 2, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Noise', title: 'Loud generator behind the shops', description: DEMO_DESCRIPTION, lat: 39.921, lon: 32.8532, status: 'Resolved', priority: 'Low', created_at: '2026-11-30T22:17:34' },
];

const MOCK_ALL_COMPLAINTS = [...MOCK_OWN_COMPLAINTS, ...MOCK_OTHER_COMPLAINTS].sort((a, b) =>
  b.created_at.localeCompare(a.created_at),
);

// Same counting rules as the backend, which leaves rejected reports out of the status counts.
function createMockSummary() {
  const countStatus = (...statuses) => MOCK_ALL_COMPLAINTS.filter(({ status }) => statuses.includes(status)).length;
  return {
    total: MOCK_ALL_COMPLAINTS.length,
    pending: countStatus('Submitted', 'Under Review'),
    progress: countStatus('In Progress'),
    resolved: countStatus('Resolved'),
    categories: Object.fromEntries(countByCategory(MOCK_ALL_COMPLAINTS).map(({ category, count }) => [category, count])),
    complaints: MOCK_ALL_COMPLAINTS,
  };
}

export function getComplaints() {
  return apiClient.get('/complaints', { mock: () => MOCK_OWN_COMPLAINTS });
}

// Public report locations, available without signing in.
export function getPublicReports() {
  return apiClient.get('/map/reports', {
    mock: () => MOCK_ALL_COMPLAINTS.map(({ lat, lon, category, neighborhood }) => ({ lat, lon, category, neighborhood })),
  });
}

// Only for supervisors and administrators. The demo data answers as if a supervisor were signed in.
export function getComplaintSummary() {
  return apiClient.get('/admin/summary', { mock: createMockSummary });
}
