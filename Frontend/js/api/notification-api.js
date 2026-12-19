import { apiClient, ApiError } from './api-client.js';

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

// Remembered for the browser tab, so read demo notices stay read on the next page.
const MOCK_READ_KEY = 'demo-read-notifications';

function getMockReadIds() {
  return JSON.parse(sessionStorage.getItem(MOCK_READ_KEY) ?? '[]');
}

function markMockAsRead(ids) {
  sessionStorage.setItem(MOCK_READ_KEY, JSON.stringify([...getMockReadIds(), ...ids]));
  return { ok: true };
}

// Returns null when nobody is signed in.
export async function getNotifications() {
  try {
    return await apiClient.get('/notifications', {
      mock: () => {
        const readIds = getMockReadIds();
        return MOCK_NOTIFICATIONS.map((item) => ({ ...item, read: item.read || readIds.includes(item.id) }));
      },
    });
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
    mock: () => markMockAsRead(MOCK_NOTIFICATIONS.map(({ id }) => id)),
  });
}
