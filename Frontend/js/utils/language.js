import { PARTS, SENTENCES, TRANSLATIONS } from './translations.js';

const STORAGE_KEY = 'language';

// theme-init.js reads the saved language before the page is drawn.
export function getLanguage() {
  return document.documentElement.lang === 'tr' ? 'tr' : 'en';
}

// Page sections that depend on the language listen for this event.
export function setLanguage(language) {
  document.documentElement.lang = language;
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch (error) {
    console.error(error);
  }
  document.dispatchEvent(new CustomEvent('languagechange'));
}

function findPattern(patterns, text) {
  for (const [pattern, build] of patterns) {
    const match = text.match(pattern);
    if (match) {
      return build(toTurkish, ...match.slice(1));
    }
  }
  return null;
}

// Texts without a translation, such as names, stay as they are.
export function toTurkish(text) {
  if (Object.hasOwn(TRANSLATIONS, text)) {
    return TRANSLATIONS[text];
  }
  const sentence = findPattern(SENTENCES, text);
  if (sentence !== null) {
    return sentence;
  }
  // Short facts are joined like "Kızılay · Noise · Dec 18, 2026".
  if (text.includes(' · ')) {
    return text.split(' · ').map(toTurkish).join(' · ');
  }
  // A list of names, such as "Noise, Street lighting".
  const names = text.split(', ');
  if (names.length > 1 && names.every((name) => Object.hasOwn(TRANSLATIONS, name))) {
    return names.map(toTurkish).join(', ');
  }
  return findPattern(PARTS, text) ?? text;
}

// The interface is written in English. Spaces around the text are kept.
export function translate(text) {
  if (getLanguage() === 'en') {
    return text;
  }
  const [, before, content, after] = text.match(/^(\s*)(.*?)(\s*)$/s);
  return content ? before + toTurkish(content.replace(/\s+/g, ' ')) + after : text;
}
