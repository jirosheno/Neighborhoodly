import { renderTopbar } from './components/topbar.js';

const topbarTarget = document.querySelector('[data-topbar]');
if (topbarTarget) {
  renderTopbar(topbarTarget);
}
