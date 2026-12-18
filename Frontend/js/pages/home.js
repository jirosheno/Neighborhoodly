import { getNeighborhoods, getNeighborhoodById } from '../api/neighborhood-api.js';
import { DEFAULT_NEIGHBORHOOD_ID } from '../config.js';
import { calculateOverallRating, getRatingLevel } from '../utils/helpers.js';
import { formatNumber, formatRating } from '../utils/formatters.js';

const select = document.getElementById('neighborhood-select');
const statusElement = document.getElementById('neighborhood-status');
const card = document.getElementById('neighborhood-card');
const fields = Object.fromEntries(
  [...card.querySelectorAll('[data-field]')].map((element) => [element.dataset.field, element]),
);

// Ignores responses that arrive after the user has already picked another neighborhood.
let latestRequestId = 0;

function showStatus(message, { isError = false } = {}) {
  statusElement.textContent = message;
  statusElement.classList.toggle('status--error', isError);
  statusElement.hidden = false;
  card.hidden = true;
}

function setCardLoading(isLoading) {
  card.classList.toggle('is-loading', isLoading);
  card.setAttribute('aria-busy', String(isLoading));
}

function renderNeighborhood(neighborhood) {
  const overallRating = calculateOverallRating(neighborhood.ratings);
  const level = getRatingLevel(overallRating);

  fields.location.textContent = `${neighborhood.district}, ${neighborhood.city}`;
  fields.name.textContent = neighborhood.name;
  fields.description.textContent = neighborhood.description;
  fields.population.textContent = formatNumber(neighborhood.population);
  fields.overallRating.textContent = formatRating(overallRating);
  fields.ratingLevel.textContent = level.label;
  fields.ratingBadge.className = `rating-badge rating-badge--${level.key}`;
  fields.detailsLink.href = `neighborhood.html?id=${encodeURIComponent(neighborhood.id)}`;

  statusElement.hidden = true;
  card.hidden = false;
}

async function loadNeighborhood(id) {
  const requestId = ++latestRequestId;

  if (card.hidden) {
    showStatus('Loading neighborhood…');
  } else {
    setCardLoading(true);
  }

  try {
    const neighborhood = await getNeighborhoodById(id);
    if (requestId === latestRequestId) {
      renderNeighborhood(neighborhood);
    }
  } catch (error) {
    console.error(error);
    if (requestId === latestRequestId) {
      showStatus('We could not load this neighborhood. Please try again later.', { isError: true });
    }
  } finally {
    if (requestId === latestRequestId) {
      setCardLoading(false);
    }
  }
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
  const hasDefault = neighborhoods.some(({ id }) => id === DEFAULT_NEIGHBORHOOD_ID);
  select.value = String(hasDefault ? DEFAULT_NEIGHBORHOOD_ID : neighborhoods[0].id);
  select.disabled = false;
  select.addEventListener('change', () => loadNeighborhood(select.value));

  await loadNeighborhood(select.value);
}

init();
