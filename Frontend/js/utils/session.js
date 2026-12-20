import { getCurrentUser, login, logout } from '../api/auth-api.js';

const STAFF_ROLES = ['admin', 'supervisor'];

let userRequest = null;

export function isStaff(user) {
  return STAFF_ROLES.includes(user?.role);
}

// Resolves to null when nobody is signed in. The whole page shares one request.
export function getSessionUser() {
  userRequest ??= getCurrentUser().catch((error) => {
    userRequest = null;
    throw error;
  });
  return userRequest;
}

// Page sections that depend on the signed-in user listen for this event.
function announceChange() {
  userRequest = null;
  document.dispatchEvent(new CustomEvent('sessionchange'));
}

export async function signIn(credentials) {
  await login(credentials);
  announceChange();
}

export async function signOut() {
  await logout();
  announceChange();
}
