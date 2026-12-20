import { apiClient } from './api-client.js';
import { getMockAccounts } from './auth-api.js';
import { getMockComplaints, getPublicReports } from './complaint-api.js';
import { MOCK_NEIGHBORHOODS } from './mock-neighborhoods.js';
import { getNeighborhoodById, getNeighborhoods } from './neighborhood-api.js';

// The colors the backend uses for its dark and light charts.
const LIGHT_CHART_COLORS = { '#181b20': '#ffffff', '#d8dde5': '#303640', '#444b56': '#d9dde3' };

function createMockStats() {
  const complaints = getMockComplaints();
  const scores = MOCK_NEIGHBORHOODS.map(({ overall }) => overall);
  return {
    neighborhoods: MOCK_NEIGHBORHOODS.length,
    residents: getMockAccounts().filter(({ role, active }) => role === 'resident' && active).length,
    complaints: complaints.length,
    resolved: complaints.filter(({ status }) => status === 'Resolved').length,
    average_score: Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10,
  };
}

export function getStats() {
  return apiClient.get('/stats', { mock: createMockStats });
}

// Returns the SVG markup drawn by the backend. The demo file is the backend's own
// chart for the demo neighborhoods.
export function getQualityChart(theme) {
  return apiClient.get(`/insights/quality.svg?theme=${theme}`, {
    mock: async () => {
      const response = await fetch(new URL('./mock-quality-chart.svg', import.meta.url));
      const svg = await response.text();
      return theme === 'light' ? svg.replace(/#181b20|#d8dde5|#444b56/gi, (color) => LIGHT_CHART_COLORS[color.toLowerCase()]) : svg;
    },
  });
}

// Public reports with their dates. The backend does not send dates with the public report
// list yet; until then the latest public reports of each neighborhood are used (five at most).
export async function getReportHistory() {
  const reports = await getPublicReports();
  if (reports.every((report) => report.created_at)) {
    return { reports, isComplete: true };
  }

  const neighborhoods = await getNeighborhoods();
  const details = await Promise.all(neighborhoods.map(({ id }) => getNeighborhoodById(id)));
  return {
    reports: details.flatMap(({ name, recent_reports: recentReports = [] }) =>
      recentReports.map((report) => ({ ...report, neighborhood: name })),
    ),
    isComplete: false,
  };
}
