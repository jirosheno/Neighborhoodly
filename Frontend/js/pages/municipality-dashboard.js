import { ApiError } from '../api/api-client.js';
import { getComplaintSummary } from '../api/complaint-api.js';
import { openAccountDialog } from '../components/account.js';
import { createCategoryRow } from '../components/bar-rows.js';
import { STATUS_LABELS, getComplaintStatus } from '../utils/complaint-status.js';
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

function createComplaintRow({ title, neighborhood, category, status, created_at: createdAt }) {
  const row = rowTemplate.content.firstElementChild.cloneNode(true);
  const tag = row.querySelector('.tag');
  const { key, label } = getComplaintStatus(status);
  row.querySelector('b').textContent = title;
  row.querySelector('small').textContent = `${neighborhood} · ${category} · ${formatDate(createdAt)}`;
  tag.textContent = label;
  tag.classList.add(`tag--${key}`);
  return row;
}

function renderComplaints(complaints) {
  const rows = complaints.map(createComplaintRow);
  complaintList.replaceChildren(...(rows.length ? rows : [createEmptyMessage('li')]));
}

function showStatus(message, { isError = false } = {}) {
  statusElement.textContent = message;
  statusElement.classList.toggle('status--error', isError);
  statusElement.hidden = false;
  content.hidden = true;
}

async function load({ askToSignIn = false } = {}) {
  const requestId = ++latestRequestId;
  showStatus('Loading reports…');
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
    showStatus(accessMessage ?? 'Could not load the reports. Please try again later.', { isError: !accessMessage });
    if (askToSignIn && error.status === 401) {
      openAccountDialog(accessMessage);
    }
  }
}

document.addEventListener('sessionchange', () => load());
load({ askToSignIn: true });
