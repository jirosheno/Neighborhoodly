// Resolved from this file's location so links work from any page.
const pageUrl = (page) => new URL(`../../pages/${page}`, import.meta.url).href;

const NAV_LINKS = [
  { label: 'Home', href: pageUrl('home.html') },
  { label: 'Ratings', href: pageUrl('neighborhood.html') },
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
        <span class="topbar__logo" aria-hidden="true">N</span>
        Neighborhoodly
      </a>
      <nav aria-label="Main navigation">
        <ul class="topbar__nav"></ul>
      </nav>
    </div>
  `;

  header.querySelector('.topbar__nav').append(...NAV_LINKS.map(createNavItem));
  target.replaceWith(header);
}
