import { getFacilities } from '../api/facility-api.js';

export function createFacilitiesSection(root) {
  const filter = root.querySelector('#facility-filter');
  const list = root.querySelector('#facility-list');
  const cardTemplate = root.querySelector('#facility-card-template');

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

  function showMessage(text) {
    const message = document.createElement('p');
    message.className = 'caption';
    message.textContent = text;
    list.replaceChildren(message);
  }

  function render() {
    const visible = facilities.filter(({ kind }) => !filter.value || kind === filter.value);
    if (visible.length === 0) {
      showMessage('No facility listings yet.');
      return;
    }
    list.replaceChildren(...visible.map(createCard));
  }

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
        showMessage('Could not load the facilities. Please try again later.');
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
