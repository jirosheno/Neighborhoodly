import { iconMarkup } from '../utils/icons.js';

export function getTheme() {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function toggleTheme() {
  const theme = getTheme() === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem('theme', theme);
  } catch (error) {
    console.error(error);
  }
  document.dispatchEvent(new CustomEvent('themechange'));
}

export function createThemeButton() {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'icon-button';
  button.title = 'Toggle theme';
  button.innerHTML = iconMarkup('sun-moon');
  button.addEventListener('click', toggleTheme);
  return button;
}
