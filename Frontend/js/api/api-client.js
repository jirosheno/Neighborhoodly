import { API_BASE_URL, USE_MOCK_API, MOCK_DELAY_MS } from '../config.js';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let csrfToken = null;

// The backend rejects changes that do not carry the session's CSRF token.
async function getCsrfToken() {
  if (!csrfToken) {
    csrfToken = (await request('GET', '/auth/csrf')).csrf_token;
  }
  return csrfToken;
}

async function request(method, path, { body, mock } = {}) {
  if (USE_MOCK_API) {
    if (!mock) {
      throw new ApiError(`No mock data defined for ${method} ${path}`, 501);
    }
    await wait(MOCK_DELAY_MS);
    // Copy so callers cannot modify the shared mock data.
    return structuredClone(await mock(body));
  }

  const headers = {};
  if (body) {
    headers['Content-Type'] = 'application/json';
  }
  if (method !== 'GET') {
    headers['X-CSRF-Token'] = await getCsrfToken();
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    // Sends the session cookie that the signed-in endpoints need.
    credentials: 'include',
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    throw new ApiError(`Request failed: ${method} ${path}`, response.status);
  }

  if (response.status === 204) {
    return null;
  }
  // Charts come back as SVG text instead of JSON.
  const isJson = response.headers.get('content-type')?.includes('application/json');
  return isJson ? response.json() : response.text();
}

export const apiClient = {
  get: (path, options) => request('GET', path, options),
  post: (path, options) => request('POST', path, options),
  put: (path, options) => request('PUT', path, options),
  delete: (path, options) => request('DELETE', path, options),
};
