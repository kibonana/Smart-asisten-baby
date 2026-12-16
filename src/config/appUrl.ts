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

/**
 * Turns a store name into a clean, readable URL/filename slug
 * (e.g. "Baby Fam Store" -> "baby-fam-store").
 */
export function slugifyStoreName(name?: string | null): string {
  const cleaned = String(name || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'toko-duluin';
}

/**
 * Resolves the best scannable HTTPS base origin for store QR/barcodes:
 * - Uses VITE_PUBLIC_WEB_URL when explicitly configured.
 * - Uses current browser origin when hosted on a public web domain (non-localhost, non-capacitor).
 * - Falls back safely to PRODUCTION_WEB_URL inside Capacitor/localhost WebViews.
 */
export function resolveStorePublicOrigin(): string {
  const explicit = typeof env.VITE_PUBLIC_WEB_URL === 'string' ? env.VITE_PUBLIC_WEB_URL.trim() : '';
  if (explicit) {
    return normalizeOriginUrl(explicit);
  }
  if (typeof window !== 'undefined' && window.location) {
    try {
      const current = new URL(window.location.href);
      const host = current.hostname.toLowerCase();
      const isLocalOrNative =
        !host ||
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '0.0.0.0' ||
        host.endsWith('.local') ||
        (current.protocol !== 'https:' && current.protocol !== 'http:');
      if (!isLocalOrNative) {
        return current.origin;
      }
    } catch {
      // Ignore and use fallback
    }
  }
  return PRODUCTION_WEB_URL;
}

/**
 * Builds the unique catalog URL encoded inside a store's QR/barcode.
 * Scanning opens directly into that specific store's catalog menu inside the
 * Duluin app WebView (via App Links / deep link) or any standard mobile browser.
 */
export function buildStoreCatalogQrUrl(
  store?: { id?: number | null; name?: string | null; slug?: string | null } | null
): string {
  const url = new URL(resolveStorePublicOrigin());
  const storeId = Number(store?.id);
  if (Number.isInteger(storeId) && storeId > 0) {
    url.searchParams.set('b', String(storeId));
    const slug = slugifyStoreName(store?.slug || store?.name);
    if (slug && slug !== 'toko-duluin') {
      url.searchParams.set('toko', slug);
    }
    url.searchParams.set('view', 'catalog');
  }
  return url.toString();
}

export function buildStoreQrUrl(storeId?: number | null, storeName?: string | null): string {
  return buildStoreCatalogQrUrl({ id: storeId, name: storeName });
}

export interface StoreBarcodeRoute {
  storeId: number | null;
  storeSlug: string | null;
  directCatalog: boolean;
}

/**
 * Parses store catalog deep-link routes from browser URLs or native WebView App Links:
 * Supports:
 * - /?b=101&toko=baby-fam&view=catalog
 * - /?b=101
 * - /?toko=101
 * - /toko/101
 * - /toko/101/baby-fam
 * - /toko/101/katalog
 * - duluin://toko/101?view=catalog
 */
export function parseStoreBarcodeRoute(input?: string | Location | null): StoreBarcodeRoute {
  if (!input) {
    return { storeId: null, storeSlug: null, directCatalog: false };
  }
  try {
    const rawHref = typeof input === 'string' ? input.trim() : input.href;
    if (!rawHref) {
      return { storeId: null, storeSlug: null, directCatalog: false };
    }
    const parsedUrl = new URL(rawHref, 'https://duluin.local');
    const params = parsedUrl.searchParams;
    const rawView = (params.get('view') || params.get('tab') || '').trim().toLowerCase();
    const wantsCatalogParam =
      rawView === 'catalog' || rawView === 'katalog' || rawView === 'menu' || params.get('direct') === '1';

    let storeId: number | null = null;
    let storeSlug: string | null = null;

    const rawB = params.get('b') || params.get('storeId') || params.get('store_id');
    if (rawB) {
      const n = Number(rawB);
      if (Number.isInteger(n) && n > 0) storeId = n;
    }

    const rawToko = (params.get('toko') || '').trim();
    if (rawToko) {
      if (/^\d+$/.test(rawToko)) {
        const n = Number(rawToko);
        if (!storeId && Number.isInteger(n) && n > 0) storeId = n;
      } else {
        storeSlug = rawToko;
      }
    }

    // Also support custom scheme duluin://toko/101 or path /toko/101(/slug|/katalog)
    const combinedPath =
      parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:' && parsedUrl.host
        ? `/${parsedUrl.host}${parsedUrl.pathname}`
        : parsedUrl.pathname;

    const pathMatch = combinedPath.match(/^\/(?:toko|store)\/(\d+)(?:\/([^/]+))?\/?$/i);
    let pathWantsCatalog = false;
    if (pathMatch) {
      const parsedPathId = Number(pathMatch[1]);
      if (!storeId && Number.isInteger(parsedPathId) && parsedPathId > 0) {
        storeId = parsedPathId;
      }
      const secondSeg = (pathMatch[2] || '').trim().toLowerCase();
      if (secondSeg === 'katalog' || secondSeg === 'catalog' || secondSeg === 'menu') {
        pathWantsCatalog = true;
      } else if (secondSeg && !storeSlug) {
        storeSlug = secondSeg;
      }
    }

    return {
      storeId,
      storeSlug,
      directCatalog: Boolean(storeId && (wantsCatalogParam || pathWantsCatalog)),
    };
  } catch {
    return { storeId: null, storeSlug: null, directCatalog: false };
  }
}
