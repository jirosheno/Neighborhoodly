import { createNotificationsButton } from './notifications-panel.js';

// Resolved from this file's location so links work from any page.
const pageUrl = (page) => new URL(`../../pages/${page}`, import.meta.url).href;

const NAV_LINKS = [
  { label: 'Home', href: pageUrl('home.html') },
  { label: 'Ratings', href: pageUrl('neighborhood.html') },
  { label: 'Complaints', href: pageUrl('complaints.html') },
  { label: 'Insights', href: pageUrl('insights.html') },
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
    link.classList.add('is-active');
    link.setAttribute('aria-current', 'page');
  }

  item.append(link);
  return item;
}

export function renderTopbar(target) {
  const header = document.createElement('header');
  header.className = 'topbar';
  header.innerHTML = `
    <div class="container topbar__inner">
      <a class="topbar__brand" href="${pageUrl('home.html')}">
        Neighborhoodly<span class="topbar__dot" aria-hidden="true">.</span>
      </a>
      <nav aria-label="Main navigation">
        <ul id="topbar-nav" class="topbar__nav"></ul>
      </nav>
      <div class="topbar__tools">
        <button class="icon-button topbar__menu" type="button" aria-label="Menu" aria-controls="topbar-nav" aria-expanded="false">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16"/>
          </svg>
        </button>
      </div>
    </div>
  `;

  const nav = header.querySelector('.topbar__nav');
  const menuButton = header.querySelector('.topbar__menu');
  nav.append(...NAV_LINKS.map(createNavItem));
  menuButton.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('is-open');
    menuButton.setAttribute('aria-expanded', String(isOpen));
  });
  header.querySelector('.topbar__tools').prepend(createNotificationsButton());
  target.replaceWith(header);
}
