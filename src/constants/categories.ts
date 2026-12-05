import type {
  CategoryInfo,
  CategorySlug,
  DiscountType,
  PricingConfigRecord,
  SubscriptionPlanId,
  SubscriptionPlanOption,
} from '../types';

export const CATEGORIES: CategoryInfo[] = [
  {
    slug: 'botol-susu',
    name: 'Botol Susu',
    subtitle: 'Botol PP, silikon & sistem anti-kolik',
    imageUrl: '/src/assets/images/cat_botol_susu_1795810589520.jpg',
  },
  {
    slug: 'susu-bayi',
    name: 'Susu Bayi',
    subtitle: 'Formula tahap 1, lanjutan & nutrisi khusus',
    imageUrl: '/src/assets/images/cat_susu_bayi_1795810588405.jpg',
  },
  {
    slug: 'popok',
    name: 'Popok',
    subtitle: 'Popok celana & perekat daya serap tinggi',
    imageUrl: '/src/assets/images/cat_popok_bayi_1795810588770.jpg',
  },
  {
    slug: 'skincare-bayi',
    name: 'Skincare Bayi',
    subtitle: 'Losion, krim ruam & perawatan kulit lembut',
    imageUrl: '/src/assets/images/cat_skincare_bayi_1795810589449.jpg',
  },
  {
    slug: 'dot-bayi',
    name: 'Dot Bayi',
    subtitle: 'Dot peristaltik, orthodontic & aliran khusus',
  },
  {
    slug: 'perlengkapan-makan',
    name: 'Perlengkapan Makan Bayi',
    subtitle: 'Mangkuk hisap, sendok sensor & celemek MPASI',
    imageUrl: '/src/assets/images/cat_perlengkapan_makan_1795810590050.jpg',
  },
  {
    slug: 'perlengkapan-ibu-bayi',
    name: 'Perlengkapan Ibu dan Bayi',
    subtitle: 'Pompa ASI, kantong ASI & kebutuhan menyusui',
  },
  {
    slug: 'perlengkapan-jalan-bayi',
    name: 'Perlengkapan Jalan Bayi',
    subtitle: 'Stroller, car seat, gendongan & perlengkapan bepergian bayi',
  },
];

export const CATEGORY_MAP: Record<CategorySlug, CategoryInfo> = CATEGORIES.reduce(
  (acc, item) => {
    acc[item.slug] = item;
    return acc;
  },
  {} as Record<CategorySlug, CategoryInfo>
);

export const HERO_IMAGE_URL = '/src/assets/images/hero_baby_store_1795810588777.jpg';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export const QUICK_PRIORITIES = [
  { id: 'harga-hemat', label: 'Harga Hemat' },
  { id: 'kualitas-bahan', label: 'Kualitas Bahan' },
  { id: 'anti-kolik', label: 'Anti Kolik' },
  { id: 'mudah-dibersihkan', label: 'Mudah Dibersihkan' },
  { id: 'ukuran-ekonomis', label: 'Ukuran Ekonomis' },
];

export const SUBSCRIPTION_PLANS: SubscriptionPlanOption[] = [
  {
    id: '3_months',
    label: 'Paket 3 Bulan',
    months: 3,
    price: 450000,
    priceLabel: 'Rp 450.000',
  },
  {
    id: '6_months',
    label: 'Paket 6 Bulan',
    months: 6,
    price: 800000,
    priceLabel: 'Rp 800.000',
  },
  {
    id: '12_months',
    label: 'Paket 12 Bulan',
    months: 12,
    price: 1450000,
    priceLabel: 'Rp 1.450.000',
  },
];

export const AD_SUBSCRIPTION_PLANS: SubscriptionPlanOption[] = [
  {
    id: '3_months',
    label: 'Paket Iklan 3 Bulan',
    months: 3,
    price: 2500000,
    priceLabel: 'Rp 2.500.000',
  },
  {
    id: '6_months',
    label: 'Paket Iklan 6 Bulan',
    months: 6,
    price: 5000000,
    priceLabel: 'Rp 5.000.000',
  },
  {
    id: '12_months',
    label: 'Paket Iklan 12 Bulan',
    months: 12,
    price: 7500000,
    priceLabel: 'Rp 7.500.000',
  },
];

export const DEFAULT_PRICING_CONFIG: PricingConfigRecord = {
  storePlans: {
    '3_months': 450000,
    '6_months': 800000,
    '12_months': 1450000,
  },
  adPlans: {
    '3_months': 2500000,
    '6_months': 5000000,
    '12_months': 7500000,
  },
  storeDiscountType: 'none',
  storeDiscountValue: 0,
  adDiscountType: 'none',
  adDiscountValue: 0,
  updatedAt: new Date(0).toISOString(),
};

export function getPlanMonths(planId: SubscriptionPlanId): number {
  if (planId === '6_months') return 6;
  if (planId === '12_months') return 12;
  return 3;
}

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

export function buildSubscriptionPlanOptions(
  pricing?: PricingConfigRecord | null
): Array<SubscriptionPlanOption & { basePrice: number }> {
  const cfg = pricing || DEFAULT_PRICING_CONFIG;
  return SUBSCRIPTION_PLANS.map((plan) => {
    const basePrice = Math.max(0, Math.round(Number(cfg.storePlans[plan.id] ?? plan.price)));
    const finalPrice = applyDiscountToAmount(
      basePrice,
      cfg.storeDiscountType,
      cfg.storeDiscountValue
    );
    return {
      ...plan,
      basePrice,
      price: finalPrice,
      priceLabel: formatRupiah(finalPrice),
    };
  });
}

export function buildAdPlanOptions(
  pricing?: PricingConfigRecord | null
): Array<SubscriptionPlanOption & { basePrice: number }> {
  const cfg = pricing || DEFAULT_PRICING_CONFIG;
  return AD_SUBSCRIPTION_PLANS.map((plan) => {
    const basePrice = Math.max(0, Math.round(Number(cfg.adPlans[plan.id] ?? plan.price)));
    const finalPrice = applyDiscountToAmount(
      basePrice,
      cfg.adDiscountType,
      cfg.adDiscountValue
    );
    return {
      ...plan,
      basePrice,
      price: finalPrice,
      priceLabel: formatRupiah(finalPrice),
    };
  });
}

export const PRIORITY_ORDER_FEE = 10000;

export const BRAND_AD_DURATION_OPTIONS: Array<{ months: number; label: string }> = [
  { months: 1, label: '1 Bulan' },
  { months: 3, label: '3 Bulan' },
  { months: 6, label: '6 Bulan' },
  { months: 12, label: '12 Bulan' },
];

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

