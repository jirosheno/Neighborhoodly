const numberFormatter = new Intl.NumberFormat('en-US');

export function formatNumber(value) {
  return numberFormatter.format(value);
}

export function formatRating(value) {
  return Number(value).toFixed(1);
}
