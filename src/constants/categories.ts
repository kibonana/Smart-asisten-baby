import type {
  BusinessCategoryRecord,
  CategoryInfo,
  CategorySlug,
  DiscountType,
} from '../types';

export const CATEGORIES: CategoryInfo[] = [
  {
    slug: 'umum',
    name: 'Kebutuhan Umum',
    subtitle: 'Produk harian toko & kebutuhan serba ada',
  },
  {
    slug: 'kebutuhan-harian',
    name: 'Kebutuhan Harian',
    subtitle: 'Kebutuhan pokok, rumah tangga & perlengkapan harian',
  },
  {
    slug: 'sembako',
    name: 'Sembako & Dapur',
    subtitle: 'Beras, minyak, gula, bumbu & bahan masakan',
  },
  {
    slug: 'minuman',
    name: 'Minuman',
    subtitle: 'Air mineral, teh, kopi, susu UHT & minuman segar',
  },
  {
    slug: 'makanan-ringan',
    name: 'Makanan & Camilan',
    subtitle: 'Biskuit, roti, mie instan, dan makanan siap saji',
  },
  {
    slug: 'perawatan-diri',
    name: 'Perawatan Diri',
    subtitle: 'Sabun, sampo, perawatan tubuh & kosmetik harian',
  },
  {
    slug: 'kesehatan',
    name: 'Kesehatan & Obat',
    subtitle: 'Vitamin, obat bebas, P3K & kebersihan keluarga',
  },
  {
    slug: 'perlengkapan-rumah',
    name: 'Perlengkapan Rumah',
    subtitle: 'Deterjen, pembersih lantai, tisu & alat rumah tangga',
  },
  {
    slug: 'promo-spesial',
    name: 'Promo Spesial',
    subtitle: 'Produk pilihan harga hemat & paket bundling',
  },
];

export const CATEGORY_MAP: Record<CategorySlug, CategoryInfo> = CATEGORIES.reduce(
  (acc, item) => {
    acc[item.slug] = item;
    return acc;
  },
  {} as Record<CategorySlug, CategoryInfo>
);

export function resolveCategoryName(slug: string): string {
  const clean = String(slug || '').trim().toLowerCase();
  if (!clean) return 'Kebutuhan Umum';
  if (CATEGORY_MAP[clean]) return CATEGORY_MAP[clean].name;
  return clean
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export const DEFAULT_BUSINESS_CATEGORY_NAMES: string[] = [
  'Perlengkapan Baby',
  'Supermarket',
  'Minimarket',
  'Apotek',
  'Rumah Makan',
  'Toko Kosmetik',
];

export function slugifyCategoryName(name: string): string {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'umum';
}

export const DEFAULT_BUSINESS_CATEGORIES: BusinessCategoryRecord[] =
  DEFAULT_BUSINESS_CATEGORY_NAMES.map((name) => ({
    id: `cat_${slugifyCategoryName(name)}`,
    name,
    slug: slugifyCategoryName(name),
    isDefault: true,
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  }));

export const INDONESIA_PROVINCES: string[] = [
  'Aceh',
  'Bali',
  'Banten',
  'Bengkulu',
  'DI Yogyakarta',
  'DKI Jakarta',
  'Gorontalo',
  'Jambi',
  'Jawa Barat',
  'Jawa Tengah',
  'Jawa Timur',
  'Kalimantan Barat',
  'Kalimantan Selatan',
  'Kalimantan Tengah',
  'Kalimantan Timur',
  'Kalimantan Utara',
  'Kepulauan Bangka Belitung',
  'Kepulauan Riau',
  'Lampung',
  'Maluku',
  'Maluku Utara',
  'Nusa Tenggara Barat',
  'Nusa Tenggara Timur',
  'Papua',
  'Papua Barat',
  'Papua Barat Daya',
  'Papua Pegunungan',
  'Papua Selatan',
  'Papua Tengah',
  'Riau',
  'Sulawesi Barat',
  'Sulawesi Selatan',
  'Sulawesi Tengah',
  'Sulawesi Tenggara',
  'Sulawesi Utara',
  'Sumatera Barat',
  'Sumatera Selatan',
  'Sumatera Utara',
];

export function normalizeStoreIdentity(value: string): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistanceLabel(km: number): string {
  if (!Number.isFinite(km) || km < 0) return '';
  if (km < 1) {
    return `${Math.max(10, Math.round(km * 1000))} m`;
  }
  return `${km.toFixed(1)} km`;
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export const QUICK_PRIORITIES = [
  { id: 'harga-hemat', label: 'Harga Hemat' },
  { id: 'kualitas-terbaik', label: 'Kualitas Terbaik' },
  { id: 'siap-ambil', label: 'Siap Ambil Cepat' },
  { id: 'mudah-dicari', label: 'Produk Terlengkap' },
  { id: 'ukuran-ekonomis', label: 'Ukuran Ekonomis' },
];

export function applyDiscountToAmount(
  baseAmount: number,
  discountType: DiscountType,
  discountValue: number
): number {
  const base = Math.max(0, Math.round(Number(baseAmount) || 0));
  const val = Math.max(0, Number(discountValue) || 0);
  if (discountType === 'percent') {
    const pct = Math.min(100, val);
    return Math.max(0, Math.round(base * (1 - pct / 100)));
  }
  if (discountType === 'nominal') {
    return Math.max(0, Math.round(base - val));
  }
  return base;
}

export const DEFAULT_SERVICE_FEE_TOTAL = 5000;
export const DEFAULT_DEVELOPER_FEE_SHARE = 3500;
export const DEFAULT_STORE_FEE_SHARE = 1500;
export const SERVICE_FEE_MAX_LATE_DAYS = 30;
export const SERVICE_FEE_WARNING_DAYS = 23;

export const PRIORITY_ORDER_FEE = DEFAULT_SERVICE_FEE_TOTAL;

export function normalizeServiceFeeConfig(raw?: {
  totalFee?: number;
  developerShare?: number;
  storeShare?: number;
  maxLateDays?: number;
  updatedAt?: string;
} | null): {
  totalFee: number;
  developerShare: number;
  storeShare: number;
  maxLateDays: number;
  updatedAt: string;
} {
  const hasCustomTotal = raw && typeof raw.totalFee === 'number' && Number.isFinite(raw.totalFee);
  const totalFee = hasCustomTotal
    ? Math.max(0, Math.round(Number(raw!.totalFee)))
    : DEFAULT_SERVICE_FEE_TOTAL;

  let developerShare =
    raw && typeof raw.developerShare === 'number' && Number.isFinite(raw.developerShare)
      ? Math.max(0, Math.min(totalFee, Math.round(Number(raw.developerShare))))
      : totalFee === DEFAULT_SERVICE_FEE_TOTAL
        ? DEFAULT_DEVELOPER_FEE_SHARE
        : Math.round(totalFee * 0.7);

  let storeShare =
    raw && typeof raw.storeShare === 'number' && Number.isFinite(raw.storeShare)
      ? Math.max(0, Math.round(Number(raw.storeShare)))
      : totalFee - developerShare;

  if (developerShare + storeShare !== totalFee) {
    storeShare = Math.max(0, totalFee - developerShare);
    if (developerShare + storeShare !== totalFee) {
      developerShare = totalFee;
      storeShare = 0;
    }
  }

  const maxLateDays =
    raw && typeof raw.maxLateDays === 'number' && Number.isFinite(raw.maxLateDays)
      ? Math.max(1, Math.min(365, Math.round(Number(raw.maxLateDays))))
      : SERVICE_FEE_MAX_LATE_DAYS;

  return {
    totalFee,
    developerShare,
    storeShare,
    maxLateDays,
    updatedAt:
      typeof raw?.updatedAt === 'string' && raw.updatedAt.trim()
        ? raw.updatedAt.trim()
        : new Date(0).toISOString(),
  };
}

export function resolveOrderServiceFeeBreakdown(
  order: {
    serviceFee?: number;
    developerFeeShare?: number;
    storeFeeShare?: number;
    priorityFee?: number;
  },
  feeConfig?: {
    totalFee?: number;
    developerShare?: number;
    storeShare?: number;
  } | null
): {
  serviceFee: number;
  developerShare: number;
  storeShare: number;
} {
  const cfg = normalizeServiceFeeConfig(feeConfig || undefined);
  const hasExplicitServiceFee =
    typeof order.serviceFee === 'number' && Number.isFinite(order.serviceFee) && order.serviceFee >= 0;
  const serviceFee = hasExplicitServiceFee
    ? Math.round(Number(order.serviceFee))
    : typeof order.priorityFee === 'number' && Number.isFinite(order.priorityFee) && order.priorityFee > 0
      ? Math.round(Number(order.priorityFee))
      : cfg.totalFee;

  if (
    typeof order.developerFeeShare === 'number' &&
    Number.isFinite(order.developerFeeShare) &&
    typeof order.storeFeeShare === 'number' &&
    Number.isFinite(order.storeFeeShare)
  ) {
    const dev = Math.max(0, Math.round(Number(order.developerFeeShare)));
    const store = Math.max(0, Math.round(Number(order.storeFeeShare)));
    if (dev + store === serviceFee) {
      return { serviceFee, developerShare: dev, storeShare: store };
    }
  }

  if (serviceFee === cfg.totalFee) {
    return {
      serviceFee,
      developerShare: cfg.developerShare,
      storeShare: cfg.storeShare,
    };
  }

  const ratio = cfg.totalFee > 0 ? cfg.developerShare / cfg.totalFee : 0.7;
  const dev = Math.max(0, Math.min(serviceFee, Math.round(serviceFee * ratio)));
  return {
    serviceFee,
    developerShare: dev,
    storeShare: Math.max(0, serviceFee - dev),
  };
}

export function calculateBillingOverdueMetrics(
  oldestUnpaidCreatedAtIso: string | null | undefined,
  maxLateDays = SERVICE_FEE_MAX_LATE_DAYS,
  nowMs = Date.now()
): {
  daysElapsed: number;
  daysRemaining: number;
  isWarning: boolean;
  isOverdue: boolean;
  dueStatus: 'settled' | 'ok' | 'warning' | 'overdue';
} {
  const safeMax = Math.max(1, Math.min(365, Math.round(maxLateDays || SERVICE_FEE_MAX_LATE_DAYS)));
  if (!oldestUnpaidCreatedAtIso) {
    return {
      daysElapsed: 0,
      daysRemaining: safeMax,
      isWarning: false,
      isOverdue: false,
      dueStatus: 'settled',
    };
  }
  const normalized = oldestUnpaidCreatedAtIso.includes('T')
    ? oldestUnpaidCreatedAtIso
    : oldestUnpaidCreatedAtIso.replace(' ', 'T');
  const parsedMs = Date.parse(normalized);
  if (Number.isNaN(parsedMs)) {
    return {
      daysElapsed: 0,
      daysRemaining: safeMax,
      isWarning: false,
      isOverdue: false,
      dueStatus: 'ok',
    };
  }

  const diffMs = Math.max(0, nowMs - parsedMs);
  const daysElapsed = Math.floor(diffMs / (24 * 60 * 60 * 1000));
  const daysRemaining = Math.max(0, safeMax - daysElapsed);
  const warningThreshold = Math.max(1, safeMax - 7);
  const isOverdue = daysElapsed > safeMax;
  const isWarning = !isOverdue && daysElapsed >= warningThreshold;

  return {
    daysElapsed,
    daysRemaining,
    isWarning,
    isOverdue,
    dueStatus: isOverdue ? 'overdue' : isWarning ? 'warning' : 'ok',
  };
}

export function formatDateId(isoOrSqlDate: string | null | undefined): string {
  if (!isoOrSqlDate) return '-';
  const normalized = isoOrSqlDate.includes('T')
    ? isoOrSqlDate
    : isoOrSqlDate.replace(' ', 'T');
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return isoOrSqlDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}
