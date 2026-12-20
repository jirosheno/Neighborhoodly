import { createAmbientLight } from './components/ambient.js';
import { createAssistant } from './components/assistant.js';
import { renderFooter } from './components/footer.js';
import { renderTopbar } from './components/topbar.js';
import { startLocalizing } from './utils/localize.js';

const topbarTarget = document.querySelector('[data-topbar]');
if (topbarTarget) {
  renderTopbar(topbarTarget);
}

const footerTarget = document.querySelector('[data-footer]');
if (footerTarget) {
  renderFooter(footerTarget);
}

createAmbientLight();
createAssistant();
startLocalizing();
delete document.documentElement.dataset.translating;
