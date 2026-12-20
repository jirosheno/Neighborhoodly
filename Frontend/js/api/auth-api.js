import { USE_MOCK_API } from '../config.js';
import { apiClient, ApiError, resetCsrfToken } from './api-client.js';
import { readMock, writeMock } from './mock-store.js';

// Demo accounts in the same shape as GET /api/auth/me.
const MOCK_PASSWORD = 'demo-password';
const MOCK_ACCOUNTS = [
  { id: 1, name: 'Admin', username: 'admin', role: 'admin', bio: '', public: false, avatar_url: '' },
  { id: 2, name: 'Supervisor', username: 'supervisor', role: 'supervisor', bio: '', public: false, avatar_url: '' },
  { id: 3, name: 'Resident', username: 'resident', role: 'resident', bio: '', public: true, avatar_url: '' },
];

// Shown in the account dialog. Empty when the real API is used.
export const DEMO_NOTES = USE_MOCK_API
  ? {
      login: `Demo mode: sign in as resident, supervisor or admin with the password “${MOCK_PASSWORD}”.`,
      register: 'Demo mode: the account is kept in this browser tab only. Do not use a real password.',
    }
  : { login: '', register: '' };

const getMockAccounts = () => [...MOCK_ACCOUNTS, ...readMock('accounts', [])];

// Accounts created in the demo are kept with this digest instead of the typed password.
async function createDigest(username, password) {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))));
}

export function getMockUser() {
  const username = readMock('session', null);
  return getMockAccounts().find((account) => account.username === username) ?? null;
}

// Answers like the backend when the demo user is signed out or has the wrong role.
export function requireMockUser(...roles) {
  const user = getMockUser();
  if (!user) {
    throw new ApiError('Please sign in.', 401);
  }
  if (roles.length > 0 && !roles.includes(user.role)) {
    throw new ApiError('Your account cannot perform this action.', 403);
  }
  return user;
}

async function mockLogin({ username, password }) {
  const account = getMockAccounts().find((item) => item.username === username || item.email === username);
  const isCorrect = account?.digest
    ? account.digest === (await createDigest(account.username, password))
    : account && password === MOCK_PASSWORD;
  if (!isCorrect) {
    throw new ApiError('Username or password is incorrect.', 401);
  }
  writeMock('session', account.username);
  return { id: account.id, name: account.name, username: account.username, role: account.role };
}

async function mockRegister({ name, email, username, password }) {
  const accounts = getMockAccounts();
  if (accounts.some((item) => item.username === username || item.email === email)) {
    throw new ApiError('Email or username already exists.', 409);
  }
  const account = {
    id: accounts.length + 1,
    name,
    email,
    username,
    role: 'resident',
    bio: '',
    public: false,
    avatar_url: '',
    digest: await createDigest(username, password),
  };
  writeMock('accounts', [...readMock('accounts', []), account]);
  return { id: account.id, username, role: account.role };
}

// Returns null when nobody is signed in.
export async function getCurrentUser() {
  try {
    return await apiClient.get('/auth/me', { mock: () => requireMockUser() });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

// The username field also accepts an email address.
export function login({ username, password }) {
  return apiClient.post('/auth/login', { body: { username, password }, mock: mockLogin });
}

export function register({ name, email, username, password, agree }) {
  return apiClient.post('/auth/register', { body: { name, email, username, password, agree }, mock: mockRegister });
}

export async function logout() {
  await apiClient.post('/auth/logout', {
    mock: () => {
      writeMock('session', null);
      return { ok: true };
    },
  });
  // The backend clears the whole session, including its CSRF token.
  resetCsrfToken();
}
