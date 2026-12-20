import { getComplaints, getPublicReports } from '../api/complaint-api.js';
import { getNeighborhoods } from '../api/neighborhood-api.js';
import { createComplaintForm } from '../components/complaint-form.js';
import { createComplaintMap } from '../components/complaint-map.js';
import { createCaption } from '../utils/helpers.js';
import { getSessionUser, isStaff } from '../utils/session.js';

const categoryFilter = document.getElementById('complaint-category');
const neighborhoodFilter = document.getElementById('complaint-neighborhood');
const list = document.getElementById('complaint-list');
const listTitle = document.getElementById('complaint-list-title');
const rowTemplate = document.getElementById('complaint-row-template');
const complaintMap = createComplaintMap(document.getElementById('complaint-map'));
const complaintForm = createComplaintForm(document.getElementById('submit-report'), showNewComplaint);

let complaints = [];
let publicReports = [];
// Shown instead of the list while there is nothing to filter.
let listNotice = 'Loading reports…';
// Ignores a response that belongs to the previous user.
let latestRequestId = 0;

function matchesFilters({ category, neighborhood }) {
  return (
    (!categoryFilter.value || category === categoryFilter.value) &&
    (!neighborhoodFilter.value || neighborhood === neighborhoodFilter.value)
  );
}

function createRow({ title, neighborhood, category, status }) {
  const row = rowTemplate.content.firstElementChild.cloneNode(true);
  row.querySelector('b').textContent = title;
  row.querySelector('.report-row__details').textContent = `${neighborhood} · ${category}`;
  row.querySelector('.tag').textContent = status;
  return row;
}

function renderList() {
  const visible = complaints.filter(matchesFilters);
  if (listNotice) {
    list.replaceChildren(createCaption(listNotice));
  } else if (visible.length === 0) {
    list.replaceChildren(createCaption('No reports match these filters yet.'));
  } else {
    list.replaceChildren(...visible.map(createRow));
  }
}

function renderMap() {
  // The viewer's own public reports are in both responses, so they are drawn once.
  const pinKey = ({ lat, lon, category }) => `${lat}|${lon}|${category}`;
  const ownPins = new Set(complaints.map(pinKey));
  const otherReports = publicReports.filter((report) => !ownPins.has(pinKey(report)));
  complaintMap.showReports([...complaints, ...otherReports].filter(matchesFilters));
}

function render() {
  renderList();
  renderMap();
}

async function loadComplaints() {
  const requestId = ++latestRequestId;
  let user = null;
  let result = [];
  let notice = '';
  try {
    user = await getSessionUser();
    if (user) {
      result = await getComplaints();
      notice = result.length === 0 ? 'No reports yet.' : '';
    } else {
      notice = 'Sign in to view report status.';
    }
  } catch (error) {
    console.error(error);
    notice = 'Could not load the reports. Please try again later.';
  }

  if (requestId === latestRequestId) {
    complaints = result;
    listNotice = notice;
    // Staff accounts receive the reports of every resident.
    listTitle.textContent = isStaff(user) ? 'All reports' : 'Your reports';
    list.setAttribute('aria-busy', 'false');
    render();
  }
}

function handleSessionChange() {
  // The previous user's reports must not stay on the page.
  complaints = [];
  listNotice = 'Loading reports…';
  render();
  loadComplaints();
}

// Filters that would hide the new report are cleared.
function showNewComplaint(complaint) {
  if (!matchesFilters(complaint)) {
    categoryFilter.value = '';
    neighborhoodFilter.value = '';
  }
  loadComplaints();
}

async function loadPublicReports() {
  try {
    publicReports = await getPublicReports();
    render();
  } catch (error) {
    console.error(error);
  }
}

async function loadNeighborhoodOptions() {
  try {
    const neighborhoods = await getNeighborhoods();
    neighborhoodFilter.append(
      ...neighborhoods.map(({ name, district }) => new Option(`${name} · ${district}`, name)),
    );
    neighborhoodFilter.disabled = false;
    complaintForm.setNeighborhoods(neighborhoods);
  } catch (error) {
    console.error(error);
  }
}

categoryFilter.addEventListener('change', render);
neighborhoodFilter.addEventListener('change', render);
document.addEventListener('sessionchange', handleSessionChange);

renderList();
loadComplaints();
loadPublicReports();
loadNeighborhoodOptions();
