import { getCurrentUser } from '../api/auth-api.js';
import { getComplaints, getPublicReports } from '../api/complaint-api.js';
import { getNeighborhoods } from '../api/neighborhood-api.js';
import { createComplaintMap } from '../components/complaint-map.js';

const categoryFilter = document.getElementById('complaint-category');
const neighborhoodFilter = document.getElementById('complaint-neighborhood');
const list = document.getElementById('complaint-list');
const rowTemplate = document.getElementById('complaint-row-template');
const complaintMap = createComplaintMap(document.getElementById('complaint-map'));

let complaints = [];
let publicReports = [];
// Shown instead of the list while there is nothing to filter.
let listNotice = 'Loading reports…';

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

function showListMessage(text) {
  const message = document.createElement('p');
  message.className = 'caption';
  message.textContent = text;
  list.replaceChildren(message);
}

function renderList() {
  const visible = complaints.filter(matchesFilters);
  if (listNotice) {
    showListMessage(listNotice);
  } else if (visible.length === 0) {
    showListMessage('No reports match these filters yet.');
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
  try {
    const user = await getCurrentUser();
    if (!user) {
      listNotice = 'Sign in to view report status.';
      return;
    }
    complaints = await getComplaints();
    listNotice = complaints.length === 0 ? 'No reports yet.' : '';
  } catch (error) {
    console.error(error);
    listNotice = 'Could not load the reports. Please try again later.';
  }
}

async function loadPublicReports() {
  try {
    publicReports = await getPublicReports();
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
  } catch (error) {
    console.error(error);
  }
}

async function init() {
  renderList();
  categoryFilter.addEventListener('change', render);
  neighborhoodFilter.addEventListener('change', render);

  await Promise.all([loadComplaints(), loadPublicReports(), loadNeighborhoodOptions()]);
  list.setAttribute('aria-busy', 'false');
  render();
}

init();
