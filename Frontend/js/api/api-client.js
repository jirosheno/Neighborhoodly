import { API_BASE_URL, USE_MOCK_API, MOCK_DELAY_MS } from '../config.js';

// The message is written for the user and can be shown on the page.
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

export function resetCsrfToken() {
  csrfToken = null;
}

// The backend rejects changes that do not carry the session's CSRF token.
async function getCsrfToken() {
  if (!csrfToken) {
    csrfToken = (await request('GET', '/auth/csrf')).csrf_token;
  }
  return csrfToken;
}

// The backend explains errors as { detail: "..." }, or as a list when a field is not valid.
async function readErrorMessage(response) {
  const detail = await response.json().then((result) => result.detail, () => null);
  if (Array.isArray(detail) && detail.length > 0) {
    const { loc, msg } = detail[0];
    return `${loc.at(-1)}: ${msg}`;
  }
  return typeof detail === 'string' ? detail : 'Request failed. Please try again later.';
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

  const isTokenReused = method !== 'GET' && csrfToken !== null;
  const headers = {};
  // Files are sent as form data, and the browser sets the content type for them.
  const isFormData = body instanceof FormData;
  if (body && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (method !== 'GET') {
    headers['X-CSRF-Token'] = await getCsrfToken();
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      // Sends the session cookie that the signed-in endpoints need.
      credentials: 'include',
      headers,
      body: body && !isFormData ? JSON.stringify(body) : body,
    });
  } catch (error) {
    console.error(error);
    throw new ApiError('Could not reach the server. Please try again later.', 0);
  }

  // Signing out in another tab makes the kept token invalid, so the request is sent once more with a new one.
  if (response.status === 403 && isTokenReused) {
    resetCsrfToken();
    return request(method, path, { body });
  }
  if (!response.ok) {
    throw new ApiError(await readErrorMessage(response), response.status);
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
  patch: (path, options) => request('PATCH', path, options),
  delete: (path, options) => request('DELETE', path, options),
};
