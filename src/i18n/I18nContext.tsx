import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_OPTIONS,
  LANGUAGE_STORAGE_KEY,
  LOCALE_BY_LANGUAGE,
  getStoredLanguage,
  isAppLanguage,
  type AppLanguage,
  type LanguageOption,
} from './types';
import {
  CATEGORY_TRANSLATIONS,
  COMMON_DICT,
  PLAN_LABEL_TRANSLATIONS,
  PRIORITY_TRANSLATIONS,
  TIER_TRANSLATIONS,
  TRIAL_GUIDE_TRANSLATIONS,
  type TrialGuideTranslation,
} from './dictionaries/common';
import { CONSUMER_DICT } from './dictionaries/consumer';
import { PORTALS_DICT } from './dictionaries/portals';
import { translateDynamicMessage } from './dictionaries/dynamicMessages';

const ALL_DICTIONARIES: Record<string, Record<AppLanguage, string>> = {
  ...COMMON_DICT,
  ...CONSUMER_DICT,
  ...PORTALS_DICT,
};

export type TranslationVars = Record<string, string | number | undefined | null>;

interface I18nContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  locale: string;
  languageOption: LanguageOption;
  options: LanguageOption[];
  t: (key: string, vars?: TranslationVars) => string;
  tr: (rawText: string) => string;
  getCategoryName: (slug: string, fallback?: string) => string;
  getCategorySubtitle: (slug: string, fallback?: string) => string;
  getPriorityLabel: (id: string, fallback?: string) => string;
  getTierLabel: (tier: 'GOLD' | 'PLATINUM' | 'PREMIUM') => { label: string; tag: string };
  getPlanLabel: (planId: string, fallback?: string) => string;
  getAdDurationLabel: (months: number) => string;
  getTrialGuide: (featureKey: string) => TrialGuideTranslation | null;
  formatDateLocalized: (iso: string | Date | null | undefined) => string;
  formatDateTimeLocalized: (iso: string | Date | null | undefined) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function interpolate(template: string, vars?: TranslationVars): string {
  if (!vars) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    const val = vars[name];
    return val === undefined || val === null ? '' : String(val);
  });
}

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<AppLanguage>(() => getStoredLanguage());

  const setLanguage = useCallback((nextLang: AppLanguage) => {
    if (!isAppLanguage(nextLang)) return;
    setLanguageState(nextLang);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const locale = LOCALE_BY_LANGUAGE[language] || LOCALE_BY_LANGUAGE[DEFAULT_LANGUAGE];
  const languageOption =
    LANGUAGE_OPTIONS.find((opt) => opt.code === language) || LANGUAGE_OPTIONS[0];

  const t = useCallback(
    (key: string, vars?: TranslationVars): string => {
      const entry = ALL_DICTIONARIES[key];
      if (!entry) return key;
      const raw = entry[language] || entry[DEFAULT_LANGUAGE] || key;
      return interpolate(raw, vars);
    },
    [language]
  );

  const tr = useCallback(
    (rawText: string): string => translateDynamicMessage(rawText, language),
    [language]
  );

  const getCategoryName = useCallback(
    (slug: string, fallback = '') => {
      const entry = CATEGORY_TRANSLATIONS[slug];
      if (!entry) return fallback || slug;
      return (entry[language] || entry[DEFAULT_LANGUAGE])?.name || fallback || slug;
    },
    [language]
  );

  const getCategorySubtitle = useCallback(
    (slug: string, fallback = '') => {
      const entry = CATEGORY_TRANSLATIONS[slug];
      if (!entry) return fallback;
      return (entry[language] || entry[DEFAULT_LANGUAGE])?.subtitle || fallback;
    },
    [language]
  );

  const getPriorityLabel = useCallback(
    (id: string, fallback = '') => {
      const entry = PRIORITY_TRANSLATIONS[id];
      if (!entry) return fallback || id;
      return entry[language] || entry[DEFAULT_LANGUAGE] || fallback || id;
    },
    [language]
  );

  const getTierLabel = useCallback(
    (tier: 'GOLD' | 'PLATINUM' | 'PREMIUM') => {
      const entry = TIER_TRANSLATIONS[tier];
      if (!entry) return { label: tier, tag: '' };
      return entry[language] || entry[DEFAULT_LANGUAGE];
    },
    [language]
  );

  const getPlanLabel = useCallback(
    (planId: string, fallback = '') => {
      const entry = PLAN_LABEL_TRANSLATIONS[planId];
      if (!entry) return fallback || planId;
      return entry[language] || entry[DEFAULT_LANGUAGE] || fallback || planId;
    },
    [language]
  );

  const getAdDurationLabel = useCallback(
    (months: number): string => {
      switch (language) {
        case 'zh':
          return `${months} 个月`;
        case 'en':
          return months === 1 ? '1 Month' : `${months} Months`;
        case 'pt':
          return months === 1 ? '1 Mês' : `${months} Meses`;
        case 'ms':
        case 'id':
        default:
          return `${months} Bulan`;
      }
    },
    [language]
  );

  const getTrialGuide = useCallback(
    (featureKey: string): TrialGuideTranslation | null => {
      const entry = TRIAL_GUIDE_TRANSLATIONS[featureKey];
      if (!entry) return null;
      return entry[language] || entry[DEFAULT_LANGUAGE] || null;
    },
    [language]
  );

  const formatDateLocalized = useCallback(
    (iso: string | Date | null | undefined): string => {
      if (!iso) return '-';
      const d = iso instanceof Date ? iso : new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso || '-');
      return new Intl.DateTimeFormat(locale, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(d);
    },
    [locale]
  );

  const formatDateTimeLocalized = useCallback(
    (iso: string | Date | null | undefined): string => {
      if (!iso) return '-';
      const d = iso instanceof Date ? iso : new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso || '-');
      return new Intl.DateTimeFormat(locale, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(d);
    },
    [locale]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      setLanguage,
      locale,
      languageOption,
      options: LANGUAGE_OPTIONS,
      t,
      tr,
      getCategoryName,
      getCategorySubtitle,
      getPriorityLabel,
      getTierLabel,
      getPlanLabel,
      getAdDurationLabel,
      getTrialGuide,
      formatDateLocalized,
      formatDateTimeLocalized,
    }),
    [
      language,
      setLanguage,
      locale,
      languageOption,
      t,
      tr,
      getCategoryName,
      getCategorySubtitle,
      getPriorityLabel,
      getTierLabel,
      getPlanLabel,
      getAdDurationLabel,
      getTrialGuide,
      formatDateLocalized,
      formatDateTimeLocalized,
    ]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside <I18nProvider>');
  }
  return ctx;
}
