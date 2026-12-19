import { apiClient, ApiError } from './api-client.js';

// Demo account in the same shape as GET /api/auth/me.
const MOCK_USER = {
  id: 3,
  name: 'Resident',
  username: 'resident',
  role: 'resident',
  bio: '',
  public: true,
  avatar_url: '',
};

// Returns null when nobody is signed in.
export async function getCurrentUser() {
  try {
    return await apiClient.get('/auth/me', { mock: () => MOCK_USER });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
}
