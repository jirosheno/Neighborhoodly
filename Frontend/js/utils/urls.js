// Resolved from this file's location, so links work from any page.
export function pageUrl(page) {
  return new URL(`../../pages/${page}`, import.meta.url).href;
}

export const RULES_URL = new URL('../../assets/community-rules.pdf', import.meta.url).href;
