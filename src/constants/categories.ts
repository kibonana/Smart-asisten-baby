import type {
  CategoryInfo,
  CategorySlug,
  DiscountType,
  PlanDiscountType,
  PlanPackageConfig,
  PriceTier,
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

export const SUBSCRIPTION_PLAN_IDS: SubscriptionPlanId[] = ['3_months', '6_months', '12_months'];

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
  storePlanPackages: {
    '3_months': {
      name: 'Paket 3 Bulan',
      price: 450000,
      discountEnabled: false,
      discountType: 'percent',
      discountValue: 0,
    },
    '6_months': {
      name: 'Paket 6 Bulan',
      price: 800000,
      discountEnabled: false,
      discountType: 'percent',
      discountValue: 0,
    },
    '12_months': {
      name: 'Paket 12 Bulan',
      price: 1450000,
      discountEnabled: false,
      discountType: 'percent',
      discountValue: 0,
    },
  },
  adPlanPackages: {
    '3_months': {
      name: 'Paket Iklan 3 Bulan',
      price: 2500000,
      discountEnabled: false,
      discountType: 'percent',
      discountValue: 0,
    },
    '6_months': {
      name: 'Paket Iklan 6 Bulan',
      price: 5000000,
      discountEnabled: false,
      discountType: 'percent',
      discountValue: 0,
    },
    '12_months': {
      name: 'Paket Iklan 12 Bulan',
      price: 7500000,
      discountEnabled: false,
      discountType: 'percent',
      discountValue: 0,
    },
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

export function computePackageFinalPrice(pkg: PlanPackageConfig): {
  basePrice: number;
  finalPrice: number;
  discountAmount: number;
  isDiscountActive: boolean;
} {
  const basePrice = Math.min(1_000_000_000, Math.max(0, Math.round(Number(pkg.price) || 0)));
  const rawVal = Math.max(0, Math.round(Number(pkg.discountValue) || 0));
  const val = pkg.discountType === 'percent' ? Math.min(100, rawVal) : Math.min(1_000_000_000, rawVal);
  if (!pkg.discountEnabled || val <= 0) {
    return {
      basePrice,
      finalPrice: basePrice,
      discountAmount: 0,
      isDiscountActive: false,
    };
  }
  const finalPrice = applyDiscountToAmount(basePrice, pkg.discountType, val);
  const discountAmount = Math.max(0, basePrice - finalPrice);
  return {
    basePrice,
    finalPrice,
    discountAmount,
    isDiscountActive: discountAmount > 0,
  };
}

function resolvePackageMap(
  plans: SubscriptionPlanOption[],
  packages: Partial<Record<SubscriptionPlanId, PlanPackageConfig>> | undefined,
  legacyPrices: Record<SubscriptionPlanId, number> | undefined,
  legacyDiscountType: DiscountType,
  legacyDiscountValue: number
): Record<SubscriptionPlanId, PlanPackageConfig> {
  const result = {} as Record<SubscriptionPlanId, PlanPackageConfig>;
  const legacyEnabled =
    (legacyDiscountType === 'percent' || legacyDiscountType === 'nominal') &&
    Number(legacyDiscountValue) > 0;

  for (const plan of plans) {
    const rawPkg = packages?.[plan.id];
    const rawLegacyPrice = legacyPrices?.[plan.id] ?? plan.price;
    const price = Math.min(
      1_000_000_000,
      Math.max(0, Math.round(Number(rawPkg ? rawPkg.price : rawLegacyPrice) || 0))
    );
    const trimmedName = String(rawPkg?.name || '').trim();
    const name = trimmedName ? trimmedName.slice(0, 80) : plan.label;
    const discountEnabled =
      rawPkg && typeof rawPkg.discountEnabled === 'boolean'
        ? rawPkg.discountEnabled
        : legacyEnabled;
    const discountType: PlanDiscountType =
      rawPkg?.discountType === 'nominal' || rawPkg?.discountType === 'percent'
        ? rawPkg.discountType
        : legacyDiscountType === 'nominal'
          ? 'nominal'
          : 'percent';
    const rawDiscVal =
      rawPkg && rawPkg.discountValue !== undefined
        ? Number(rawPkg.discountValue)
        : legacyEnabled
          ? Number(legacyDiscountValue)
          : 0;
    const cleanDiscVal = Math.max(0, Math.round(rawDiscVal || 0));
    const discountValue =
      discountType === 'percent'
        ? Math.min(100, cleanDiscVal)
        : Math.min(1_000_000_000, cleanDiscVal);

    result[plan.id] = {
      name,
      price,
      discountEnabled,
      discountType,
      discountValue,
    };
  }
  return result;
}

export function ensureCompletePricingConfig(
  pricing?: PricingConfigRecord | null
): PricingConfigRecord {
  const src = pricing || DEFAULT_PRICING_CONFIG;
  const storePlanPackages = resolvePackageMap(
    SUBSCRIPTION_PLANS,
    src.storePlanPackages,
    src.storePlans,
    src.storeDiscountType || 'none',
    src.storeDiscountValue || 0
  );
  const adPlanPackages = resolvePackageMap(
    AD_SUBSCRIPTION_PLANS,
    src.adPlanPackages,
    src.adPlans,
    src.adDiscountType || 'none',
    src.adDiscountValue || 0
  );

  return {
    storePlans: {
      '3_months': storePlanPackages['3_months'].price,
      '6_months': storePlanPackages['6_months'].price,
      '12_months': storePlanPackages['12_months'].price,
    },
    adPlans: {
      '3_months': adPlanPackages['3_months'].price,
      '6_months': adPlanPackages['6_months'].price,
      '12_months': adPlanPackages['12_months'].price,
    },
    storePlanPackages,
    adPlanPackages,
    storeDiscountType: src.storeDiscountType || 'none',
    storeDiscountValue: Math.max(0, Math.round(Number(src.storeDiscountValue) || 0)),
    adDiscountType: src.adDiscountType || 'none',
    adDiscountValue: Math.max(0, Math.round(Number(src.adDiscountValue) || 0)),
    updatedAt: src.updatedAt || new Date(0).toISOString(),
  };
}

export interface RichSubscriptionPlanOption extends SubscriptionPlanOption {
  basePrice: number;
  discountEnabled: boolean;
  discountType: PlanDiscountType;
  discountValue: number;
  discountAmount: number;
  hasCustomName: boolean;
}

export function buildSubscriptionPlanOptions(
  pricing?: PricingConfigRecord | null
): RichSubscriptionPlanOption[] {
  const cfg = ensureCompletePricingConfig(pricing);
  const pkgs = cfg.storePlanPackages!;
  return SUBSCRIPTION_PLANS.map((plan) => {
    const pkg = pkgs[plan.id];
    const calc = computePackageFinalPrice(pkg);
    return {
      ...plan,
      label: pkg.name || plan.label,
      hasCustomName: Boolean(pkg.name && pkg.name.trim() !== plan.label),
      basePrice: calc.basePrice,
      price: calc.finalPrice,
      priceLabel: formatRupiah(calc.finalPrice),
      discountEnabled: calc.isDiscountActive,
      discountType: pkg.discountType,
      discountValue: pkg.discountValue,
      discountAmount: calc.discountAmount,
    };
  });
}

export function buildAdPlanOptions(
  pricing?: PricingConfigRecord | null
): RichSubscriptionPlanOption[] {
  const cfg = ensureCompletePricingConfig(pricing);
  const pkgs = cfg.adPlanPackages!;
  return AD_SUBSCRIPTION_PLANS.map((plan) => {
    const pkg = pkgs[plan.id];
    const calc = computePackageFinalPrice(pkg);
    return {
      ...plan,
      label: pkg.name || plan.label,
      hasCustomName: Boolean(pkg.name && pkg.name.trim() !== plan.label),
      basePrice: calc.basePrice,
      price: calc.finalPrice,
      priceLabel: formatRupiah(calc.finalPrice),
      discountEnabled: calc.isDiscountActive,
      discountType: pkg.discountType,
      discountValue: pkg.discountValue,
      discountAmount: calc.discountAmount,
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

