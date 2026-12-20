import { ApiError } from './api-client.js';

// Demo changes are kept for the browser tab, so they are still there on the next page.
export function readMock(key, fallback) {
  const value = sessionStorage.getItem(`demo-${key}`);
  return value ? JSON.parse(value) : fallback;
}

export function writeMock(key, value) {
  try {
    sessionStorage.setItem(`demo-${key}`, JSON.stringify(value));
  } catch (error) {
    console.error(error);
    throw new ApiError('There is no room for more demo data. Open the site in a new tab to start again.', 507);
  }
}
