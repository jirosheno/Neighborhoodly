import { getPublicReports } from '../api/complaint-api.js';
import { getQualityChart, getReportHistory, getStats } from '../api/insights-api.js';
import { getNeighborhoods } from '../api/neighborhood-api.js';
import { createBarRow, createCategoryRow } from '../components/bar-rows.js';
import { renderDataTable } from '../components/data-table.js';
import { renderStats } from '../components/stats.js';
import { getTheme } from '../components/theme-switcher.js';
import { renderTrendChart } from '../components/trend-chart.js';
import { DEFAULT_NEIGHBORHOOD_ID } from '../config.js';
import { groupByMonth } from '../utils/formatters.js';
import { countByCategory, getTopCategories } from '../utils/helpers.js';
import { RATING_CRITERIA, getRatingLevel } from '../utils/rating-criteria.js';

const TREND_MONTHS = 6;

const byId = (id) => document.getElementById(id);
const chart = byId('quality-chart');
const criterionSelect = byId('comparison-criterion');
const problemsFilter = byId('insights-neighborhood');
const trendNeighborhood = byId('trend-neighborhood');
const trendCategory = byId('trend-category');

// Several sections need these, so each is requested once.
const neighborhoodsRequest = getNeighborhoods();
const reportsRequest = getPublicReports();

const roundScore = (score) => Math.round(score * 10) / 10;

async function loadStats() {
  try {
    const [summary, reports] = await Promise.all([getStats(), reportsRequest]);
    renderStats(byId('stats'), summary);
    byId('top-problem').textContent = reports.length ? getTopCategories(reports).join(', ') : 'None yet';
  } catch (error) {
    console.error(error);
    byId('stats').hidden = true;
    byId('stats-caption').textContent = 'Could not load the summary. Please try again later.';
  }
}

async function loadChart() {
  const theme = getTheme();
  try {
    const markup = await getQualityChart(theme);
    // Skips a chart that arrives after the theme has changed again.
    if (theme === getTheme()) {
      const svg = new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;
      chart.replaceChildren(document.importNode(svg, true));
    }
  } catch (error) {
    console.error(error);
    chart.textContent = 'Chart could not be generated.';
  }
}

function renderComparison(neighborhoods) {
  const { key, label } = RATING_CRITERIA.find((criterion) => criterion.key === criterionSelect.value);
  const ranked = [...neighborhoods].sort((a, b) => b.scores[key] - a.scores[key]);
  const average = roundScore(ranked.reduce((sum, { scores }) => sum + scores[key], 0) / ranked.length);

  // Several neighborhoods can share the same score, so all of them are listed.
  const describe = (score) => {
    const names = ranked.filter(({ scores }) => scores[key] === score).map(({ name }) => name);
    return `${names.join(', ')} (${score})`;
  };

  byId('comparison-heading').textContent = `${label} scores`;
  byId('comparison-summary').textContent = [
    `Highest: ${describe(ranked[0].scores[key])}`,
    `Lowest: ${describe(ranked.at(-1).scores[key])}`,
    `Average: ${average}`,
  ].join(' · ');
  byId('comparison-list').replaceChildren(
    ...ranked.map(({ name, scores }) => {
      const gap = roundScore(scores[key] - average);
      const tooltip = `${name} · ${getRatingLevel(scores[key]).label} · ${gap < 0 ? '−' : '+'}${Math.abs(gap)} vs average`;
      return createBarRow({ label: name, value: scores[key], tooltip }, 100);
    }),
  );
}

async function loadComparison() {
  let neighborhoods;
  try {
    neighborhoods = await neighborhoodsRequest;
  } catch (error) {
    console.error(error);
    byId('comparison-summary').textContent = 'Could not load the scores. Please try again later.';
    return;
  }
  if (neighborhoods.length === 0) {
    byId('comparison-summary').textContent = 'No neighborhoods are available yet.';
    return;
  }

  renderDataTable(
    byId('comparison-table'),
    ['Neighborhood', ...RATING_CRITERIA.map(({ label }) => label), 'Overall'],
    neighborhoods.map(({ name, scores, overall }) => [name, ...RATING_CRITERIA.map(({ key }) => scores[key]), overall]),
  );
  byId('comparison-details').hidden = false;
  criterionSelect.disabled = false;
  criterionSelect.addEventListener('change', () => renderComparison(neighborhoods));
  renderComparison(neighborhoods);
}

async function addNeighborhoodOptions(select) {
  try {
    const neighborhoods = await neighborhoodsRequest;
    select.append(...neighborhoods.map(({ name, district }) => new Option(`${name} · ${district}`, name)));
    select.disabled = false;
    return neighborhoods;
  } catch (error) {
    console.error(error);
    return [];
  }
}

function renderProblems(reports) {
  const visible = reports.filter(({ neighborhood }) => !problemsFilter.value || neighborhood === problemsFilter.value);
  byId('category-list').replaceChildren(
    ...countByCategory(visible).map((item) => createCategoryRow(item, visible.length)),
  );
  byId('category-summary').textContent = visible.length
    ? `Public reports: ${visible.length} · Most reported: ${getTopCategories(visible).join(', ')}`
    : 'No public reports yet.';
}

async function loadProblems() {
  try {
    const [reports, neighborhoods] = await Promise.all([reportsRequest, addNeighborhoodOptions(problemsFilter)]);
    problemsFilter.value = neighborhoods.find(({ id }) => id === DEFAULT_NEIGHBORHOOD_ID)?.name ?? '';
    problemsFilter.addEventListener('change', () => renderProblems(reports));
    renderProblems(reports);
  } catch (error) {
    console.error(error);
    byId('category-summary').textContent = 'Could not load the reports. Please try again later.';
  }
}

function describeTrend(months) {
  const counts = months.map(({ reports }) => reports.length);
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total === 0) {
    return 'No public reports match these filters.';
  }
  const highest = Math.max(...counts);
  const busiest = months.filter(({ reports }) => reports.length === highest).map(({ name }) => name);
  const [previous, current] = months.slice(-2);
  return [
    `Last six months: ${total}`,
    `${current.name} so far: ${current.reports.length}`,
    `${previous.name}: ${previous.reports.length}`,
    `Busiest: ${busiest.join(', ')}`,
  ].join(' · ');
}

function renderTrend(reports) {
  const visible = reports.filter(
    ({ neighborhood, category }) =>
      (!trendNeighborhood.value || neighborhood === trendNeighborhood.value) &&
      (!trendCategory.value || category === trendCategory.value),
  );
  const months = groupByMonth(visible, TREND_MONTHS).map((month) => ({
    ...month,
    topProblem: month.reports.length ? getTopCategories(month.reports).join(', ') : 'None',
  }));

  byId('trend-summary').textContent = describeTrend(months);
  renderTrendChart(
    byId('trend-chart'),
    months.map(({ name, shortName, reports: { length }, topProblem }) => ({
      label: shortName,
      count: length,
      tooltip: `${name} · Most reported: ${topProblem}`,
    })),
  );
  renderDataTable(
    byId('trend-table'),
    ['Month', 'Reports', 'Most reported problem'],
    months.map(({ name, reports: { length }, topProblem }) => [name, length, topProblem]),
  );
}

async function loadTrend() {
  try {
    const [{ reports, isComplete }] = await Promise.all([
      getReportHistory(),
      addNeighborhoodOptions(trendNeighborhood),
    ]);
    if (!isComplete) {
      byId('trend-source').textContent =
        'The public report list has no dates yet, so only the latest public reports of each neighborhood are counted (five at most).';
    }
    const categories = [...new Set(reports.map(({ category }) => category))].sort();
    trendCategory.append(...categories.map((category) => new Option(category)));
    trendCategory.disabled = false;
    byId('trend-details').hidden = false;
    [trendNeighborhood, trendCategory].forEach((filter) =>
      filter.addEventListener('change', () => renderTrend(reports)),
    );
    renderTrend(reports);
  } catch (error) {
    console.error(error);
    byId('trend-summary').textContent = 'Could not load the reports. Please try again later.';
  }
}

document.addEventListener('themechange', loadChart);
loadStats();
loadChart();
loadComparison();
loadProblems();
loadTrend();
