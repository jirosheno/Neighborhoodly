const HOME_URL = new URL('../../pages/home.html', import.meta.url).href;
const RULES_URL = new URL('../../assets/community-rules.pdf', import.meta.url).href;

export function renderFooter(target) {
  const footer = document.createElement('footer');
  footer.className = 'footer';
  footer.innerHTML = `
    <a class="brand" href="${HOME_URL}">Neighborhoodly<span class="brand__dot">.</span></a>
    <span>Neighborhood information platform · Ankara, Türkiye</span>
    <a class="footer__link" href="${RULES_URL}" target="_blank" rel="noopener">Community Rules PDF</a>
  `;
  target.replaceWith(footer);
}
