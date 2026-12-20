// Keeps rare categories visible as a short bar.
const MIN_BAR_PERCENT = 4;

const rowTemplate = document.createElement('template');
rowTemplate.innerHTML = `
  <li class="category-row">
    <span></span>
    <i aria-hidden="true"><b></b></i>
    <strong></strong>
  </li>
`;

export function createCategoryRow({ category, count }, total) {
  const row = rowTemplate.content.firstElementChild.cloneNode(true);
  row.querySelector('span').textContent = category;
  row.querySelector('b').style.width = `${Math.max(MIN_BAR_PERCENT, (count / total) * 100)}%`;
  row.querySelector('strong').textContent = count;
  return row;
}
