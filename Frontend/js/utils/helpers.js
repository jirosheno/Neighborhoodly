export const RATING_CRITERIA = ['safety', 'cleanliness', 'facilities', 'transportation', 'environment'];

export function average(values) {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function roundTo(value, decimals = 1) {
  const factor = 10 ** decimals;
  // EPSILON avoids float errors such as 3.75 rounding down to 3.7.
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function calculateOverallRating(ratings) {
  const values = RATING_CRITERIA.map((key) => ratings[key]);
  return roundTo(average(values), 1);
}
