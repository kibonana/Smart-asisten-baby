import type {
  AdBannerRecord,
  AdVideoRecord,
  StorePublicInfo,
} from '../types.ts';
import { normalizeStoreIdentity } from '../constants/categories.ts';

export function normalizeAdBrandKey(
  rawBrandKey?: string | null,
  brandName?: string | null
): string {
  const fromKey = String(rawBrandKey || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 48);
  if (fromKey) return fromKey;

  const fromName = String(brandName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  if (fromName) return fromName;

  return 'default';
}

export function resolveRecordBrandKey(record: {
  brandKey?: string | null;
  brandName?: string | null;
}): string {
  return normalizeAdBrandKey(record.brandKey, record.brandName);
}

export function doesDeveloperAdMatchStore(
  ad: {
    targetCategory?: string;
    targetProvince?: string;
    targetCity?: string;
    targetStoreIds?: number[];
  },
  store: Pick<StorePublicInfo, 'id' | 'businessCategory' | 'province' | 'city'> | null
): boolean {
  const targetCat = normalizeStoreIdentity(ad.targetCategory || '');
  const targetProv = normalizeStoreIdentity(ad.targetProvince || '');
  const targetCity = normalizeStoreIdentity(ad.targetCity || '');
  const targetIds = Array.isArray(ad.targetStoreIds)
    ? ad.targetStoreIds.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0)
    : [];

  if (!store) {
    return !targetCat && !targetProv && !targetCity && targetIds.length === 0;
  }

  if (targetIds.length > 0 && !targetIds.includes(Number(store.id))) {
    return false;
  }
  if (targetCat && normalizeStoreIdentity(store.businessCategory || '') !== targetCat) {
    return false;
  }
  if (targetProv && normalizeStoreIdentity(store.province || '') !== targetProv) {
    return false;
  }
  if (targetCity && normalizeStoreIdentity(store.city || '') !== targetCity) {
    return false;
  }
  return true;
}

export function isSafeAdBannerUrl(rawUrl?: string | null): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2000000) return false;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  if (/^data:image\/(png|jpe?g|webp|gif|avif|svg\+xml);base64,/i.test(trimmed)) {
    return true;
  }
  if (/^blob:/i.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export interface ConsumerAdTargetingContext {
  categoryFilter?: string;
  provinceFilter?: string;
  cityFilter?: string;
  selectedStore?: Pick<StorePublicInfo, 'id' | 'businessCategory' | 'province' | 'city'> | null;
  nearbyStores?: Array<Pick<StorePublicInfo, 'id' | 'businessCategory' | 'province' | 'city'>>;
  activeStores?: Array<Pick<StorePublicInfo, 'id' | 'businessCategory' | 'province' | 'city'>>;
}

/**
 * Evaluates targeted developer ads (category/province/city/store) against the
 * Consumer Home screen context while preserving all targeting rules from
 * Manajemen Iklan Terarah Duluin.
 */
export function doesDeveloperAdMatchConsumerContext(
  ad: {
    targetCategory?: string;
    targetProvince?: string;
    targetCity?: string;
    targetStoreIds?: number[];
  } | null | undefined,
  ctx: ConsumerAdTargetingContext
): boolean {
  if (!ad) return false;
  const targetCat = normalizeStoreIdentity(ad.targetCategory || '');
  const targetProv = normalizeStoreIdentity(ad.targetProvince || '');
  const targetCity = normalizeStoreIdentity(ad.targetCity || '');
  const targetIds = Array.isArray(ad.targetStoreIds)
    ? ad.targetStoreIds.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0)
    : [];

  // Global ad without restrictions matches all consumer home sessions
  if (!targetCat && !targetProv && !targetCity && targetIds.length === 0) {
    return true;
  }

  const filterCat = normalizeStoreIdentity(ctx.categoryFilter || '');
  const filterProv = normalizeStoreIdentity(ctx.provinceFilter || '');
  const filterCity = normalizeStoreIdentity(ctx.cityFilter || '');
  const hasExplicitFilter = Boolean(filterCat || filterProv || filterCity);

  // Respect explicit category/province/city filters selected by the consumer
  if (filterCat && targetCat && targetCat !== filterCat) {
    return false;
  }
  if (filterProv && targetProv && targetProv !== filterProv) {
    return false;
  }
  if (
    filterCity &&
    targetCity &&
    !filterCity.includes(targetCity) &&
    !targetCity.includes(filterCity)
  ) {
    return false;
  }

  // If the consumer actively filtered stores, match against those filtered stores
  const activePool = Array.isArray(ctx.activeStores) ? ctx.activeStores : [];
  const nearbyPool = Array.isArray(ctx.nearbyStores) ? ctx.nearbyStores : [];

  if (hasExplicitFilter) {
    if (activePool.length > 0) {
      return activePool.some((s) => doesDeveloperAdMatchStore(ad, s));
    }
    // If store list hasn't loaded yet, match against explicit filter fields when no store-ID lock exists
    if (targetIds.length > 0) return false;
    if (targetCat && filterCat !== targetCat) return false;
    if (targetProv && filterProv !== targetProv) return false;
    if (targetCity && !filterCity.includes(targetCity) && !targetCity.includes(filterCity)) {
      return false;
    }
    return true;
  }

  // Default Beranda Konsumen (no explicit filter): check selectedStore, nearby GPS stores, then active stores
  if (ctx.selectedStore && doesDeveloperAdMatchStore(ad, ctx.selectedStore)) {
    return true;
  }
  if (nearbyPool.length > 0) {
    return nearbyPool.some((s) => doesDeveloperAdMatchStore(ad, s));
  }
  if (activePool.length > 0) {
    return activePool.some((s) => doesDeveloperAdMatchStore(ad, s));
  }
  return false;
}

const memoryRotationOffsets = new Map<string, number>();

function readBrandRotationOffset(scopeKey: string, advance: boolean): number {
  const storageKey = `duluin_ad_rot_${scopeKey}`;
  let current = memoryRotationOffsets.get(scopeKey) || 0;

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw !== null) {
        const parsed = Number.parseInt(raw, 10);
        if (Number.isFinite(parsed) && parsed >= 0) {
          current = parsed;
        }
      }
      if (advance) {
        window.localStorage.setItem(storageKey, String((current + 1) % 100000));
      }
    } catch {
      // Ignore storage restrictions
    }
  }

  if (advance) {
    memoryRotationOffsets.set(scopeKey, (current + 1) % 100000);
  }
  return current;
}

export function interleaveAdsFairlyByBrand<
  T extends { brandKey?: string | null; brandName?: string | null; slotNumber: number; updatedAt: string },
>(
  items: T[],
  options?: { scopeKey?: string; advanceRotation?: boolean }
): T[] {
  if (items.length <= 1) return items;

  const byBrand = new Map<string, T[]>();
  for (const item of items) {
    const bKey = resolveRecordBrandKey(item);
    const list = byBrand.get(bKey);
    if (list) {
      list.push(item);
    } else {
      byBrand.set(bKey, [item]);
    }
  }

  const brandKeys = Array.from(byBrand.keys()).sort((a, b) => a.localeCompare(b));
  if (brandKeys.length <= 1) {
    const single = byBrand.get(brandKeys[0]) || items;
    return [...single].sort(
      (a, b) => a.slotNumber - b.slotNumber || a.updatedAt.localeCompare(b.updatedAt)
    );
  }

  for (const key of brandKeys) {
    byBrand.get(key)!.sort(
      (a, b) => a.slotNumber - b.slotNumber || a.updatedAt.localeCompare(b.updatedAt)
    );
  }

  const offset = options?.scopeKey
    ? readBrandRotationOffset(options.scopeKey, Boolean(options.advanceRotation)) % brandKeys.length
    : 0;
  const rotatedKeys =
    offset > 0 ? [...brandKeys.slice(offset), ...brandKeys.slice(0, offset)] : brandKeys;

  const queues = rotatedKeys.map((k) => byBrand.get(k)!);
  const maxQueueLen = Math.max(...queues.map((q) => q.length));
  const result: T[] = [];

  for (let round = 0; round < maxQueueLen; round += 1) {
    for (let bIdx = 0; bIdx < queues.length; bIdx += 1) {
      const candidate = queues[bIdx][round];
      if (candidate) {
        result.push(candidate);
      }
    }
  }

  return result;
}

interface FairCycleState {
  seenBrands: string[];
  seenAdKeys: string[];
}

const memoryFairCycles = new Map<string, FairCycleState>();

function fisherYatesShuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function getAdCycleItemKey(item: {
  brandKey?: string | null;
  brandName?: string | null;
  slotNumber: number;
}): string {
  return `${resolveRecordBrandKey(item)}::${item.slotNumber}`;
}

function readFairCycleState(scopeKey: string): FairCycleState {
  const storageKey = `duluin_vid_cycle_${scopeKey}`;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<FairCycleState>;
        const state: FairCycleState = {
          seenBrands: Array.isArray(parsed.seenBrands)
            ? parsed.seenBrands.filter((x): x is string => typeof x === 'string')
            : [],
          seenAdKeys: Array.isArray(parsed.seenAdKeys)
            ? parsed.seenAdKeys.filter((x): x is string => typeof x === 'string')
            : [],
        };
        memoryFairCycles.set(scopeKey, state);
        return state;
      }
    } catch {
      // Ignore storage restrictions
    }
  }
  return memoryFairCycles.get(scopeKey) || { seenBrands: [], seenAdKeys: [] };
}

function writeFairCycleState(scopeKey: string, state: FairCycleState): void {
  memoryFairCycles.set(scopeKey, state);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(`duluin_vid_cycle_${scopeKey}`, JSON.stringify(state));
    } catch {
      // Ignore storage quota/restrictions
    }
  }
}

export function buildFairRandomVideoPlaylist<
  T extends { brandKey?: string | null; brandName?: string | null; slotNumber: number; updatedAt: string },
>(items: T[], scopeKey: string): T[] {
  if (items.length <= 1) return [...items];

  const dedupedMap = new Map<string, T>();
  for (const item of items) {
    dedupedMap.set(getAdCycleItemKey(item), item);
  }
  const uniqueItems = Array.from(dedupedMap.values());
  if (uniqueItems.length <= 1) return uniqueItems;

  const byBrand = new Map<string, T[]>();
  for (const item of uniqueItems) {
    const bKey = resolveRecordBrandKey(item);
    const list = byBrand.get(bKey);
    if (list) {
      list.push(item);
    } else {
      byBrand.set(bKey, [item]);
    }
  }

  const allBrandKeys = Array.from(byBrand.keys());
  const cycle = readFairCycleState(scopeKey);

  const activeBrandSet = new Set(allBrandKeys);
  let seenBrandSet = new Set(cycle.seenBrands.filter((b) => activeBrandSet.has(b)));
  let unseenBrands = allBrandKeys.filter((b) => !seenBrandSet.has(b));

  if (unseenBrands.length === 0) {
    seenBrandSet = new Set<string>();
    unseenBrands = [...allBrandKeys];
  }

  const shuffledUnseenBrands = fisherYatesShuffle(unseenBrands);
  const shuffledSeenBrands = fisherYatesShuffle(
    allBrandKeys.filter((b) => seenBrandSet.has(b))
  );
  const orderedBrandKeys = [...shuffledUnseenBrands, ...shuffledSeenBrands];

  const nextSeenAdSet = new Set(cycle.seenAdKeys);
  let cycleMutated = seenBrandSet.size !== cycle.seenBrands.length;

  const queues = orderedBrandKeys.map((bKey) => {
    const brandItems = byBrand.get(bKey)!;
    let unseenAds = brandItems.filter((item) => !nextSeenAdSet.has(getAdCycleItemKey(item)));
    let seenAds = brandItems.filter((item) => nextSeenAdSet.has(getAdCycleItemKey(item)));

    if (unseenAds.length === 0) {
      for (const item of brandItems) {
        nextSeenAdSet.delete(getAdCycleItemKey(item));
      }
      unseenAds = [...brandItems];
      seenAds = [];
      cycleMutated = true;
    }

    return [...fisherYatesShuffle(unseenAds), ...fisherYatesShuffle(seenAds)];
  });

  if (cycleMutated) {
    writeFairCycleState(scopeKey, {
      seenBrands: Array.from(seenBrandSet),
      seenAdKeys: Array.from(nextSeenAdSet),
    });
  }

  const maxLen = Math.max(...queues.map((q) => q.length));
  const playlist: T[] = [];
  for (let round = 0; round < maxLen; round += 1) {
    for (let i = 0; i < queues.length; i += 1) {
      const candidate = queues[i][round];
      if (candidate) {
        playlist.push(candidate);
      }
    }
  }

  return playlist;
}

export function recordVideoAdImpression<
  T extends { brandKey?: string | null; brandName?: string | null; slotNumber: number },
>(scopeKey: string, shownItem: T, allAvailableItems: T[]): void {
  const brandKey = resolveRecordBrandKey(shownItem);
  const adKey = getAdCycleItemKey(shownItem);
  const cycle = readFairCycleState(scopeKey);

  const activeBrands = new Set(allAvailableItems.map((item) => resolveRecordBrandKey(item)));
  const seenBrandSet = new Set(cycle.seenBrands.filter((b) => activeBrands.has(b)));
  seenBrandSet.add(brandKey);

  if (activeBrands.size > 0 && seenBrandSet.size >= activeBrands.size) {
    seenBrandSet.clear();
  }

  const seenAdSet = new Set(cycle.seenAdKeys);
  seenAdSet.add(adKey);

  const brandAdKeys = allAvailableItems
    .filter((item) => resolveRecordBrandKey(item) === brandKey)
    .map((item) => getAdCycleItemKey(item));
  if (brandAdKeys.length > 0 && brandAdKeys.every((k) => seenAdSet.has(k))) {
    for (const k of brandAdKeys) {
      seenAdSet.delete(k);
    }
  }

  writeFairCycleState(scopeKey, {
    seenBrands: Array.from(seenBrandSet),
    seenAdKeys: Array.from(seenAdSet),
  });
}

export function filterAdsForStore(
  videos: AdVideoRecord[],
  banners: AdBannerRecord[],
  store: Pick<StorePublicInfo, 'id' | 'businessCategory' | 'province' | 'city'> | null
): { videos: AdVideoRecord[]; banners: AdBannerRecord[] } {
  return {
    videos: videos.filter((v) => doesDeveloperAdMatchStore(v, store)),
    banners: banners.filter((b) => doesDeveloperAdMatchStore(b, store)),
  };
}
