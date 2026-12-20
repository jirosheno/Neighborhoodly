import { ApiError } from '../api/api-client.js';
import { getUsers, setUserActive } from '../api/user-api.js';
import { createElement } from '../utils/helpers.js';
import { translate } from '../utils/language.js';
import { getSessionUser } from '../utils/session.js';
import { showToast } from './toast.js';

const CONFIRM_TEXT =
  'Deactivate this account? The user will no longer be able to sign in or perform authenticated actions.';

const ROW_MARKUP = `
  <li class="admin-row">
    <span><span translate="no"></span><small></small></span>
    <button class="pill" type="button"></button>
  </li>
`;

// The account list on the dashboard. Only administrators see it.
export function createUserAccess(root) {
  const list = root.querySelector('ul');
  const message = root.querySelector('[role="status"]');
  // Ignores a response that belongs to the previous user.
  let latestRequestId = 0;

  function createRow({ id, name, username, role, active }, currentUser) {
    const row = createElement(ROW_MARKUP);
    const button = row.querySelector('button');
    row.querySelector('span span').textContent = `${name} · ${username} · ${role}`;
    row.querySelector('small').textContent = `Status: ${active ? 'Active' : 'Blocked'}`;
    button.id = `user-${id}`;
    button.textContent = active ? 'Deactivate' : 'Reactivate';
    button.setAttribute('aria-label', `${button.textContent} ${username}`);
    if (id === currentUser.id) {
      button.disabled = true;
      button.title = 'You cannot deactivate your own account.';
    }
    button.addEventListener('click', () => changeAccess(button, id, !active));
    return row;
  }

  async function load() {
    const requestId = ++latestRequestId;
    try {
      const user = await getSessionUser();
      const isAdmin = user?.role === 'admin';
      const users = isAdmin ? await getUsers() : [];
      if (requestId === latestRequestId) {
        root.hidden = !isAdmin;
        message.textContent = '';
        list.replaceChildren(...users.map((item) => createRow(item, user)));
      }
    } catch (error) {
      console.error(error);
      if (requestId === latestRequestId) {
        message.textContent = 'Could not load the accounts. Please try again later.';
      }
    }
  }

  async function changeAccess(button, id, active) {
    if (!active && !window.confirm(translate(CONFIRM_TEXT))) {
      return;
    }
    button.disabled = true;
    try {
      await setUserActive(id, active);
      showToast(active ? 'Account reactivated.' : 'Account deactivated.');
      await load();
      document.getElementById(button.id)?.focus({ preventScroll: true });
    } catch (error) {
      console.error(error);
      showToast(error instanceof ApiError ? error.message : 'Could not update the account. Please try again later.');
      button.disabled = false;
    }
  }

  function handleSessionChange() {
    // The previous user's list must not stay on the page.
    root.hidden = true;
    list.replaceChildren();
    load();
  }

  document.addEventListener('sessionchange', handleSessionChange);
  load();
}
