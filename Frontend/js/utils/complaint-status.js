// The backend counts both Submitted and Under Review as pending, so both are shown as New.
// Rejected keeps its own label because the problem was not resolved.
const STATUSES = {
  Submitted: { key: 'new', label: 'New' },
  'Under Review': { key: 'new', label: 'New' },
  'In Progress': { key: 'in-progress', label: 'In Progress' },
  Resolved: { key: 'resolved', label: 'Resolved' },
  Rejected: { key: 'rejected', label: 'Rejected' },
};

export const STATUS_LABELS = [...new Set(Object.values(STATUSES).map(({ label }) => label))];

export function getComplaintStatus(value) {
  return STATUSES[value] ?? { key: 'update', label: value };
}
