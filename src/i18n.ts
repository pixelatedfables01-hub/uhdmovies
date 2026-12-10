'use client';

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';
import si from './locales/si.json';
import es from './locales/es.json';
import de from './locales/de.json';
import fr from './locales/fr.json';
import it from './locales/it.json';
import pt from './locales/pt.json';
import nl from './locales/nl.json';
import sv from './locales/sv.json';

export type SupportedCountryCode =
  | 'IN'
  | 'US'
  | 'GB'
  | 'DE'
  | 'FR'
  | 'ES'
  | 'IT'
  | 'PT'
  | 'NL'
  | 'SE'
  | 'LK';

export interface LanguageOption {
  code: SupportedCountryCode;
  bcp47: string;
  name: string;
  shortLabel: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'IN', bcp47: 'en-IN', name: 'English (India)', shortLabel: 'EN' },
  { code: 'US', bcp47: 'en-US', name: 'English (US)', shortLabel: 'EN' },
  { code: 'GB', bcp47: 'en-GB', name: 'English (UK)', shortLabel: 'EN' },
  { code: 'DE', bcp47: 'de-DE', name: 'Deutsch', shortLabel: 'DE' },
  { code: 'FR', bcp47: 'fr-FR', name: 'Français', shortLabel: 'FR' },
  { code: 'ES', bcp47: 'es-ES', name: 'Español', shortLabel: 'ES' },
  { code: 'IT', bcp47: 'it-IT', name: 'Italiano', shortLabel: 'IT' },
  { code: 'PT', bcp47: 'pt-PT', name: 'Português', shortLabel: 'PT' },
  { code: 'NL', bcp47: 'nl-NL', name: 'Nederlands', shortLabel: 'NL' },
  { code: 'SE', bcp47: 'sv-SE', name: 'Svenska', shortLabel: 'SV' },
  { code: 'LK', bcp47: 'si-LK', name: 'සිංහල', shortLabel: 'SI' },
];

export const LANGUAGE_STORAGE_KEY = 'i18nextLng';

const resources = {
  IN: { translation: en },
  US: { translation: en },
  GB: { translation: en },
  DE: { translation: de },
  FR: { translation: fr },
  ES: { translation: es },
  IT: { translation: it },
  PT: { translation: pt },
  NL: { translation: nl },
  SE: { translation: sv },
  LK: { translation: si },
};

const VALID_CODES = new Set<string>(SUPPORTED_LANGUAGES.map((l) => l.code));

export function normalizeLanguageCode(lang?: string | null): SupportedCountryCode {
  if (!lang || typeof lang !== 'string') return 'IN';
  const trimmed = lang.trim();
  if (!trimmed) return 'IN';

  const upper = trimmed.toUpperCase();
  if (VALID_CODES.has(upper)) {
    return upper as SupportedCountryCode;
  }

  const parts = trimmed.split(/[-_]/);
  const primary = (parts[0] || '').toLowerCase();
  const region = (parts[1] || '').toUpperCase();

  if (region && VALID_CODES.has(region)) {
    return region as SupportedCountryCode;
  }

  switch (primary) {
    case 'en':
      if (region === 'GB') return 'GB';
      if (region === 'US') return 'US';
      return 'IN';
    case 'de':
      return 'DE';
    case 'fr':
      return 'FR';
    case 'es':
      return 'ES';
    case 'it':
      return 'IT';
    case 'pt':
      return 'PT';
    case 'nl':
      return 'NL';
    case 'sv':
    case 'se':
      return 'SE';
    case 'si':
    case 'lk':
      return 'LK';
    default:
      return 'IN';
  }
}

export function getBcp47Locale(lang?: string | null): string {
  const code = normalizeLanguageCode(lang);
  return SUPPORTED_LANGUAGES.find((l) => l.code === code)?.bcp47 || 'en-IN';
}

export function getTrendingRegionLabel(lang?: string | null): string {
  const code = normalizeLanguageCode(lang);
  switch (code) {
    case 'IN':
      return 'India';
    case 'US':
      return 'US';
    case 'LK':
      return 'Sri Lanka';
    case 'GB':
      return 'UK';
    case 'DE':
      return 'Deutschland';
    case 'FR':
      return 'France';
    case 'ES':
      return 'España';
    case 'IT':
      return 'Italia';
    case 'PT':
      return 'Portugal';
    case 'NL':
      return 'Nederland';
    case 'SE':
      return 'Sverige';
    default:
      return 'India';
  }
}

export async function changeAppLanguage(lang?: string | null): Promise<SupportedCountryCode> {
  const code = normalizeLanguageCode(lang);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
    } catch {
      // ignore storage errors
    }
    try {
      document.documentElement.lang = getBcp47Locale(code);
    } catch {
      // ignore DOM errors
    }
  }
  if (i18n.language !== code) {
    await i18n.changeLanguage(code);
  }
  return code;
}

export function syncInitialLanguage(): void {
  if (typeof window === 'undefined') return;
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored) {
      const normalized = normalizeLanguageCode(stored);
      if (i18n.language !== normalized) {
        void i18n.changeLanguage(normalized);
      }
      document.documentElement.lang = getBcp47Locale(normalized);
      return;
    }
    const browserLang = navigator.language || (navigator.languages && navigator.languages[0]);
    const primary = (browserLang || '').split(/[-_]/)[0]?.toLowerCase();
    if (browserLang && primary && primary !== 'en') {
      const normalized = normalizeLanguageCode(browserLang);
      if (i18n.language !== normalized) {
        void i18n.changeLanguage(normalized);
      }
      document.documentElement.lang = getBcp47Locale(normalized);
      return;
    }
    document.documentElement.lang = getBcp47Locale('IN');
  } catch {
    // ignore storage/navigator errors
  }
}

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources,
    lng: 'IN',
    fallbackLng: 'IN',
    supportedLngs: SUPPORTED_LANGUAGES.map((l) => l.code),
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  });
}

export default i18n;
