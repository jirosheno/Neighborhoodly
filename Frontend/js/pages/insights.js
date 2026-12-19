import { getPublicReports } from '../api/complaint-api.js';
import { getQualityChart } from '../api/insights-api.js';
import { getNeighborhoods } from '../api/neighborhood-api.js';
import { DEFAULT_NEIGHBORHOOD_ID } from '../config.js';
import { countByCategory } from '../utils/helpers.js';

// Keeps rare categories visible as a short bar.
const MIN_BAR_PERCENT = 4;

const neighborhoodFilter = document.getElementById('insights-neighborhood');
const summary = document.getElementById('category-summary');
const list = document.getElementById('category-list');
const rowTemplate = document.getElementById('category-row-template');
const chart = document.getElementById('quality-chart');

let reports = [];

function createRow({ category, count }, total) {
  const row = rowTemplate.content.firstElementChild.cloneNode(true);
  row.querySelector('.category-row__name').textContent = category;
  row.querySelector('b').style.width = `${Math.max(MIN_BAR_PERCENT, (count / total) * 100)}%`;
  row.querySelector('strong').textContent = count;
  return row;
}

function render() {
  const visible = reports.filter(
    ({ neighborhood }) => !neighborhoodFilter.value || neighborhood === neighborhoodFilter.value,
  );
  const categories = countByCategory(visible);
  list.replaceChildren(...categories.map((item) => createRow(item, visible.length)));

  if (categories.length === 0) {
    summary.textContent = 'No public reports yet.';
    return;
  }
  // Several categories can share the highest count.
  const top = categories.filter(({ count }) => count === categories[0].count).map(({ category }) => category);
  summary.textContent = `Public reports: ${visible.length} · Most reported: ${top.join(', ')}`;
}

async function loadNeighborhoodOptions() {
  try {
    const neighborhoods = await getNeighborhoods();
    neighborhoodFilter.append(
      ...neighborhoods.map(({ name, district }) => new Option(`${name} · ${district}`, name)),
    );
    neighborhoodFilter.value = neighborhoods.find(({ id }) => id === DEFAULT_NEIGHBORHOOD_ID)?.name ?? '';
    neighborhoodFilter.disabled = false;
  } catch (error) {
    console.error(error);
  }
}

async function loadCategories() {
  try {
    [reports] = await Promise.all([getPublicReports(), loadNeighborhoodOptions()]);
    render();
    neighborhoodFilter.addEventListener('change', render);
  } catch (error) {
    console.error(error);
    summary.textContent = 'Could not load the reports. Please try again later.';
  }
}

async function loadChart() {
  try {
    const svg = new DOMParser().parseFromString(await getQualityChart(), 'image/svg+xml').documentElement;
    chart.replaceChildren(document.importNode(svg, true));
  } catch (error) {
    console.error(error);
    chart.textContent = 'Chart could not be generated.';
  }
}

loadCategories();
loadChart();
