function createRow(values, cellTag) {
  const row = document.createElement('tr');
  values.forEach((value, index) => {
    const cell = document.createElement(index === 0 ? 'th' : cellTag);
    if (index === 0) {
      cell.scope = cellTag === 'th' ? 'col' : 'row';
    }
    cell.textContent = value;
    row.append(cell);
  });
  return row;
}

// Fills a <table> with the numbers behind a chart.
export function renderDataTable(table, columns, rows) {
  const head = document.createElement('thead');
  const body = document.createElement('tbody');
  head.append(createRow(columns, 'th'));
  body.append(...rows.map((row) => createRow(row, 'td')));
  table.replaceChildren(head, body);
}
