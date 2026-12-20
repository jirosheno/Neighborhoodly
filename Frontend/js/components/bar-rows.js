import { attachTooltip } from './chart-tooltip.js';

// Keeps small values visible as a short bar.
const MIN_BAR_PERCENT = 4;

const rowTemplate = document.createElement('template');
rowTemplate.innerHTML = `
  <li class="category-row">
    <span></span>
    <i aria-hidden="true"><b></b></i>
    <strong></strong>
  </li>
`;

// The tooltip text is optional.
export function createBarRow({ label, value, tooltip }, max) {
  const row = rowTemplate.content.firstElementChild.cloneNode(true);
  row.querySelector('span').textContent = label;
  row.querySelector('b').style.width = `${Math.max(MIN_BAR_PERCENT, (value / max) * 100)}%`;
  row.querySelector('strong').textContent = value;
  if (tooltip) {
    attachTooltip(row, { value, text: tooltip });
  }
  return row;
}

export function createCategoryRow({ category, count }, total) {
  const percent = Math.round((count / total) * 100);
  return createBarRow({ label: category, value: count, tooltip: `${category} · ${percent}% of ${total} reports` }, total);
}
