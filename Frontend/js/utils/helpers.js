// Most frequent category first, ties in alphabetical order.
export function countByCategory(reports) {
  const counts = new Map();
  reports.forEach(({ category }) => counts.set(category, (counts.get(category) ?? 0) + 1));
  return [...counts]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
}

// Several categories can share the highest count.
export function getTopCategories(reports) {
  const categories = countByCategory(reports);
  return categories.filter(({ count }) => count === categories[0].count).map(({ category }) => category);
}

// Lets "kizilay" match "Kızılay".
export function normalizeText(text) {
  return text.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i');
}

export function createCaption(text) {
  const caption = document.createElement('p');
  caption.className = 'caption';
  caption.textContent = text;
  return caption;
}
