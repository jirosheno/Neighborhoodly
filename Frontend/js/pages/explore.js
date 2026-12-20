import { getNeighborhoods } from '../api/neighborhood-api.js';
import { createScoreCard } from '../components/score-card.js';
import { createCaption, normalizeText } from '../utils/helpers.js';

// A neighborhood counts as strong in a dimension from this score on.
const STRENGTH_SCORE = 70;

const searchInput = document.getElementById('area-search');
const districtFilter = document.getElementById('district-filter');
const scoreFilter = document.getElementById('score-filter');
const dimensionFilter = document.getElementById('dimension-filter');
const cards = document.getElementById('all-cards');

let neighborhoods = [];

function matchesFilters({ name, district, overall, scores }) {
  return (
    normalizeText(`${name} ${district}`).includes(normalizeText(searchInput.value.trim())) &&
    (!districtFilter.value || district === districtFilter.value) &&
    overall >= Number(scoreFilter.value) &&
    (!dimensionFilter.value || scores[dimensionFilter.value] >= STRENGTH_SCORE)
  );
}

function render() {
  const visible = neighborhoods.filter(matchesFilters);
  if (visible.length === 0) {
    cards.replaceChildren(createCaption('No neighborhoods match these filters.'));
    return;
  }
  cards.replaceChildren(...visible.map(createScoreCard));
}

async function init() {
  cards.replaceChildren(createCaption('Loading neighborhoods…'));
  try {
    neighborhoods = await getNeighborhoods();
  } catch (error) {
    console.error(error);
    cards.replaceChildren(createCaption('Could not load the neighborhoods. Please try again later.'));
    return;
  } finally {
    cards.setAttribute('aria-busy', 'false');
  }

  const districts = [...new Set(neighborhoods.map(({ district }) => district))];
  districtFilter.append(...districts.map((district) => new Option(district)));
  searchInput.addEventListener('input', render);
  [districtFilter, scoreFilter, dimensionFilter].forEach((filter) => filter.addEventListener('change', render));
  render();
}

init();
