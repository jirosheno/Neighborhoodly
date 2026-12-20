import { getNeighborhoods } from '../api/neighborhood-api.js';
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '../api/notification-api.js';
import { createCaption, createElement } from '../utils/helpers.js';
import { iconMarkup } from '../utils/icons.js';
import { describeNotification } from '../utils/notification-text.js';
import { getSessionUser } from '../utils/session.js';
import { pageUrl } from '../utils/urls.js';
import { openAccountDialog } from './account.js';

// Community notices have no page to open yet.
const TARGET_PAGES = {
  complaints: pageUrl('complaints.html'),
};

const BUTTON_MARKUP = `
  <button class="icon-button" type="button" title="Notifications" aria-haspopup="dialog">
    ${iconMarkup('bell')}
    <span class="notification-count"></span>
  </button>
`;

const DIALOG_MARKUP = `
  <dialog class="dialog" aria-labelledby="notifications-title">
    <h2 id="notifications-title">Notifications</h2>
    <div class="notification-list" aria-live="polite"></div>
    <p class="caption">Seeded alerts and recommendations are illustrative demo records, not official municipality notices.</p>
    <button class="text-button" type="button" data-action="read-all">Mark all as read</button>
    <button class="pill" type="button" data-action="close">Close</button>
  </dialog>
`;

const ROW_MARKUP = `
  <article class="notification-row">
    <div>
      <span class="tag"></span>
      <h3><a></a></h3>
      <p class="notification-row__message"></p>
      <p class="notification-row__affected"></p>
    </div>
  </article>
`;

// Adds the dialog to the page and returns the bell button that opens it.
export function createNotificationsButton() {
  const button = createElement(BUTTON_MARKUP);
  const count = button.querySelector('.notification-count');
  const dialog = createElement(DIALOG_MARKUP);
  const list = dialog.querySelector('.notification-list');
  const readAllButton = dialog.querySelector('[data-action="read-all"]');

  let notifications = [];
  let areaNames = [];
  // Ignores a response that belongs to the previous user.
  let latestRequestId = 0;

  function showMessage(text) {
    list.replaceChildren(createCaption(text));
  }

  function createRow({ id, text, read, target }) {
    const { type, label, title, message, affected } = describeNotification(text, areaNames);
    const row = createElement(ROW_MARKUP);
    const link = row.querySelector('a');
    const affectedElement = row.querySelector('.notification-row__affected');

    row.querySelector('.tag').textContent = label;
    row.querySelector('.tag').classList.add(`tag--${type}`);
    link.textContent = title;
    if (TARGET_PAGES[target]) {
      link.href = TARGET_PAGES[target];
    }
    row.querySelector('.notification-row__message').textContent = message;
    affectedElement.textContent = `Affected: ${affected.join(' · ')}`;
    affectedElement.hidden = affected.length === 0;

    if (read) {
      const state = document.createElement('span');
      state.textContent = 'Read';
      row.append(state);
    } else {
      const markButton = document.createElement('button');
      markButton.type = 'button';
      markButton.className = 'text-button';
      markButton.textContent = 'Mark read';
      markButton.setAttribute('aria-label', `Mark read: ${title}`);
      markButton.addEventListener('click', () => update(() => markNotificationRead(id)));
      row.append(markButton);
    }
    return row;
  }

  function render() {
    const unread = (notifications ?? []).filter(({ read }) => !read).length;
    count.textContent = unread || '';
    button.setAttribute('aria-label', unread ? `Notifications, ${unread} unread` : 'Notifications');
    readAllButton.hidden = unread === 0;

    if (!notifications) {
      showMessage('Sign in to view notifications.');
    } else if (notifications.length === 0) {
      showMessage('You are all caught up.');
    } else {
      list.replaceChildren(...notifications.map(createRow));
    }
  }

  async function refresh() {
    const requestId = ++latestRequestId;
    try {
      const result = await getNotifications();
      if (requestId === latestRequestId) {
        notifications = result;
        render();
      }
    } catch (error) {
      console.error(error);
      if (requestId === latestRequestId) {
        showMessage('Could not load the notifications. Please try again later.');
      }
    }
  }

  async function update(markAsRead) {
    try {
      await markAsRead();
    } catch (error) {
      console.error(error);
      showMessage('Could not update the notifications. Please try again later.');
      return;
    }
    await refresh();
  }

  async function loadAreaNames() {
    try {
      areaNames = (await getNeighborhoods()).map(({ name }) => name);
    } catch (error) {
      console.error(error);
    }
  }

  async function isSignedOut() {
    try {
      return (await getSessionUser()) === null;
    } catch (error) {
      console.error(error);
      return false;
    }
  }

  async function open() {
    if (await isSignedOut()) {
      openAccountDialog('Sign in to view notifications.');
      return;
    }
    dialog.showModal();
    if (areaNames.length === 0) {
      await loadAreaNames();
    }
    await refresh();
  }

  button.addEventListener('click', open);
  readAllButton.addEventListener('click', () => update(markAllNotificationsRead));
  dialog.querySelector('[data-action="close"]').addEventListener('click', () => dialog.close());
  document.addEventListener('sessionchange', refresh);
  document.body.append(dialog);
  readAllButton.hidden = true;
  showMessage('Loading notifications…');
  refresh();

  return button;
}
