const env: Record<string, unknown> =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env as Record<string, unknown>)
    : {};

export const DEFAULT_PRODUCTION_WEB_URL = 'https://smart-asisten-baby-cwuy.netlify.app';
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.duluin.app';

function normalizeOriginUrl(rawValue: unknown): string {
  const raw = typeof rawValue === 'string' ? rawValue.trim() : '';
  if (!raw) return DEFAULT_PRODUCTION_WEB_URL;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    // Fallback to production web URL below
  }
  return DEFAULT_PRODUCTION_WEB_URL;
}

export const PRODUCTION_WEB_URL = normalizeOriginUrl(env.VITE_PUBLIC_WEB_URL);

export function buildStoreQrUrl(storeId?: number | null): string {
  const url = new URL(PRODUCTION_WEB_URL);
  if (typeof storeId === 'number' && Number.isInteger(storeId) && storeId > 0) {
    url.searchParams.set('b', String(storeId));
  }
  return url.toString();
}
