import { iconMarkup } from '../utils/icons.js';
import { RATING_CRITERIA } from '../utils/rating-criteria.js';

const cardTemplate = document.createElement('template');
cardTemplate.innerHTML = `
  <article class="card score-card">
    <div class="score-card__top">
      <div>
        <h3></h3>
        <span class="tag"></span>
      </div>
      <span class="score-card__score"></span>
    </div>
    <div class="score-card__bar"><i></i></div>
    <p class="score-card__description"></p>
    <small>NEIGHBORHOOD INDEX · /100</small>
    <p class="caption"></p>
    <a class="text-button">Neighborhood details ${iconMarkup('arrow-up-right')}</a>
  </article>
`;

export function createScoreCard({ id, name, district, description, overall, scores }) {
  const card = cardTemplate.content.firstElementChild.cloneNode(true);
  const ranked = [...RATING_CRITERIA].sort((a, b) => scores[b.key] - scores[a.key]);

  card.querySelector('h3').textContent = name;
  card.querySelector('.tag').textContent = district;
  card.querySelector('.score-card__score').textContent = overall;
  card.querySelector('.score-card__bar i').style.width = `${overall}%`;
  card.querySelector('.score-card__description').textContent = description;
  card.querySelector('.caption').textContent = `Strength: ${ranked[0].label} · Focus: ${ranked.at(-1).label}`;
  card.querySelector('a').href = `neighborhood.html?id=${encodeURIComponent(id)}`;
  return card;
}
