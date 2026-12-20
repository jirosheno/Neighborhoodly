import { ApiError } from '../api/api-client.js';
import { getComplaintSummary, updateComplaint } from '../api/complaint-api.js';
import { openAccountDialog } from '../components/account.js';
import { createCategoryRow } from '../components/bar-rows.js';
import { showToast } from '../components/toast.js';
import { createUserAccess } from '../components/user-access.js';
import { STATUS_LABELS, getComplaintStatus, getStatusOptions } from '../utils/complaint-status.js';
import { formatDate } from '../utils/formatters.js';

const ERROR_MESSAGES = {
  401: 'Sign in with a supervisor or administrator account to continue.',
  403: 'Your account cannot open this dashboard. It is only available to supervisors and administrators.',
};

const statusElement = document.getElementById('dashboard-status');
const content = document.getElementById('dashboard-content');
const distribution = document.getElementById('status-distribution');
const categoryList = document.getElementById('category-list');
const complaintList = document.getElementById('complaint-list');
const rowTemplate = document.getElementById('complaint-row-template');

// Ignores a response that belongs to the previous user.
let latestRequestId = 0;
// Changes are saved one after the other, so the last choice is the one that stays.
let lastSave = Promise.resolve();
let waitingSaves = 0;

function createEmptyMessage(tagName) {
  const message = document.createElement(tagName);
  message.className = 'caption';
  message.textContent = 'No reports yet.';
  return message;
}

function renderStats(summary) {
  content.querySelectorAll('[data-stat]').forEach((element) => {
    element.textContent = summary[element.dataset.stat];
  });
}

function renderDistribution(complaints) {
  const labels = complaints.map(({ status }) => getComplaintStatus(status).label);
  distribution.textContent = STATUS_LABELS.map(
    (label) => `${label}: ${labels.filter((item) => item === label).length}`,
  ).join(' · ');
}

function renderCategories({ categories, total }) {
  const rows = Object.entries(categories)
    .sort(([, a], [, b]) => b - a)
    .map(([category, count]) => createCategoryRow({ category, count }, total));
  categoryList.replaceChildren(...(rows.length ? rows : [createEmptyMessage('li')]));
}

async function saveChange(select, complaint) {
  const field = select.name;
  try {
    await updateComplaint(complaint.id, { [field]: select.value });
    showToast('Report updated.');
  } catch (error) {
    console.error(error);
    select.value = complaint[field];
    showToast(error instanceof ApiError ? error.message : 'Could not update the report. Please try again later.');
  }
  waitingSaves -= 1;
  // Loading earlier would reset the fields that are still waiting.
  if (waitingSaves === 0) {
    await load({ isUpdate: true, askToSignIn: true });
  }
}

function setUpSelect(select, complaint, label) {
  select.id = `${select.name}-${complaint.id}`;
  select.value = complaint[select.name];
  select.setAttribute('aria-label', `${label}: ${complaint.title}`);
  select.addEventListener('change', () => {
    waitingSaves += 1;
    lastSave = lastSave.then(() => saveChange(select, complaint));
  });
}

function createComplaintRow(complaint) {
  const { title, neighborhood, category, status, created_at: createdAt } = complaint;
  const row = rowTemplate.content.firstElementChild.cloneNode(true);
  const statusSelect = row.querySelector('[name="status"]');
  row.querySelector('b').textContent = title;
  row.querySelector('small').textContent = `${neighborhood} · ${category} · ${formatDate(createdAt)}`;
  statusSelect.append(...getStatusOptions(status).map(({ label, value }) => new Option(label, value)));
  statusSelect.dataset.status = getComplaintStatus(status).key;
  setUpSelect(statusSelect, complaint, 'Status');
  setUpSelect(row.querySelector('[name="priority"]'), complaint, 'Priority');
  return row;
}

function renderComplaints(complaints) {
  const focusedId = complaintList.contains(document.activeElement) ? document.activeElement.id : '';
  const rows = complaints.map(createComplaintRow);
  complaintList.replaceChildren(...(rows.length ? rows : [createEmptyMessage('li')]));
  document.getElementById(focusedId)?.focus({ preventScroll: true });
}

function showStatus(message, { isError = false } = {}) {
  statusElement.textContent = message;
  statusElement.classList.toggle('status--error', isError);
  statusElement.hidden = false;
  content.hidden = true;
}

// After a change the old numbers stay on the page until the new ones arrive.
async function load({ isUpdate = false, askToSignIn = false } = {}) {
  const requestId = ++latestRequestId;
  if (!isUpdate) {
    showStatus('Loading reports…');
  }
  try {
    const summary = await getComplaintSummary();
    if (requestId !== latestRequestId) {
      return;
    }
    renderStats(summary);
    renderDistribution(summary.complaints);
    renderCategories(summary);
    renderComplaints(summary.complaints);
    statusElement.hidden = true;
    content.hidden = false;
  } catch (error) {
    console.error(error);
    if (requestId !== latestRequestId) {
      return;
    }
    const accessMessage = error instanceof ApiError ? ERROR_MESSAGES[error.status] : undefined;
    if (accessMessage || content.hidden) {
      showStatus(accessMessage ?? 'Could not load the reports. Please try again later.', { isError: !accessMessage });
    }
    if (askToSignIn && error.status === 401) {
      openAccountDialog(accessMessage);
    }
  }
}

document.addEventListener('sessionchange', () => load());
load({ askToSignIn: true });
createUserAccess(document.getElementById('user-access'));
