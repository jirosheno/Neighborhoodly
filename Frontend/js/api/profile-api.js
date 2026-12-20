import { apiClient } from './api-client.js';
import { getMockProfile, requireMockUser, saveMockProfile } from './auth-api.js';
import { getMockPosts } from './community-api.js';

function updateMockProfile(changes) {
  saveMockProfile(changes);
  return getMockProfile();
}

// The backend also sends the user's complaints, which are shown on the complaints page.
function getMockActivity() {
  const { username } = requireMockUser();
  const posts = getMockPosts();
  return {
    posts: posts
      .filter(({ author }) => author === username)
      .map(({ id, body, category, created_at }) => ({ id, body, category, created_at })),
    comments: posts
      .flatMap((post) => post.comments.map((comment) => ({ ...comment, post_id: post.id })))
      .filter(({ author }) => author === username)
      .map(({ id, post_id, body, created_at }) => ({ id, post_id, body, created_at }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

export function updateProfile({ name, bio, isPublic }) {
  return apiClient.patch('/profile', { body: { name, bio, public: isPublic }, mock: updateMockProfile });
}

// The signed-in user's own discussions and comments, newest first.
export function getActivity() {
  return apiClient.get('/profile/activity', { mock: getMockActivity });
}
