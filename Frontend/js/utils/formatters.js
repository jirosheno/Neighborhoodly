const dateFormatter = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });

export function formatDate(value) {
  return dateFormatter.format(new Date(value));
}
