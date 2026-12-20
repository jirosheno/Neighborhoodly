import { countByCategory } from '../utils/helpers.js';
import { apiClient, ApiError } from './api-client.js';
import { getMockUser, requireMockUser } from './auth-api.js';
import { MOCK_NEIGHBORHOODS } from './mock-neighborhoods.js';
import { readMock, writeMock } from './mock-store.js';
import { addMockNotice } from './notification-api.js';

const DEMO_DESCRIPTION = 'Illustrative report describing a local issue.';

// Demo records in the same shape and order (newest first) as GET /api/complaints.
const MOCK_OWN_COMPLAINTS = [
  { id: 21, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Street lighting', title: 'Lamp needs repair', description: DEMO_DESCRIPTION, lat: 39.9216, lon: 32.8535, status: 'Submitted', priority: 'High', created_at: '2026-12-17T18:42:10' },
  { id: 20, neighborhood: 'Kocatepe', neighborhood_id: 2, category: 'Street lighting', title: 'Dark stretch near the steps', description: DEMO_DESCRIPTION, lat: 39.9172, lon: 32.8619, status: 'Under Review', priority: 'Medium', created_at: '2026-12-16T20:15:33' },
  { id: 19, neighborhood: 'Meşrutiyet', neighborhood_id: 3, category: 'Noise', title: 'Late night noise from venues', description: DEMO_DESCRIPTION, lat: 39.9183, lon: 32.8564, status: 'Submitted', priority: 'Medium', created_at: '2026-12-15T23:05:47' },
  { id: 17, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Public transportation', title: 'Bus stop access', description: DEMO_DESCRIPTION, lat: 39.9211, lon: 32.8556, status: 'Submitted', priority: 'Medium', created_at: '2026-12-08T08:12:40' },
  { id: 14, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Waste and cleanliness', title: 'Overflowing bins', description: DEMO_DESCRIPTION, lat: 39.9202, lon: 32.8549, status: 'In Progress', priority: 'High', created_at: '2026-12-02T09:27:02' },
  { id: 12, neighborhood: 'Bahçelievler', neighborhood_id: 5, category: 'Green spaces', title: 'Broken benches in the park', description: DEMO_DESCRIPTION, lat: 39.9224, lon: 32.8229, status: 'Under Review', priority: 'Low', created_at: '2026-11-28T15:44:29' },
  { id: 11, neighborhood: 'Bahçelievler', neighborhood_id: 5, category: 'Street lighting', title: 'Flickering lights along the park', description: DEMO_DESCRIPTION, lat: 39.9241, lon: 32.8252, status: 'In Progress', priority: 'Medium', created_at: '2026-11-24T19:50:21' },
  { id: 6, neighborhood: 'Cumhuriyet', neighborhood_id: 4, category: 'Road maintenance', title: 'Pavement damage', description: DEMO_DESCRIPTION, lat: 39.9251, lon: 32.8561, status: 'Resolved', priority: 'Medium', created_at: '2026-10-20T11:33:58' },
  { id: 4, neighborhood: 'Meşrutiyet', neighborhood_id: 3, category: 'Street lighting', title: 'Two lamps out on a side street', description: DEMO_DESCRIPTION, lat: 39.9169, lon: 32.8581, status: 'Resolved', priority: 'Low', created_at: '2026-09-15T21:08:16' },
  { id: 2, neighborhood: 'Kocatepe', neighborhood_id: 2, category: 'Traffic and parking', title: 'Cars parked on the pavement', description: DEMO_DESCRIPTION, lat: 39.9158, lon: 32.8598, status: 'Rejected', priority: 'Low', created_at: '2026-08-19T13:20:05' },
];

// Reports that belong to resident2.
const MOCK_OTHER_COMPLAINTS = [
  { id: 22, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Street lighting', title: 'No light at the corner', description: DEMO_DESCRIPTION, lat: 39.9205, lon: 32.8528, status: 'Submitted', priority: 'High', created_at: '2026-12-18T19:22:41' },
  { id: 18, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Street lighting', title: 'Street lamp not working', description: DEMO_DESCRIPTION, lat: 39.9197, lon: 32.8538, status: 'Submitted', priority: 'Medium', created_at: '2026-12-11T18:05:27' },
  { id: 16, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Street lighting', title: 'Lamp flickers all night', description: DEMO_DESCRIPTION, lat: 39.9219, lon: 32.8547, status: 'In Progress', priority: 'High', created_at: '2026-12-05T21:36:12' },
  { id: 15, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Waste and cleanliness', title: 'Litter around the metro exit', description: DEMO_DESCRIPTION, lat: 39.9207, lon: 32.8559, status: 'Submitted', priority: 'Medium', created_at: '2026-12-03T08:31:55' },
  { id: 13, neighborhood: 'Kocatepe', neighborhood_id: 2, category: 'Street lighting', title: 'Lamp post is damaged', description: DEMO_DESCRIPTION, lat: 39.9161, lon: 32.8612, status: 'Submitted', priority: 'Medium', created_at: '2026-11-30T18:27:08' },
  { id: 10, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Traffic and parking', title: 'Delivery vans block the lane', description: DEMO_DESCRIPTION, lat: 39.92, lon: 32.8533, status: 'Under Review', priority: 'Medium', created_at: '2026-11-19T12:09:20' },
  { id: 9, neighborhood: 'Cumhuriyet', neighborhood_id: 4, category: 'Road maintenance', title: 'Deep pothole on the main road', description: DEMO_DESCRIPTION, lat: 39.9237, lon: 32.8549, status: 'In Progress', priority: 'High', created_at: '2026-11-12T14:03:52' },
  { id: 8, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Traffic and parking', title: 'Double parking near the square', description: DEMO_DESCRIPTION, lat: 39.9214, lon: 32.8541, status: 'In Progress', priority: 'Medium', created_at: '2026-11-06T17:42:49' },
  { id: 7, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Public transportation', title: 'Crowded stop has no shelter', description: DEMO_DESCRIPTION, lat: 39.9203, lon: 32.8543, status: 'In Progress', priority: 'Medium', created_at: '2026-10-29T07:55:16' },
  { id: 5, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Street lighting', title: 'Dark pedestrian passage', description: DEMO_DESCRIPTION, lat: 39.9212, lon: 32.8522, status: 'Resolved', priority: 'Medium', created_at: '2026-10-08T20:48:03' },
  { id: 3, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Waste and cleanliness', title: 'Recycling container is full', description: DEMO_DESCRIPTION, lat: 39.9221, lon: 32.8529, status: 'Resolved', priority: 'Low', created_at: '2026-08-27T10:14:38' },
  { id: 1, neighborhood: 'Kızılay', neighborhood_id: 1, category: 'Noise', title: 'Loud generator behind the shops', description: DEMO_DESCRIPTION, lat: 39.921, lon: 32.8532, status: 'Resolved', priority: 'Low', created_at: '2026-07-21T22:17:34' },
];

// The seeded reports are public. Reports sent from the form stay private, as in the backend.
const MOCK_PUBLIC_COMPLAINTS = [...MOCK_OWN_COMPLAINTS, ...MOCK_OTHER_COMPLAINTS];

// Every report with the username of its owner, newest first. Includes the changes made on the dashboard.
function getMockRecords() {
  const changes = readMock('complaint-changes', {});
  return [
    ...readMock('complaints', []),
    ...MOCK_OWN_COMPLAINTS.map((complaint) => ({ username: 'resident', complaint })),
    ...MOCK_OTHER_COMPLAINTS.map((complaint) => ({ username: 'resident2', complaint })),
  ]
    .map(({ username, complaint }) => ({ username, complaint: { ...complaint, ...changes[complaint.id] } }))
    .sort((a, b) => b.complaint.created_at.localeCompare(a.complaint.created_at));
}

export function getMockComplaints() {
  return getMockRecords().map(({ complaint }) => complaint);
}

export function getMockPublicReports() {
  const publicIds = MOCK_PUBLIC_COMPLAINTS.map(({ id }) => id);
  return getMockComplaints().filter(({ id }) => publicIds.includes(id));
}

// Staff accounts get every report, residents only their own.
function getMockVisibleComplaints() {
  const user = getMockUser();
  if (!user) {
    return [];
  }
  return getMockRecords()
    .filter(({ username }) => user.role !== 'resident' || username === user.username)
    .map(({ complaint }) => complaint);
}

// Same priority rule as the backend: it rises with the open reports in the neighborhood.
function createMockComplaint(data) {
  const { username } = requireMockUser();
  const neighborhood = MOCK_NEIGHBORHOODS.find(({ id }) => id === data.neighborhood_id);
  if (!neighborhood) {
    throw new ApiError('Neighborhood not found.', 404);
  }
  const complaints = getMockComplaints();
  const openCount = complaints.filter(
    (item) => item.neighborhood_id === neighborhood.id && !['Resolved', 'Rejected'].includes(item.status),
  ).length;
  const complaint = {
    ...data,
    id: complaints.length + 1,
    neighborhood: neighborhood.name,
    status: 'Submitted',
    priority: openCount >= 10 ? 'Critical' : openCount >= 5 ? 'High' : 'Medium',
    created_at: new Date().toISOString().slice(0, 19),
  };
  writeMock('complaints', [...readMock('complaints', []), { username, complaint }]);
  return complaint;
}

// The owner gets a notice when the status changes, as in the backend.
function updateMockComplaint(id, changes) {
  requireMockUser('admin', 'supervisor');
  const record = getMockRecords().find(({ complaint }) => complaint.id === id);
  if (!record) {
    throw new ApiError('Complaint not found.', 404);
  }
  const { username, complaint } = record;
  const savedChanges = readMock('complaint-changes', {});
  writeMock('complaint-changes', { ...savedChanges, [id]: { ...savedChanges[id], ...changes } });
  if (changes.status && changes.status !== complaint.status) {
    addMockNotice(username, `Your report “${complaint.title}” status changed to ${changes.status}.`, 'complaints');
  }
  return { ...complaint, ...changes };
}

// Same counting rules as the backend, which leaves rejected reports out of the status counts.
function createMockSummary() {
  requireMockUser('admin', 'supervisor');
  const complaints = getMockComplaints();
  const countStatus = (...statuses) => complaints.filter(({ status }) => statuses.includes(status)).length;
  return {
    total: complaints.length,
    pending: countStatus('Submitted', 'Under Review'),
    progress: countStatus('In Progress'),
    resolved: countStatus('Resolved'),
    categories: Object.fromEntries(countByCategory(complaints).map(({ category, count }) => [category, count])),
    complaints,
  };
}

export function getComplaints() {
  return apiClient.get('/complaints', { mock: getMockVisibleComplaints });
}

// Needs neighborhood_id, category, title, description, lat and lon. Returns the saved report.
export function submitComplaint(complaint) {
  return apiClient.post('/complaints', { body: complaint, mock: createMockComplaint });
}

// Only for supervisors and administrators. Takes a status, a priority or both.
export function updateComplaint(id, changes) {
  return apiClient.patch(`/admin/complaints/${encodeURIComponent(id)}`, {
    body: changes,
    mock: (data) => updateMockComplaint(id, data),
  });
}

// Public report locations, available without signing in. The demo data also has created_at,
// which the backend does not send yet; getReportHistory handles both cases.
export function getPublicReports() {
  return apiClient.get('/map/reports', {
    mock: () => getMockPublicReports().map(({ lat, lon, category, neighborhood, created_at }) => ({ lat, lon, category, neighborhood, created_at })),
  });
}

// Only for supervisors and administrators.
export function getComplaintSummary() {
  return apiClient.get('/admin/summary', { mock: createMockSummary });
}
