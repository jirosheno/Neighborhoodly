const CATEGORIES = [
  'Street lighting',
  'Waste and cleanliness',
  'Noise',
  'Road maintenance',
  'Public transportation',
  'Traffic and parking',
  'Safety',
  'Green spaces',
  'Public infrastructure',
];

const UPDATE_TITLES = [
  { pattern: /^Your report “.+” status changed to .+\.$/s, title: 'Report status changed' },
  { pattern: / commented on your discussion\.$/, title: 'New comment' },
  { pattern: / replied to your comment\.$/, title: 'New reply' },
];

// The backend sends one text per notice, so the type, title and affected area are read from it.
// Alerts and recommendations look like "Neighborhood alert: Title. Message."
export function describeNotification(text, areaNames) {
  const match = text.match(/^(Neighborhood alert|Recommendation): (.+?)[.!?](?:\s+(.+))?$/s);
  if (!match) {
    const title = UPDATE_TITLES.find(({ pattern }) => pattern.test(text))?.title ?? 'Notification';
    return { type: 'update', label: 'Update', title, message: text, affected: [] };
  }

  const [, label, title, message = ''] = match;
  return {
    type: label === 'Recommendation' ? 'recommendation' : 'alert',
    label,
    title,
    message,
    affected: [...areaNames, ...CATEGORIES].filter((name) => text.includes(name)),
  };
}
