const SPRITE_URL = new URL('../../assets/icons.svg', import.meta.url).href;

export function iconMarkup(name) {
  return `<svg class="icon" aria-hidden="true"><use href="${SPRITE_URL}#${name}"></use></svg>`;
}
