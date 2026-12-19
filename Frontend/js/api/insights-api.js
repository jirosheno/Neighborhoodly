import { apiClient } from './api-client.js';

// Returns the SVG markup drawn by the backend. The demo file is the backend's own
// chart for the demo neighborhoods.
export function getQualityChart() {
  return apiClient.get('/insights/quality.svg?theme=dark', {
    mock: async () => {
      const response = await fetch(new URL('./mock-quality-chart.svg', import.meta.url));
      return response.text();
    },
  });
}
