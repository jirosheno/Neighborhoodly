import { getPosts } from '../api/community-api.js';
import { getNeighborhoods } from '../api/neighborhood-api.js';
import { createPostForm } from '../components/post-form.js';
import { createPostPreview } from '../components/post-preview.js';
import { createCaption, normalizeText } from '../utils/helpers.js';

const searchInput = document.getElementById('post-search');
const districtFilter = document.getElementById('post-district');
const neighborhoodFilter = document.getElementById('post-neighborhood');
const categoryFilter = document.getElementById('post-category');
const list = document.getElementById('post-list');
const postForm = createPostForm(document.getElementById('post-form'), showNewPost);

let posts = [];

function matchesFilters({ body, district, neighborhood_id: neighborhoodId, category }) {
  return (
    normalizeText(body).includes(normalizeText(searchInput.value.trim())) &&
    (!districtFilter.value || district === districtFilter.value) &&
    (!neighborhoodFilter.value || String(neighborhoodId) === neighborhoodFilter.value) &&
    (!categoryFilter.value || category === categoryFilter.value)
  );
}

function render() {
  const visible = posts.filter(matchesFilters);
  if (visible.length > 0) {
    list.replaceChildren(...visible.map(createPostPreview));
  } else {
    list.replaceChildren(
      createCaption(posts.length > 0 ? 'No discussions match these filters yet.' : 'No public discussions yet.'),
    );
  }
}

async function loadPosts() {
  try {
    posts = await getPosts();
    render();
  } catch (error) {
    console.error(error);
    list.replaceChildren(createCaption('Could not load the discussions. Please try again later.'));
  } finally {
    list.setAttribute('aria-busy', 'false');
  }
}

async function loadNeighborhoodOptions() {
  try {
    const neighborhoods = await getNeighborhoods();
    const districts = [...new Set(neighborhoods.map(({ district }) => district))];
    districtFilter.append(...districts.map((district) => new Option(district)));
    neighborhoodFilter.append(
      ...neighborhoods.map(({ id, name, district }) => new Option(`${name} · ${district}`, id)),
    );
    districtFilter.disabled = false;
    neighborhoodFilter.disabled = false;
    postForm.setNeighborhoods(neighborhoods);
  } catch (error) {
    console.error(error);
  }
}

// The new discussion comes first, so filters that could hide it are cleared.
function showNewPost() {
  [searchInput, districtFilter, neighborhoodFilter, categoryFilter].forEach((filter) => {
    filter.value = '';
  });
  loadPosts();
}

searchInput.addEventListener('input', render);
[districtFilter, neighborhoodFilter, categoryFilter].forEach((filter) => filter.addEventListener('change', render));

loadPosts();
loadNeighborhoodOptions();
