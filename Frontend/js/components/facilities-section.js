import { getFacilities } from '../api/facility-api.js';
import { createCaption } from '../utils/helpers.js';

const cardTemplate = document.createElement('template');
cardTemplate.innerHTML = `
  <article class="card facility-card">
    <span class="tag"></span>
    <h3></h3>
    <p></p>
  </article>
`;

export function createFacilitiesSection(root) {
  const filter = root.querySelector('#facility-filter');
  const list = root.querySelector('#facility-list');

  let facilities = [];
  // Ignores responses for a neighborhood that is no longer selected.
  let latestRequestId = 0;

  function createCard({ kind, name, neighborhood, description }) {
    const card = cardTemplate.content.firstElementChild.cloneNode(true);
    card.querySelector('.tag').textContent = kind;
    card.querySelector('h3').textContent = name;
    card.querySelector('p').textContent = [neighborhood, description].filter(Boolean).join(' · ');
    return card;
  }

  function render() {
    const visible = facilities.filter(({ kind }) => !filter.value || kind === filter.value);
    if (visible.length === 0) {
      list.replaceChildren(createCaption('No facility listings yet.'));
      return;
    }
    list.replaceChildren(...visible.map(createCard));
  }

  // Loads the facilities of every neighborhood when no id is given.
  async function load(neighborhoodId) {
    const requestId = ++latestRequestId;
    filter.disabled = true;
    list.setAttribute('aria-busy', 'true');
    list.replaceChildren();

    try {
      const result = await getFacilities(neighborhoodId);
      if (requestId === latestRequestId) {
        facilities = result;
        filter.disabled = false;
        render();
      }
    } catch (error) {
      console.error(error);
      if (requestId === latestRequestId) {
        list.replaceChildren(createCaption('Could not load the facilities. Please try again later.'));
      }
    } finally {
      if (requestId === latestRequestId) {
        list.setAttribute('aria-busy', 'false');
      }
    }
  }

  filter.addEventListener('change', render);

  return { load };
}
