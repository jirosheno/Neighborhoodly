import { apiClient, ApiError } from './api-client.js';
import { requireMockUser } from './auth-api.js';
import { readMock, writeMock } from './mock-store.js';

// Alerts and recommendations are for everyone; updates belong to the demo resident.
const MOCK_PERSONAL_IDS = [1, 2, 3];

// Demo notices in the same shape and order (newest first) as GET /api/notifications.
const MOCK_NOTIFICATIONS = [
  {
    id: 5,
    text: 'Neighborhood alert: Street lighting is the most reported problem in Kızılay. It accounts for 5 of the 13 public reports.',
    read: false,
    target: 'complaints',
  },
  {
    id: 4,
    text: 'Recommendation: Prefer the well-lit main streets in Kızılay after dark. Street lighting reports are high there, so some side streets may be poorly lit.',
    read: false,
    target: 'complaints',
  },
  { id: 3, text: 'Your report “Overflowing bins” status changed to In Progress.', read: false, target: 'complaints' },
  { id: 2, text: 'resident2 commented on your discussion.', read: true, target: 'community' },
  { id: 1, text: 'Your report “Pavement damage” status changed to Resolved.', read: true, target: 'complaints' },
];

const getReadKey = () => `read-notifications-${requireMockUser().username}`;

function getMockNotifications() {
  const { username } = requireMockUser();
  const readIds = readMock(getReadKey(), []);
  const ownNotices = readMock('notices', []).filter((notice) => notice.username === username);
  const seededNotices = MOCK_NOTIFICATIONS.filter(
    ({ id }) => username === 'resident' || !MOCK_PERSONAL_IDS.includes(id),
  );
  return [...ownNotices.reverse(), ...seededNotices].map(({ id, text, read, target }) => ({
    id,
    text,
    read: read || readIds.includes(id),
    target,
  }));
}

// Notices that the backend creates itself, for example when the status of a report changes.
// The target is the page that the notice opens: complaints or community.
export function addMockNotice(username, text, target) {
  const notices = readMock('notices', []);
  const id = MOCK_NOTIFICATIONS.length + notices.length + 1;
  writeMock('notices', [...notices, { id, username, text, read: false, target }]);
}

function markMockAsRead(ids) {
  writeMock(getReadKey(), [...readMock(getReadKey(), []), ...ids]);
  return { ok: true };
}

// Returns null when nobody is signed in.
export async function getNotifications() {
  try {
    return await apiClient.get('/notifications', { mock: getMockNotifications });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

export function markNotificationRead(id) {
  return apiClient.post(`/notifications/${encodeURIComponent(id)}/read`, { mock: () => markMockAsRead([id]) });
}

export function markAllNotificationsRead() {
  return apiClient.post('/notifications/read', {
    mock: () => markMockAsRead(getMockNotifications().map(({ id }) => id)),
  });
}
