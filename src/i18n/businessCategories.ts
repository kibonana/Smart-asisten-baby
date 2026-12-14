import type { AppLanguage } from './types';

const BUSINESS_CATEGORY_LABELS: Record<string, Record<AppLanguage, string>> = {
  'perlengkapan baby': {
    id: 'Perlengkapan Baby',
    en: 'Baby Supplies',
    de: 'Babybedarf',
    vi: 'Đồ dùng cho bé',
    tl: 'Gamit ng Sanggol',
    ko: '유아용품',
    ja: 'ベビー用品',
    ar: 'مستلزمات الأطفال',
    zh: '母婴用品',
    pt: 'Artigos para Bebé',
    ms: 'Kelengkapan Bayi',
  },
  supermarket: {
    id: 'Supermarket',
    en: 'Supermarket',
    de: 'Supermarkt',
    vi: 'Siêu thị',
    tl: 'Supermarket',
    ko: '슈퍼마켓',
    ja: 'スーパーマーケット',
    ar: 'سوبر ماركت',
    zh: '大型超市',
    pt: 'Supermercado',
    ms: 'Pasar Raya',
  },
  minimarket: {
    id: 'Minimarket',
    en: 'Minimarket',
    de: 'Minimarkt',
    vi: 'Cửa hàng tiện lợi',
    tl: 'Minimarket',
    ko: '편의점 / 미니마켓',
    ja: 'ミニマート・コンビニ',
    ar: 'ميني ماركت',
    zh: '便利超市',
    pt: 'Minimercado',
    ms: 'Kedai Serbaneka',
  },
  apotek: {
    id: 'Apotek',
    en: 'Pharmacy',
    de: 'Apotheke',
    vi: 'Nhà thuốc',
    tl: 'Botika / Parmasya',
    ko: '약국',
    ja: '薬局・ドラッグストア',
    ar: 'صيدلية',
    zh: '药店',
    pt: 'Farmácia',
    ms: 'Farmasi',
  },
  'rumah makan': {
    id: 'Rumah Makan',
    en: 'Restaurant',
    de: 'Restaurant',
    vi: 'Nhà hàng / Quán ăn',
    tl: 'Kainan / Restawran',
    ko: '음식점',
    ja: '飲食店・レストラン',
    ar: 'مطعم',
    zh: '餐饮店',
    pt: 'Restaurante',
    ms: 'Restoran / Kedai Makan',
  },
  'toko kosmetik': {
    id: 'Toko Kosmetik',
    en: 'Cosmetics Store',
    de: 'Kosmetikgeschäft',
    vi: 'Cửa hàng mỹ phẩm',
    tl: 'Tindahan ng Kosmetiko',
    ko: '화장품 매장',
    ja: 'コスメショップ',
    ar: 'متجر مستحضرات التجميل',
    zh: '美妆护肤店',
    pt: 'Loja de Cosméticos',
    ms: 'Kedai Kosmetik',
  },
};

export function localizeBusinessCategoryName(rawName: string | undefined | null, language: AppLanguage): string {
  const clean = String(rawName || '').trim();
  if (!clean) return '';
  const entry = BUSINESS_CATEGORY_LABELS[clean.toLowerCase()];
  if (!entry) return clean;
  return entry[language] || entry.en || clean;
}
