import { getPosts } from '../api/community-api.js';
import { getStats } from '../api/insights-api.js';
import { getNeighborhoods, getNeighborhoodById } from '../api/neighborhood-api.js';
import { startCarousel } from '../components/carousel.js';
import { createHeatmap } from '../components/heatmap.js';
import { showIntro } from '../components/intro.js';
import { createPostPreview } from '../components/post-preview.js';
import { createScoreCard } from '../components/score-card.js';
import { renderStats } from '../components/stats.js';
import { DEFAULT_NEIGHBORHOOD_ID } from '../config.js';
import { createCaption } from '../utils/helpers.js';
import { getRatingLevel } from '../utils/rating-criteria.js';

const FEATURED_COUNT = 3;
const LATEST_POST_COUNT = 2;

const stats = document.getElementById('stats');
const select = document.getElementById('neighborhood-select');
const statusElement = document.getElementById('neighborhood-status');
const card = document.getElementById('neighborhood-card');
const featured = document.getElementById('featured');
const latestPosts = document.getElementById('latest-posts');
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
  const level = getRatingLevel(neighborhood.overall);

  fields.location.textContent = `${neighborhood.district}, Ankara`;
  fields.name.textContent = neighborhood.name;
  fields.description.textContent = neighborhood.description;
  fields.overallRating.textContent = neighborhood.overall;
  fields.ratingLevel.textContent = level.label;
  fields.ratingBadge.className = `rating-badge level--${level.key}`;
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

// The selected neighborhood is already shown in the card above.
function renderFeatured(neighborhoods) {
  featured.replaceChildren(
    ...neighborhoods
      .filter(({ id }) => String(id) !== select.value)
      .slice(0, FEATURED_COUNT)
      .map(createScoreCard),
  );
}

async function loadNeighborhoods() {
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
  select.addEventListener('change', () => {
    loadNeighborhood(select.value);
    renderFeatured(neighborhoods);
  });

  renderFeatured(neighborhoods);
  await loadNeighborhood(select.value);
}

async function loadStats() {
  try {
    renderStats(stats, await getStats());
  } catch (error) {
    console.error(error);
    stats.hidden = true;
    document.getElementById('stats-caption').textContent = 'Could not load the summary. Please try again later.';
  }
}

async function loadLatestPosts() {
  try {
    const posts = (await getPosts()).slice(0, LATEST_POST_COUNT);
    latestPosts.replaceChildren(
      ...(posts.length > 0 ? posts.map(createPostPreview) : [createCaption('No public discussions yet.')]),
    );
  } catch (error) {
    console.error(error);
    latestPosts.replaceChildren(createCaption('Could not load the discussions. Please try again later.'));
  } finally {
    latestPosts.setAttribute('aria-busy', 'false');
  }
}

document.getElementById('today').textContent = new Intl.DateTimeFormat('en', { dateStyle: 'long' }).format(new Date());

showIntro();
startCarousel(document.getElementById('hero-carousel'));
loadStats();
loadNeighborhoods();
loadLatestPosts();
createHeatmap(document.getElementById('map-section'));
