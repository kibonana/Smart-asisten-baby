import {
  MAX_AD_BRANDS,
  type AdBannerRecord,
  type AdBrandCampaignSummary,
  type AdVideoRecord,
} from '../types';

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

export function normalizeAdMonthsClient(months?: number): number {
  if (months === 1 || months === 3 || months === 6 || months === 12) return months;
  return 3;
}

export function computeAdExpiryIsoClient(months?: number): string {
  const m = normalizeAdMonthsClient(months);
  const d = new Date();
  d.setMonth(d.getMonth() + m);
  return d.toISOString();
}

export function summarizeAdBrandCampaigns(
  videos: AdVideoRecord[],
  banners: AdBannerRecord[],
  savedCampaigns: AdBrandCampaignSummary[] = []
): AdBrandCampaignSummary[] {
  const map = new Map<string, AdBrandCampaignSummary>();

  for (const camp of savedCampaigns) {
    const key = normalizeAdBrandKey(camp.brandKey, camp.brandName);
    map.set(key, {
      brandKey: key,
      brandName: (camp.brandName || '').trim(),
      packageMonths: normalizeAdMonthsClient(camp.packageMonths),
      expiresAt: camp.expiresAt || null,
      videoCount: 0,
      bannerCount: 0,
      updatedAt: camp.updatedAt || new Date().toISOString(),
    });
  }

  for (const v of videos) {
    const key = resolveRecordBrandKey(v);
    const prev = map.get(key);
    const updatedAt = v.updatedAt || prev?.updatedAt || new Date().toISOString();
    map.set(key, {
      brandKey: key,
      brandName: (v.brandName || prev?.brandName || '').trim(),
      packageMonths: normalizeAdMonthsClient(v.packageMonths ?? prev?.packageMonths),
      expiresAt: v.expiresAt ?? prev?.expiresAt ?? null,
      videoCount: (prev?.videoCount || 0) + 1,
      bannerCount: prev?.bannerCount || 0,
      updatedAt: prev && prev.updatedAt > updatedAt ? prev.updatedAt : updatedAt,
    });
  }

  for (const b of banners) {
    const key = resolveRecordBrandKey(b);
    const prev = map.get(key);
    const updatedAt = b.updatedAt || prev?.updatedAt || new Date().toISOString();
    map.set(key, {
      brandKey: key,
      brandName: (b.brandName || prev?.brandName || '').trim(),
      packageMonths: normalizeAdMonthsClient(b.packageMonths ?? prev?.packageMonths),
      expiresAt: b.expiresAt ?? prev?.expiresAt ?? null,
      videoCount: prev?.videoCount || 0,
      bannerCount: (prev?.bannerCount || 0) + 1,
      updatedAt: prev && prev.updatedAt > updatedAt ? prev.updatedAt : updatedAt,
    });
  }

  return Array.from(map.values())
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
    .slice(0, MAX_AD_BRANDS);
}

const memoryRotationOffsets = new Map<string, number>();

function readBrandRotationOffset(scopeKey: string, advance: boolean): number {
  const storageKey = `smartbaby_ad_rot_${scopeKey}`;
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

/**
 * Interleaves ads fairly across ALL active brands in round-robin order
 * (Brand A #1 -> Brand B #1 -> Brand C #1 -> Brand A #2 -> ...),
 * and optionally rotates which brand leads slot #1 across views/impressions
 * so every brand receives fair visibility even if shoppers skip early.
 */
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

export function makeNextDefaultBrandName(
  existingBrands: Array<{ brandKey: string; brandName?: string }>,
  prefix = 'Brand'
): string {
  const existingKeys = new Set(
    existingBrands.map((b) => normalizeAdBrandKey(b.brandKey, b.brandName))
  );
  let index = existingBrands.length + 1;
  while (index < 100) {
    const candidate = `${prefix} ${index}`;
    if (!existingKeys.has(normalizeAdBrandKey(undefined, candidate))) {
      return candidate;
    }
    index += 1;
  }
  return `${prefix} ${Date.now().toString().slice(-4)}`;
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
  const storageKey = `smartbaby_vid_cycle_${scopeKey}`;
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
      window.localStorage.setItem(`smartbaby_vid_cycle_${scopeKey}`, JSON.stringify(state));
    } catch {
      // Ignore storage quota/restrictions
    }
  }
}

/**
 * Picks ads randomly while strictly prioritizing brands and ads that have NOT
 * appeared yet in the current cycle. Already-shown brands/ads are placed after
 * unseen ones and never lead again until every active brand/ad has had a turn,
 * resetting automatically for the next cycle once all have been shown.
 */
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

  // Filter cycle history to only currently active brands/ads
  const activeBrandSet = new Set(allBrandKeys);
  let seenBrandSet = new Set(cycle.seenBrands.filter((b) => activeBrandSet.has(b)));
  let unseenBrands = allBrandKeys.filter((b) => !seenBrandSet.has(b));

  // If every active brand has appeared in this cycle, reset brand history for next cycle
  if (unseenBrands.length === 0) {
    seenBrandSet = new Set<string>();
    unseenBrands = [...allBrandKeys];
  }

  const shuffledUnseenBrands = fisherYatesShuffle(unseenBrands);
  const shuffledSeenBrands = fisherYatesShuffle(
    allBrandKeys.filter((b) => seenBrandSet.has(b))
  );
  const orderedBrandKeys = [...shuffledUnseenBrands, ...shuffledSeenBrands];

  let nextSeenAdSet = new Set(cycle.seenAdKeys);
  let cycleMutated = seenBrandSet.size !== cycle.seenBrands.length;

  const queues = orderedBrandKeys.map((bKey) => {
    const brandItems = byBrand.get(bKey)!;
    let unseenAds = brandItems.filter((item) => !nextSeenAdSet.has(getAdCycleItemKey(item)));
    let seenAds = brandItems.filter((item) => nextSeenAdSet.has(getAdCycleItemKey(item)));

    // If all ads of this brand have appeared, reset this brand's ad history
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

/**
 * Records that a specific video ad & its brand has been displayed to the user.
 * Automatically resets the brand cycle once every active brand has been shown,
 * and resets a brand's ad history once every ad for that brand has been shown.
 */
export function recordVideoAdImpression<
  T extends { brandKey?: string | null; brandName?: string | null; slotNumber: number },
>(scopeKey: string, shownItem: T, allAvailableItems: T[]): void {
  const brandKey = resolveRecordBrandKey(shownItem);
  const adKey = getAdCycleItemKey(shownItem);
  const cycle = readFairCycleState(scopeKey);

  const activeBrands = new Set(allAvailableItems.map((item) => resolveRecordBrandKey(item)));
  const seenBrandSet = new Set(cycle.seenBrands.filter((b) => activeBrands.has(b)));
  seenBrandSet.add(brandKey);

  // Reset brand cycle once all available brands have had their turn
  if (activeBrands.size > 0 && seenBrandSet.size >= activeBrands.size) {
    seenBrandSet.clear();
  }

  const seenAdSet = new Set(cycle.seenAdKeys);
  seenAdSet.add(adKey);

  // Reset this brand's individual ad cycle once all of its ads have been shown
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
