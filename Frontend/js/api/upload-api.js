import { API_BASE_URL } from '../config.js';
import { apiClient, ApiError } from './api-client.js';
import { requireMockUser, saveMockProfile } from './auth-api.js';

const MAX_FILE_SIZE = 2 * 1024 * 1024;
const MOCK_MAX_SIDE = 1000;

// The demo has no file storage, so a smaller copy of the image becomes part of the address.
async function createMockImageUrl(file) {
  let image;
  try {
    image = await createImageBitmap(file);
  } catch (error) {
    console.error(error);
    throw new ApiError('Upload a valid PNG, JPEG or WebP image up to 4096 × 4096 pixels.', 400);
  }
  const scale = Math.min(1, MOCK_MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

async function mockUpload(kind, file) {
  requireMockUser();
  const url = await createMockImageUrl(file);
  if (kind === 'avatar') {
    saveMockProfile({ avatar_url: url });
  }
  return { url };
}

// kind is post or avatar. An avatar is saved to the profile right away.
export async function uploadImage(file, kind) {
  if (file.size > MAX_FILE_SIZE) {
    throw new ApiError('Choose an image under 2 MB.', 413);
  }
  const body = new FormData();
  body.append('file', file);
  return apiClient.post(`/uploads?kind=${kind}`, { body, mock: () => mockUpload(kind, file) });
}

// The backend sends addresses like /uploads/name.jpg.
export function getImageUrl(url) {
  return new URL(url, API_BASE_URL).href;
}
