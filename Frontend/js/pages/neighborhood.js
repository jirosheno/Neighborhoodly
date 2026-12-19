import { getNeighborhoods, getNeighborhoodById } from '../api/neighborhood-api.js';
import { createFacilitiesSection } from '../components/facilities-section.js';
import { DEFAULT_NEIGHBORHOOD_ID } from '../config.js';
import { RATING_CRITERIA, calculateOverallRating, getRatingLevel } from '../utils/helpers.js';
import { formatRating } from '../utils/formatters.js';

const MAX_RATING = 5;

const CRITERIA_INFO = {
  safety: {
    label: 'Safety',
    description: 'How safe the streets feel, including lighting and traffic.',
  },
  cleanliness: {
    label: 'Cleanliness',
    description: 'Waste collection and the upkeep of streets and public areas.',
  },
  facilities: {
    label: 'Facilities and services',
    description: 'Access to schools, healthcare, shops and public services.',
  },
  transportation: {
    label: 'Transportation',
    description: 'Public transport connections and ease of getting around.',
  },
  environment: {
    label: 'Environment',
    description: 'Green areas, air quality and noise levels.',
  },
};

const select = document.getElementById('neighborhood-select');
const statusElement = document.getElementById('details-status');
const content = document.getElementById('details-content');
const criteriaList = document.getElementById('criteria-list');
const criterionTemplate = document.getElementById('criterion-template');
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

function renderSummary(neighborhood) {
  const overallRating = calculateOverallRating(neighborhood.ratings);
  const level = getRatingLevel(overallRating);

  fields.location.textContent = `${neighborhood.district}, ${neighborhood.city}`;
  fields.name.textContent = neighborhood.name;
  fields.overallRating.textContent = formatRating(overallRating);
  fields.ratingLevel.textContent = level.label;
  fields.ratingBadge.className = `rating-badge rating-badge--${level.key}`;
}

function describeCriteria(ratings, rating) {
  // Several criteria can share the same rating, so all of them are listed.
  const labels = RATING_CRITERIA.filter((key) => ratings[key] === rating).map((key) => CRITERIA_INFO[key].label);
  return `${labels.join(', ')} (${formatRating(rating)})`;
}

function renderHighlights(ratings) {
  const values = RATING_CRITERIA.map((key) => ratings[key]);
  const highest = Math.max(...values);
  const lowest = Math.min(...values);

  fields.highlights.hidden = highest === lowest;
  fields.strongest.textContent = describeCriteria(ratings, highest);
  fields.weakest.textContent = describeCriteria(ratings, lowest);
}

function createCriterionItem(key, rating) {
  const { label, description } = CRITERIA_INFO[key];
  const level = getRatingLevel(rating);
  const item = criterionTemplate.content.firstElementChild.cloneNode(true);

  item.classList.add(`criterion--${level.key}`);
  item.querySelector('.criterion__name').textContent = label;
  item.querySelector('.criterion__description').textContent = description;
  item.querySelector('.criterion__fill').style.width = `${(rating / MAX_RATING) * 100}%`;
  item.querySelector('.criterion__value').textContent = formatRating(rating);
  item.querySelector('.criterion__level').textContent = level.label;
  return item;
}

function renderCriteria(ratings) {
  criteriaList.replaceChildren(...RATING_CRITERIA.map((key) => createCriterionItem(key, ratings[key])));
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
    renderHighlights(neighborhood.ratings);
    renderCriteria(neighborhood.ratings);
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
