import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './en';
import { pl } from './pl';

export type Language = 'pl' | 'en';
const KEY = 'ev-planner.language';

function startLanguage(): Language {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'pl' || saved === 'en') return saved;
  } catch {
    // Falls back to the browser's language.
  }
  return navigator.language.toLowerCase().startsWith('pl') ? 'pl' : 'en';
}

export function setLanguage(language: Language): void {
  void i18n.changeLanguage(language);
  document.documentElement.lang = language;
  try {
    localStorage.setItem(KEY, language);
  } catch {
    // Without storage the choice lasts until the tab is closed.
  }
}

export function initI18n(language: Language = startLanguage()) {
  document.documentElement.lang = language;
  return i18n.use(initReactI18next).init({
    resources: { pl: { translation: pl }, en: { translation: en } },
    lng: language,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
  });
}

export { i18n };
