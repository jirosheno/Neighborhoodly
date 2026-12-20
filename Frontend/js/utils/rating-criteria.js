export const RATING_CRITERIA = [
  {
    key: 'safety',
    label: 'Safety',
    description: 'How safe the streets feel, including lighting and traffic.',
  },
  {
    key: 'cleanliness',
    label: 'Cleanliness',
    description: 'Waste collection and the upkeep of streets and public areas.',
  },
  {
    key: 'transportation',
    label: 'Transportation',
    description: 'Public transport connections and ease of getting around.',
  },
  {
    key: 'environment',
    label: 'Environment',
    description: 'Green areas, air quality and noise levels.',
  },
  {
    key: 'facilities',
    label: 'Facilities',
    description: 'Access to schools, healthcare, shops and public services.',
  },
  {
    key: 'community',
    label: 'Community',
    description: 'Local participation and how connected residents feel.',
  },
];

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
