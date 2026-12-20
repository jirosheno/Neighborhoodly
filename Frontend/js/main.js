import { createAmbientLight } from './components/ambient.js';
import { renderFooter } from './components/footer.js';
import { renderTopbar } from './components/topbar.js';

const topbarTarget = document.querySelector('[data-topbar]');
if (topbarTarget) {
  renderTopbar(topbarTarget);
}

const footerTarget = document.querySelector('[data-footer]');
if (footerTarget) {
  renderFooter(footerTarget);
}

createAmbientLight();
