export const RATING_CRITERIA = ['safety', 'cleanliness', 'facilities', 'transportation', 'environment', 'community'];

// Most frequent category first, ties in alphabetical order.
export function countByCategory(reports) {
  const counts = new Map();
  reports.forEach(({ category }) => counts.set(category, (counts.get(category) ?? 0) + 1));
  return [...counts]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
}

// Scores are out of 100.
export function getRatingLevel(score) {
  if (score >= 80) {
    return { key: 'good', label: 'Good' };
  }
  if (score >= 60) {
    return { key: 'fair', label: 'Fair' };
  }
  return { key: 'poor', label: 'Poor' };
}
