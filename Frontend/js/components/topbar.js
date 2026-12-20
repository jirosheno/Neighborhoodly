import { iconMarkup } from '../utils/icons.js';
import { createNotificationsButton } from './notifications-panel.js';
import { createThemeButton } from './theme-switcher.js';

// Resolved from this file's location so links work from any page.
const pageUrl = (page) => new URL(`../../pages/${page}`, import.meta.url).href;

const NAV_LINKS = [
  { label: 'Explore', href: pageUrl('explore.html') },
  { label: 'Ratings', href: pageUrl('neighborhood.html') },
  { label: 'Facilities', href: pageUrl('facilities.html') },
  { label: 'Complaints', href: pageUrl('complaints.html') },
  { label: 'Insights', href: pageUrl('insights.html') },
  { label: 'About', href: pageUrl('about.html') },
  { label: 'Dashboard', href: pageUrl('municipality-dashboard.html') },
];

function isCurrentPage(href) {
  return new URL(href).pathname === window.location.pathname;
}

function createNavItem({ label, href }) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.className = 'topbar__link';
  link.href = href;
  link.textContent = label;

  if (isCurrentPage(href)) {
    link.setAttribute('aria-current', 'page');
  }

  item.append(link);
  return item;
}

export function renderTopbar(target) {
  const header = document.createElement('header');
  header.className = 'topbar';
  header.innerHTML = `
    <a class="brand" href="${pageUrl('home.html')}" aria-label="Neighborhoodly home">
      Neighborhoodly<span class="brand__dot">.</span>
    </a>
    <nav aria-label="Main navigation">
      <ul id="topbar-nav" class="topbar__nav"></ul>
    </nav>
    <div class="topbar__tools">
      <button class="icon-button topbar__menu" type="button" aria-label="Menu" aria-controls="topbar-nav" aria-expanded="false">
        ${iconMarkup('menu')}
      </button>
    </div>
  `;

  const nav = header.querySelector('.topbar__nav');
  const menuButton = header.querySelector('.topbar__menu');
  nav.append(...NAV_LINKS.map(createNavItem));
  menuButton.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('is-open');
    menuButton.setAttribute('aria-expanded', String(isOpen));
  });
  header.querySelector('.topbar__tools').prepend(createThemeButton(), createNotificationsButton());
  target.replaceWith(header);
}
