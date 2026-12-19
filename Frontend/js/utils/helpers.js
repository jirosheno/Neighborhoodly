export const RATING_CRITERIA = ['safety', 'cleanliness', 'facilities', 'transportation', 'environment', 'community'];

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
