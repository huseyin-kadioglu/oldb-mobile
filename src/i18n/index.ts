import * as Localization from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { loadStoredLanguage, saveStoredLanguage } from '@/src/i18n/languageStorage';
import en from '@/src/i18n/locales/en.json';
import tr from '@/src/i18n/locales/tr.json';

const deviceLang = Localization.getLocales()[0]?.languageCode ?? 'tr';

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources: {
      tr: { translation: tr },
      en: { translation: en },
    },
    lng: deviceLang === 'en' ? 'en' : 'tr',
    fallbackLng: 'tr',
    interpolation: { escapeValue: false },
  });
}

export async function hydrateLanguage(): Promise<void> {
  const stored = await loadStoredLanguage();
  if (stored && stored !== i18n.language) {
    await i18n.changeLanguage(stored);
  }
}

export async function setAppLanguage(language: 'tr' | 'en'): Promise<void> {
  await i18n.changeLanguage(language);
  await saveStoredLanguage(language);
}

export default i18n;
