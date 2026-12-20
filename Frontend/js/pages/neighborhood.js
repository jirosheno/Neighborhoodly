import { getNeighborhoods, getNeighborhoodById } from '../api/neighborhood-api.js';
import { createFacilitiesSection } from '../components/facilities-section.js';
import { DEFAULT_NEIGHBORHOOD_ID } from '../config.js';
import { RATING_CRITERIA, getRatingLevel } from '../utils/rating-criteria.js';

const select = document.getElementById('neighborhood-select');
const statusElement = document.getElementById('details-status');
const content = document.getElementById('details-content');
const criteriaList = document.getElementById('criteria-list');
const criterionTemplate = document.getElementById('criterion-template');
const recentReports = document.getElementById('recent-reports');
const recentDiscussions = document.getElementById('recent-discussions');
const fields = Object.fromEntries(
  [...content.querySelectorAll('[data-field]')].map((element) => [element.dataset.field, element]),
);
const facilitiesSection = createFacilitiesSection(document.getElementById('facilities'));

// Ignores responses that arrive after the user has already picked another neighborhood.
let latestRequestId = 0;

function showStatus(message, { isError = false } = {}) {
  statusElement.textContent = message;
  statusElement.classList.toggle('status--error', isError);
  statusElement.hidden = false;
  content.hidden = true;
}

function setContentLoading(isLoading) {
  content.classList.toggle('is-loading', isLoading);
  content.setAttribute('aria-busy', String(isLoading));
}

function renderSummary({ district, name, description, overall }) {
  const level = getRatingLevel(overall);

  fields.location.textContent = `${district} · ILLUSTRATIVE INDEX`;
  fields.name.textContent = name;
  fields.description.textContent = description;
  fields.overallRating.textContent = overall;
  fields.ratingLevel.textContent = level.label;
  fields.ratingBadge.className = `rating-badge level--${level.key}`;
}

function describeCriteria(scores, score) {
  // Several criteria can share the same rating, so all of them are listed.
  const labels = RATING_CRITERIA.filter(({ key }) => scores[key] === score).map(({ label }) => label);
  return `${labels.join(', ')} (${score})`;
}

function renderHighlights(scores) {
  const values = RATING_CRITERIA.map(({ key }) => scores[key]);
  const highest = Math.max(...values);
  const lowest = Math.min(...values);

  fields.highlights.hidden = highest === lowest;
  fields.strongest.textContent = describeCriteria(scores, highest);
  fields.weakest.textContent = describeCriteria(scores, lowest);
}

function createCriterionItem({ label, description }, score) {
  const level = getRatingLevel(score);
  const item = criterionTemplate.content.firstElementChild.cloneNode(true);

  item.querySelector('.criterion__name').textContent = label;
  item.querySelector('.criterion__description').textContent = description;
  item.querySelector('.criterion__bar i').style.width = `${score}%`;
  item.querySelector('.criterion__score').textContent = `${score}/100`;
  item.querySelector('.level-tag').textContent = level.label;
  item.querySelector('.level-tag').classList.add(`level--${level.key}`);
  return item;
}

function renderCriteria(scores) {
  criteriaList.replaceChildren(...RATING_CRITERIA.map((criterion) => createCriterionItem(criterion, scores[criterion.key])));
}

function renderLines(list, lines, emptyText) {
  list.replaceChildren(
    ...(lines.length > 0 ? lines : [emptyText]).map((text) => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }),
  );
}

function renderActivity({ recent_reports: reports, discussions }) {
  const reportLines = reports.map(({ category, status }) => `${category} · ${status}`);
  renderLines(recentReports, reportLines, 'No public reports.');
  // Discussions are written by users, so only the empty message is translated.
  recentDiscussions.translate = discussions.length === 0;
  renderLines(recentDiscussions, discussions.map(({ body }) => body), 'No posts yet.');
}

async function loadNeighborhood(id) {
  const requestId = ++latestRequestId;

  if (content.hidden) {
    showStatus('Loading neighborhood…');
  } else {
    setContentLoading(true);
  }

  // Loaded separately so the ratings stay visible if the facilities fail.
  facilitiesSection.load(id);

  try {
    const neighborhood = await getNeighborhoodById(id);
    if (requestId !== latestRequestId) {
      return;
    }
    renderSummary(neighborhood);
    renderHighlights(neighborhood.scores);
    renderCriteria(neighborhood.scores);
    renderActivity(neighborhood);
    document.title = `${neighborhood.name} quality details · Neighborhoodly`;
    statusElement.hidden = true;
    content.hidden = false;
  } catch (error) {
    console.error(error);
    if (requestId === latestRequestId) {
      showStatus('We could not load this neighborhood. Please try again later.', { isError: true });
    }
  } finally {
    if (requestId === latestRequestId) {
      setContentLoading(false);
    }
  }
}

function handleSelectChange() {
  // Keeps the address in sync so the page can be refreshed or shared.
  window.history.replaceState(null, '', `?id=${encodeURIComponent(select.value)}`);
  loadNeighborhood(select.value);
}

async function init() {
  let neighborhoods;
  try {
    neighborhoods = await getNeighborhoods();
  } catch (error) {
    console.error(error);
    select.replaceChildren(new Option('Unavailable'));
    showStatus('We could not load the neighborhood list. Please try again later.', { isError: true });
    return;
  }

  if (neighborhoods.length === 0) {
    select.replaceChildren(new Option('No neighborhoods'));
    showStatus('No neighborhoods are available yet.');
    return;
  }

  select.replaceChildren(...neighborhoods.map(({ id, name }) => new Option(name, id)));
  select.disabled = false;
  select.addEventListener('change', handleSelectChange);

  const requestedId = new URLSearchParams(window.location.search).get('id') ?? String(DEFAULT_NEIGHBORHOOD_ID);
  const isKnown = neighborhoods.some(({ id }) => String(id) === requestedId);

  if (!isKnown) {
    const placeholder = new Option('Select a neighborhood', '', true, true);
    placeholder.disabled = true;
    select.prepend(placeholder);
    showStatus('We could not find this neighborhood. Please choose one from the list.', { isError: true });
    return;
  }

  select.value = requestedId;
  await loadNeighborhood(requestedId);
}

init();
