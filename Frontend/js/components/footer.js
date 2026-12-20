import { RULES_URL, pageUrl } from '../utils/urls.js';

export function renderFooter(target) {
  const footer = document.createElement('footer');
  footer.className = 'footer';
  footer.innerHTML = `
    <a class="brand" href="${pageUrl('home.html')}">Neighborhoodly<span class="brand__dot">.</span></a>
    <span>Neighborhood information platform · Ankara, Türkiye</span>
    <a class="footer__link" href="${RULES_URL}" target="_blank" rel="noopener">Community Rules PDF</a>
  `;
  target.replaceWith(footer);
}
