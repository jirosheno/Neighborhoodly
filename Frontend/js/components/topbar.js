import { iconMarkup } from '../utils/icons.js';
import { getSessionUser, isStaff } from '../utils/session.js';
import { pageUrl } from '../utils/urls.js';
import { createAccountButton } from './account.js';
import { createLanguageButton } from './language-switcher.js';
import { createNotificationsButton } from './notifications-panel.js';
import { createThemeButton } from './theme-switcher.js';

const NAV_LINKS = [
  { label: 'Explore', href: pageUrl('explore.html') },
  { label: 'Ratings', href: pageUrl('neighborhood.html') },
  { label: 'Facilities', href: pageUrl('facilities.html') },
  { label: 'Community', href: pageUrl('community.html'), detailHref: pageUrl('post.html') },
  { label: 'Complaints', href: pageUrl('complaints.html') },
  { label: 'Insights', href: pageUrl('insights.html') },
  { label: 'About', href: pageUrl('about.html') },
];
const PROFILE_LINK = { label: 'Profile', href: pageUrl('profile.html') };
const DASHBOARD_LINK = { label: 'Dashboard', href: pageUrl('municipality-dashboard.html') };

function isCurrentPage(href) {
  return new URL(href).pathname === window.location.pathname;
}

// detailHref is a page that opens from this one and belongs to the same menu item.
function createNavItem({ label, href, detailHref }) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.className = 'topbar__link';
  link.href = href;
  link.textContent = label;

  if (isCurrentPage(href) || (detailHref && isCurrentPage(detailHref))) {
    link.setAttribute('aria-current', 'page');
  }

  item.append(link);
  return item;
}

// A menu item that only some users see. isAllowed gets the signed-in user, or null.
function createAccountNavItem(link, isAllowed) {
  const item = createNavItem(link);
  item.hidden = true;

  async function update() {
    try {
      item.hidden = !isAllowed(await getSessionUser());
    } catch (error) {
      console.error(error);
      item.hidden = true;
    }
  }

  document.addEventListener('sessionchange', update);
  update();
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
  nav.append(
    ...NAV_LINKS.map(createNavItem),
    createAccountNavItem(PROFILE_LINK, Boolean),
    createAccountNavItem(DASHBOARD_LINK, isStaff),
  );
  menuButton.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('is-open');
    menuButton.setAttribute('aria-expanded', String(isOpen));
  });
  header.querySelector('.topbar__tools').prepend(
    createThemeButton(),
    createLanguageButton(),
    createNotificationsButton(),
    createAccountButton(),
  );
  target.replaceWith(header);
}
