import {
  DEFAULT_LANGUAGE,
  LANGUAGE_MANUAL_KEY,
  LANGUAGE_STORAGE_KEY,
  isAppLanguage,
  type AppLanguage,
} from './types';

const ARABIC_COUNTRY_CODES = new Set([
  'SA',
  'AE',
  'EG',
  'QA',
  'KW',
  'BH',
  'OM',
  'JO',
  'LB',
  'IQ',
  'MA',
  'DZ',
  'TN',
  'SY',
  'YE',
  'PS',
  'SD',
  'LY',
  'MR',
  'SO',
  'DJ',
  'KM',
]);

const GERMAN_COUNTRY_CODES = new Set(['DE', 'AT', 'CH', 'LI']);

const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  'Asia/Jakarta': 'ID',
  'Asia/Pontianak': 'ID',
  'Asia/Makassar': 'ID',
  'Asia/Ujung_Pandang': 'ID',
  'Asia/Jayapura': 'ID',
  'Europe/Berlin': 'DE',
  'Europe/Busingen': 'DE',
  'Europe/Vienna': 'AT',
  'Europe/Zurich': 'CH',
  'Europe/Vaduz': 'LI',
  'Asia/Ho_Chi_Minh': 'VN',
  'Asia/Saigon': 'VN',
  'Asia/Manila': 'PH',
  'Asia/Seoul': 'KR',
  'Asia/Tokyo': 'JP',
  'Asia/Riyadh': 'SA',
  'Asia/Dubai': 'AE',
  'Africa/Cairo': 'EG',
  'Asia/Qatar': 'QA',
  'Asia/Kuwait': 'KW',
  'Asia/Bahrain': 'BH',
  'Asia/Muscat': 'OM',
  'Asia/Amman': 'JO',
  'Asia/Beirut': 'LB',
  'Asia/Baghdad': 'IQ',
  'Africa/Casablanca': 'MA',
  'Africa/El_Aaiun': 'MA',
  'Africa/Algiers': 'DZ',
  'Africa/Tunis': 'TN',
  'Asia/Damascus': 'SY',
  'Asia/Aden': 'YE',
  'Asia/Gaza': 'PS',
  'Asia/Hebron': 'PS',
  'Africa/Khartoum': 'SD',
  'Africa/Tripoli': 'LY',
  'Africa/Nouakchott': 'MR',
  'Africa/Mogadishu': 'SO',
  'Africa/Djibouti': 'DJ',
  'Indian/Comoro': 'KM',
};

export function countryCodeToLanguage(countryCode: string | null | undefined): AppLanguage {
  const cc = String(countryCode || '')
    .trim()
    .toUpperCase();
  if (!cc || cc === 'ZZ' || cc === 'XX' || cc === 'T1') {
    return DEFAULT_LANGUAGE;
  }
  if (cc === 'ID') return 'id';
  if (GERMAN_COUNTRY_CODES.has(cc)) return 'de';
  if (cc === 'VN') return 'vi';
  if (cc === 'PH') return 'tl';
  if (cc === 'KR') return 'ko';
  if (cc === 'JP') return 'ja';
  if (ARABIC_COUNTRY_CODES.has(cc)) return 'ar';
  return 'en';
}

function mapExplicitLocaleToLanguage(tag: string): AppLanguage | null {
  const clean = tag.trim().toLowerCase().replace(/_/g, '-');
  if (!clean) return null;

  const parts = clean.split('-');
  const primary = parts[0] || '';
  const region = parts.find((p) => p.length === 2 && /^[a-z]{2}$/.test(p) && p !== primary);

  if (region) {
    const upper = region.toUpperCase();
    if (upper === 'ID') return 'id';
    if (GERMAN_COUNTRY_CODES.has(upper)) return 'de';
    if (upper === 'VN') return 'vi';
    if (upper === 'PH') return 'tl';
    if (upper === 'KR') return 'ko';
    if (upper === 'JP') return 'ja';
    if (ARABIC_COUNTRY_CODES.has(upper)) return 'ar';
  }

  if (primary === 'id' || primary === 'in') return 'id';
  if (primary === 'de') return 'de';
  if (primary === 'vi') return 'vi';
  if (primary === 'tl' || primary === 'fil') return 'tl';
  if (primary === 'ko') return 'ko';
  if (primary === 'ja') return 'ja';
  if (primary === 'ar') return 'ar';
  if (primary === 'en') return 'en';
  return null;
}

export function hasManualLanguageSelection(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (!isAppLanguage(saved)) return false;
    const manualFlag = window.localStorage.getItem(LANGUAGE_MANUAL_KEY);
    return manualFlag !== '0';
  } catch {
    return false;
  }
}

export function getSavedManualLanguage(): AppLanguage | null {
  try {
    if (typeof window === 'undefined') return null;
    if (!hasManualLanguageSelection()) return null;
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isAppLanguage(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function detectAutoLanguageFromBrowser(): AppLanguage {
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      const tzCountry = TIMEZONE_TO_COUNTRY[tz];
      if (tzCountry) {
        return countryCodeToLanguage(tzCountry);
      }
    }
  } catch {
    // Ignore Intl errors
  }

  try {
    if (typeof navigator !== 'undefined') {
      const langs =
        Array.isArray(navigator.languages) && navigator.languages.length > 0
          ? navigator.languages
          : navigator.language
            ? [navigator.language]
            : [];
      for (const item of langs) {
        const mapped = mapExplicitLocaleToLanguage(item);
        if (mapped) return mapped;
      }
    }
  } catch {
    // Ignore navigator errors
  }

  return 'en';
}

export function resolveInitialLanguage(): AppLanguage {
  const manual = getSavedManualLanguage();
  if (manual) return manual;
  return detectAutoLanguageFromBrowser();
}

export async function fetchDetectedCountryFromServer(): Promise<AppLanguage | null> {
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), 3500) : null;
    try {
      const res = await fetch('/api/locale/detect', {
        cache: 'no-store',
        signal: controller?.signal,
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { countryCode?: string | null };
      const cc = String(data?.countryCode || '')
        .trim()
        .toUpperCase();
      if (!cc || cc.length !== 2 || cc === 'ZZ' || cc === 'XX' || cc === 'T1') {
        return null;
      }
      return countryCodeToLanguage(cc);
    } finally {
      if (timer !== null) window.clearTimeout(timer);
    }
  } catch {
    return null;
  }
}
