import { attachTooltip } from './chart-tooltip.js';

const columnTemplate = document.createElement('template');
columnTemplate.innerHTML = `
  <li class="trend__month">
    <div class="trend__plot">
      <strong></strong>
      <i aria-hidden="true"></i>
    </div>
    <span></span>
  </li>
`;

function createColumn({ label, count, tooltip }, highest) {
  const column = columnTemplate.content.firstElementChild.cloneNode(true);
  const bar = column.querySelector('i');
  column.querySelector('strong').textContent = count;
  column.querySelector('span').textContent = label;
  bar.style.setProperty('--share', highest ? count / highest : 0);
  bar.hidden = count === 0;
  attachTooltip(column, { value: count, text: tooltip });
  return column;
}

export function renderTrendChart(list, months) {
  const highest = Math.max(...months.map(({ count }) => count));
  list.replaceChildren(...months.map((month) => createColumn(month, highest)));
}
