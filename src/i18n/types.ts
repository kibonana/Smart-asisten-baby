export type AppLanguage = 'id' | 'zh' | 'en' | 'pt' | 'ms';

export const DEFAULT_LANGUAGE: AppLanguage = 'id';
export const LANGUAGE_STORAGE_KEY = 'smart_baby_assistant_lang';

export interface LanguageOption {
  code: AppLanguage;
  label: string;
  shortCode: string;
  nativeName: string;
  locale: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    code: 'id',
    label: 'Indonesia / ID',
    shortCode: 'ID',
    nativeName: 'Indonesia',
    locale: 'id-ID',
  },
  {
    code: 'zh',
    label: '中文 (China) / ZH',
    shortCode: 'ZH',
    nativeName: '中文 (China)',
    locale: 'zh-CN',
  },
  {
    code: 'en',
    label: 'English / EN',
    shortCode: 'EN',
    nativeName: 'English',
    locale: 'en-US',
  },
  {
    code: 'pt',
    label: 'Português / PT',
    shortCode: 'PT',
    nativeName: 'Português',
    locale: 'pt-PT',
  },
  {
    code: 'ms',
    label: 'Bahasa Melayu / MS',
    shortCode: 'MS',
    nativeName: 'Bahasa Melayu',
    locale: 'ms-MY',
  },
];

export const LOCALE_BY_LANGUAGE: Record<AppLanguage, string> = {
  id: 'id-ID',
  zh: 'zh-CN',
  en: 'en-US',
  pt: 'pt-PT',
  ms: 'ms-MY',
};

export function isAppLanguage(value: unknown): value is AppLanguage {
  return value === 'id' || value === 'zh' || value === 'en' || value === 'pt' || value === 'ms';
}

export function getStoredLanguage(): AppLanguage {
  try {
    if (typeof window === 'undefined') return DEFAULT_LANGUAGE;
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isAppLanguage(saved) ? saved : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

export type TranslationRecord = Record<AppLanguage, string>;
