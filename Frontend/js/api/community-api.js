import { apiClient, ApiError } from './api-client.js';
import { requireMockUser } from './auth-api.js';
import { MOCK_NEIGHBORHOODS } from './mock-neighborhoods.js';
import { readMock, writeMock } from './mock-store.js';
import { addMockNotice } from './notification-api.js';

// Demo discussions, newest first. Here likes holds the usernames; the backend only sends their number.
const MOCK_POSTS = [
  {
    id: 6,
    author: 'resident2',
    neighborhood_id: 1,
    category: 'Safety',
    body: 'Which way do you walk home after dark? I finish work late and look for a route where the street lamps are working.',
    image_url: '',
    created_at: '2026-12-17T21:14:08',
    likes: ['resident', 'resident3', 'resident5'],
    comments: [
      { id: 6, author: 'resident4', body: 'I stay on the main streets. Some of the side streets are quite dark at the moment.', parent_id: null, created_at: '2026-12-17T21:40:51' },
      { id: 7, author: 'resident', body: 'Same here. I reported one of the lamps last week.', parent_id: 6, created_at: '2026-12-18T08:05:19' },
    ],
  },
  {
    id: 5,
    author: 'resident',
    neighborhood_id: 1,
    category: 'General',
    body: 'What small change would make your street more welcoming?',
    image_url: '',
    created_at: '2026-12-12T17:20:33',
    likes: ['resident2', 'resident4'],
    comments: [
      { id: 4, author: 'resident2', body: 'More shade and a well-lit crossing would help.', parent_id: null, created_at: '2026-12-12T18:02:10' },
      { id: 5, author: 'resident3', body: 'A crossing near the bus stop would be useful.', parent_id: 4, created_at: '2026-12-12T19:26:45' },
    ],
  },
  {
    id: 4,
    author: 'resident3',
    neighborhood_id: 5,
    category: 'Green spaces',
    body: 'Would anyone join a small tree-planting day in spring? The area around the playground could use more shade.',
    image_url: '',
    created_at: '2026-12-06T11:48:02',
    likes: ['resident', 'resident2', 'resident4', 'resident5'],
    comments: [
      { id: 3, author: 'resident', body: 'Count me in. A weekend would work best for me.', parent_id: null, created_at: '2026-12-06T13:15:27' },
    ],
  },
  {
    id: 3,
    author: 'resident4',
    neighborhood_id: 2,
    category: 'Cleanliness',
    body: 'Is there a collection point for glass within walking distance? The container near our building is often full by the weekend.',
    image_url: '',
    created_at: '2026-11-27T09:33:40',
    likes: ['resident5'],
    comments: [],
  },
  {
    id: 2,
    author: 'resident5',
    neighborhood_id: 3,
    category: 'Public transportation',
    body: 'The evening buses feel crowded on weekdays. Has anyone found a quieter time to travel?',
    image_url: '',
    created_at: '2026-11-18T19:07:55',
    likes: ['resident3', 'resident4'],
    comments: [
      { id: 2, author: 'resident3', body: 'After eight it gets much calmer.', parent_id: null, created_at: '2026-11-18T20:31:12' },
    ],
  },
  {
    id: 1,
    author: 'resident2',
    neighborhood_id: 4,
    category: 'Traffic',
    body: 'Vans often stop right at the crossing in the morning. It is hard to see the road with a stroller.',
    image_url: '',
    created_at: '2026-11-09T08:52:16',
    likes: [],
    comments: [
      { id: 1, author: 'resident5', body: 'You can send it as a private report as well, so the reviewers see the exact place.', parent_id: null, created_at: '2026-11-09T10:11:38' },
    ],
  },
];

const getCurrentTime = () => new Date().toISOString().slice(0, 19);

const getNextId = (items) => Math.max(0, ...items.map(({ id }) => id)) + 1;

// Demo discussions with every change made in this browser tab, newest first.
export function getMockPosts() {
  return readMock('posts', MOCK_POSTS);
}

function findMockPost(id) {
  const post = getMockPosts().find((item) => item.id === id);
  if (!post) {
    throw new ApiError('Post not found.', 404);
  }
  return post;
}

function saveMockPost(changedPost) {
  writeMock('posts', getMockPosts().map((post) => (post.id === changedPost.id ? changedPost : post)));
}

// Same fields as the backend.
function describeMockPost({ likes, comments, ...post }) {
  const { name, district } = MOCK_NEIGHBORHOODS.find(({ id }) => id === post.neighborhood_id);
  return {
    ...post,
    neighborhood: name,
    district,
    comments: comments.map(({ id, author, body, parent_id }) => ({ id, author, body, parent_id })),
    likes: likes.length,
  };
}

function createMockPost({ neighborhood_id, category, body, image_url }) {
  const { username } = requireMockUser();
  if (!MOCK_NEIGHBORHOODS.some(({ id }) => id === neighborhood_id)) {
    throw new ApiError('Neighborhood not found.', 404);
  }
  const posts = getMockPosts();
  const post = {
    id: getNextId(posts),
    author: username,
    neighborhood_id,
    category,
    body,
    image_url: image_url ?? '',
    created_at: getCurrentTime(),
    likes: [],
    comments: [],
  };
  writeMock('posts', [post, ...posts]);
  return { id: post.id };
}

// The author of the discussion, and of the comment that is answered, get a notice.
function createMockComment(postId, { body, parent_id }) {
  const { username } = requireMockUser();
  const post = findMockPost(postId);
  const parent = post.comments.find(({ id }) => id === parent_id);
  if (parent_id && !parent) {
    throw new ApiError('Reply must reference a comment on this post.', 400);
  }
  const id = getNextId(getMockPosts().flatMap(({ comments }) => comments));
  const comment = { id, author: username, body, parent_id, created_at: getCurrentTime() };
  saveMockPost({ ...post, comments: [...post.comments, comment] });
  if (post.author !== username) {
    addMockNotice(post.author, `${username} commented on your discussion.`, 'community');
  }
  if (parent && parent.author !== username) {
    addMockNotice(parent.author, `${username} replied to your comment.`, 'community');
  }
  return { id };
}

function toggleMockLike(id) {
  const { username } = requireMockUser();
  const post = findMockPost(id);
  const liked = !post.likes.includes(username);
  const likes = liked ? [...post.likes, username] : post.likes.filter((item) => item !== username);
  saveMockPost({ ...post, likes });
  return { liked };
}

function deleteMockPost(id) {
  requireMockUser('admin');
  findMockPost(id);
  writeMock('posts', getMockPosts().filter((post) => post.id !== id));
  return { ok: true };
}

// The replies to the comment are removed with it.
function deleteMockComment(id) {
  requireMockUser('admin');
  const post = getMockPosts().find(({ comments }) => comments.some((comment) => comment.id === id));
  if (!post) {
    throw new ApiError('Comment not found.', 404);
  }
  // A reply always comes after the comment it answers, so one pass finds the whole thread.
  const removedIds = new Set([id]);
  post.comments.forEach((comment) => {
    if (removedIds.has(comment.parent_id)) {
      removedIds.add(comment.id);
    }
  });
  saveMockPost({ ...post, comments: post.comments.filter((comment) => !removedIds.has(comment.id)) });
  return { ok: true };
}

// Public discussions, newest first.
export function getPosts() {
  return apiClient.get('/community/posts', { mock: () => getMockPosts().map(describeMockPost) });
}

export function getPost(id) {
  return apiClient.get(`/community/posts/${encodeURIComponent(id)}`, {
    mock: () => describeMockPost(findMockPost(Number(id))),
  });
}

// Needs neighborhood_id, category and body. image_url comes from uploadImage and can be null.
export function createPost(post) {
  return apiClient.post('/community/posts', { body: post, mock: createMockPost });
}

// parentId is the comment that is answered, or null.
export function addComment(postId, body, parentId) {
  return apiClient.post(`/community/posts/${encodeURIComponent(postId)}/comments`, {
    body: { body, parent_id: parentId },
    mock: (comment) => createMockComment(postId, comment),
  });
}

// Likes the discussion, or takes the like back.
export function toggleLike(id) {
  return apiClient.post(`/community/posts/${encodeURIComponent(id)}/like`, { mock: () => toggleMockLike(id) });
}

// Only for administrators.
export function deletePost(id) {
  return apiClient.delete(`/admin/posts/${encodeURIComponent(id)}`, { mock: () => deleteMockPost(id) });
}

// Only for administrators. Also removes the replies to the comment.
export function deleteComment(id) {
  return apiClient.delete(`/admin/comments/${encodeURIComponent(id)}`, { mock: () => deleteMockComment(id) });
}
