import { apiClient, ApiError } from './api-client.js';
import { getMockAccounts, requireMockUser } from './auth-api.js';
import { readMock, writeMock } from './mock-store.js';

function getMockUsers() {
  requireMockUser('admin');
  return getMockAccounts().map(({ id, name, username, email, role, active }) => ({ id, name, username, email, role, active }));
}

function setMockUserActive(id, active) {
  const actor = requireMockUser('admin');
  if (!getMockAccounts().some((account) => account.id === id)) {
    throw new ApiError('User not found.', 404);
  }
  if (!active && id === actor.id) {
    throw new ApiError('You cannot deactivate your own account.', 400);
  }
  const otherIds = readMock('blocked-users', []).filter((item) => item !== id);
  writeMock('blocked-users', active ? otherIds : [...otherIds, id]);
  return { id, active };
}

// Only for administrators.
export function getUsers() {
  return apiClient.get('/admin/users', { mock: getMockUsers });
}

// A deactivated user cannot sign in, and is signed out everywhere.
export function setUserActive(id, active) {
  const action = active ? 'unblock' : 'block';
  return apiClient.patch(`/admin/users/${encodeURIComponent(id)}/${action}`, { mock: () => setMockUserActive(id, active) });
}
