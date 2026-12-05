'use client';

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import en from './locales/en.json';
import si from './locales/si.json';
import es from './locales/es.json';
import de from './locales/de.json';

const resources = {
  US: { translation: en },
  GB: { translation: en },
  LK: { translation: si },
  ES: { translation: es },
  DE: { translation: de },
};

if (!i18n.isInitialized) {
  if (typeof window !== 'undefined') {
    i18n.use(LanguageDetector);
  }
  i18n.use(initReactI18next).init({
    resources,
    fallbackLng: 'US',
    interpolation: {
      escapeValue: false,
    },
  });
}

export default i18n;
