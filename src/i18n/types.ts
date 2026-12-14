export type AppLanguage =
  | 'id'
  | 'en'
  | 'de'
  | 'vi'
  | 'tl'
  | 'ko'
  | 'ja'
  | 'ar'
  | 'zh'
  | 'pt'
  | 'ms';

export const DEFAULT_LANGUAGE: AppLanguage = 'en';
export const LANGUAGE_STORAGE_KEY = 'smart_baby_assistant_lang';
export const LANGUAGE_MANUAL_KEY = 'duluin_lang_manual_v1';

export interface LanguageOption {
  code: AppLanguage;
  label: string;
  shortCode: string;
  nativeName: string;
  locale: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    code: 'id',
    label: 'ID - Indonesia',
    shortCode: 'ID',
    nativeName: 'Bahasa Indonesia',
    locale: 'id-ID',
    dir: 'ltr',
  },
  {
    code: 'en',
    label: 'EN - English',
    shortCode: 'EN',
    nativeName: 'English',
    locale: 'en-US',
    dir: 'ltr',
  },
  {
    code: 'de',
    label: 'DE - Deutsch',
    shortCode: 'DE',
    nativeName: 'Deutsch',
    locale: 'de-DE',
    dir: 'ltr',
  },
  {
    code: 'vi',
    label: 'VI - Tiếng Việt',
    shortCode: 'VI',
    nativeName: 'Tiếng Việt',
    locale: 'vi-VN',
    dir: 'ltr',
  },
  {
    code: 'tl',
    label: 'TL/FIL - Filipino',
    shortCode: 'TL/FIL',
    nativeName: 'Filipino',
    locale: 'fil-PH',
    dir: 'ltr',
  },
  {
    code: 'ko',
    label: 'KO - 한국어',
    shortCode: 'KO',
    nativeName: '한국어',
    locale: 'ko-KR',
    dir: 'ltr',
  },
  {
    code: 'ja',
    label: 'JA - 日本語',
    shortCode: 'JA',
    nativeName: '日本語',
    locale: 'ja-JP',
    dir: 'ltr',
  },
  {
    code: 'ar',
    label: 'AR - العربية',
    shortCode: 'AR',
    nativeName: 'العربية',
    locale: 'ar-SA',
    dir: 'rtl',
  },
  {
    code: 'zh',
    label: 'ZH - 中文 (China)',
    shortCode: 'ZH',
    nativeName: '中文 (China)',
    locale: 'zh-CN',
    dir: 'ltr',
  },
  {
    code: 'pt',
    label: 'PT - Português',
    shortCode: 'PT',
    nativeName: 'Português',
    locale: 'pt-PT',
    dir: 'ltr',
  },
  {
    code: 'ms',
    label: 'MS - Bahasa Melayu',
    shortCode: 'MS',
    nativeName: 'Bahasa Melayu',
    locale: 'ms-MY',
    dir: 'ltr',
  },
];

export const LOCALE_BY_LANGUAGE: Record<AppLanguage, string> = {
  id: 'id-ID',
  en: 'en-US',
  de: 'de-DE',
  vi: 'vi-VN',
  tl: 'fil-PH',
  ko: 'ko-KR',
  ja: 'ja-JP',
  ar: 'ar-SA',
  zh: 'zh-CN',
  pt: 'pt-PT',
  ms: 'ms-MY',
};

export function isAppLanguage(value: unknown): value is AppLanguage {
  return (
    value === 'id' ||
    value === 'en' ||
    value === 'de' ||
    value === 'vi' ||
    value === 'tl' ||
    value === 'ko' ||
    value === 'ja' ||
    value === 'ar' ||
    value === 'zh' ||
    value === 'pt' ||
    value === 'ms'
  );
}

export function getDirectionForLanguage(lang: AppLanguage): 'ltr' | 'rtl' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

export type TranslationRecord = Record<AppLanguage, string>;
