import { getLanguage, setLanguage } from '../utils/language.js';

// Switches between English and Turkish. The button shows the current language.
export function createLanguageButton() {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'icon-button language-button';
  button.title = 'Change language';

  function render() {
    button.textContent = getLanguage().toUpperCase();
  }

  button.addEventListener('click', () => {
    setLanguage(getLanguage() === 'en' ? 'tr' : 'en');
    render();
  });
  render();
  return button;
}
