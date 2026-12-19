import { getNeighborhoods } from '../api/neighborhood-api.js';
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '../api/notification-api.js';
import { describeNotification } from '../utils/notification-text.js';

// Community notices have no page to open yet.
const TARGET_PAGES = {
  complaints: new URL('../../pages/complaints.html', import.meta.url).href,
};

const BUTTON_MARKUP = `
  <button class="icon-button" type="button" title="Notifications" aria-haspopup="dialog">
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>
    </svg>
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

function createElement(markup) {
  const template = document.createElement('template');
  template.innerHTML = markup.trim();
  return template.content.firstElementChild;
}

// Adds the dialog to the page and returns the bell button that opens it.
export function createNotificationsButton() {
  const button = createElement(BUTTON_MARKUP);
  const count = button.querySelector('.notification-count');
  const dialog = createElement(DIALOG_MARKUP);
  const list = dialog.querySelector('.notification-list');
  const readAllButton = dialog.querySelector('[data-action="read-all"]');

  let notifications = [];
  let areaNames = [];

  function showMessage(text) {
    const message = document.createElement('p');
    message.className = 'caption';
    message.textContent = text;
    list.replaceChildren(message);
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
    try {
      notifications = await getNotifications();
      render();
    } catch (error) {
      console.error(error);
      showMessage('Could not load the notifications. Please try again later.');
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

  async function open() {
    dialog.showModal();
    if (areaNames.length === 0) {
      await loadAreaNames();
    }
    await refresh();
  }

  button.addEventListener('click', open);
  readAllButton.addEventListener('click', () => update(markAllNotificationsRead));
  dialog.querySelector('[data-action="close"]').addEventListener('click', () => dialog.close());
  document.body.append(dialog);
  readAllButton.hidden = true;
  showMessage('Loading notifications…');
  refresh();

  return button;
}
