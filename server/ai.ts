import crypto from 'crypto';
import { GoogleGenAI, Type, type GenerateContentResponse } from '@google/genai';
import type {
  AIComparisonResult,
  AIStaffLookupResult,
  CategorySlug,
  PriceTier,
  ProductRecord,
} from '../src/types.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';

const VALID_CATEGORY_SLUGS: CategorySlug[] = [
  'susu-bayi',
  'popok',
  'skincare-bayi',
  'botol-susu',
  'dot-bayi',
  'perlengkapan-makan',
  'perlengkapan-ibu-bayi',
  'perlengkapan-jalan-bayi',
];

const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const comparisonCache = new Map<string, CacheEntry<AIComparisonResult>>();
const staffLookupCache = new Map<string, CacheEntry<AIStaffLookupResult>>();
const tierCache = new Map<
  string,
  CacheEntry<{
    priceTier: PriceTier;
    recommendedPriceTier: PriceTier;
    competitorPriceNote: string;
  }>
>();

let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiApiKey = '';

function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'Layanan AI belum aktif karena GEMINI_API_KEY belum tersedia di Settings > Secrets pada server.'
    );
  }
  if (!cachedGeminiClient || cachedGeminiApiKey !== apiKey) {
    cachedGeminiApiKey = apiKey;
    cachedGeminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedGeminiClient;
}

function getCached<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    map.delete(key);
    return null;
  }
  map.delete(key);
  map.set(key, entry);
  return entry.value;
}

function setCached<T>(map: Map<string, CacheEntry<T>>, key: string, value: T): void {
  if (map.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (oldestKey) map.delete(oldestKey);
  }
  map.set(key, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

function normalizePriceTier(raw: unknown): PriceTier {
  const up = String(raw || '').trim().toUpperCase();
  if (up === 'GOLD' || up === 'PLATINUM' || up === 'PREMIUM') {
    return up;
  }
  return 'PLATINUM';
}

function normalizeCategorySlug(raw: unknown, fallbackSlug?: CategorySlug): CategorySlug {
  const val = String(raw || '').trim().toLowerCase() as CategorySlug;
  if (VALID_CATEGORY_SLUGS.includes(val)) {
    return val;
  }
  if (val.includes('susu') && !val.includes('botol')) return 'susu-bayi';
  if (val.includes('popok') || val.includes('diaper') || val.includes('celana')) return 'popok';
  if (
    val.includes('skin') ||
    val.includes('sabun') ||
    val.includes('lotion') ||
    val.includes('bedak') ||
    val.includes('minyak')
  ) {
    return 'skincare-bayi';
  }
  if (val.includes('botol')) return 'botol-susu';
  if (val.includes('dot') || val.includes('teat') || val.includes('empeng')) return 'dot-bayi';
  if (
    val.includes('makan') ||
    val.includes('sendok') ||
    val.includes('mangkuk') ||
    val.includes('mpasi')
  ) {
    return 'perlengkapan-makan';
  }
  if (
    val.includes('jalan') ||
    val.includes('stroller') ||
    val.includes('kereta') ||
    val.includes('car seat') ||
    val.includes('bepergian') ||
    val.includes('travel')
  ) {
    return 'perlengkapan-jalan-bayi';
  }
  if (val.includes('ibu') || val.includes('asi') || val.includes('pompa') || val.includes('gendong')) {
    return 'perlengkapan-ibu-bayi';
  }
  return fallbackSlug || 'susu-bayi';
}

function mapCategoryNameToSlug(categoryName: string): CategorySlug {
  const lower = categoryName.toLowerCase();
  if (lower.includes('botol')) return 'botol-susu';
  if (lower.includes('dot')) return 'dot-bayi';
  if (lower.includes('popok')) return 'popok';
  if (lower.includes('skincare') || lower.includes('kulit')) return 'skincare-bayi';
  if (lower.includes('makan')) return 'perlengkapan-makan';
  if (lower.includes('jalan') || lower.includes('stroller') || lower.includes('bepergian')) {
    return 'perlengkapan-jalan-bayi';
  }
  if (lower.includes('ibu')) return 'perlengkapan-ibu-bayi';
  return 'susu-bayi';
}

function extractJsonObject(rawText: unknown): Record<string, any> | null {
  if (rawText && typeof rawText === 'object' && !Array.isArray(rawText)) {
    return rawText as Record<string, any>;
  }
  if (typeof rawText !== 'string') return null;

  const trimmed = rawText.trim();
  if (!trimmed) return null;

  try {
    const direct = JSON.parse(trimmed);
    if (direct && typeof direct === 'object') return direct as Record<string, any>;
  } catch {
    // continue
  }

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    try {
      const inner = JSON.parse(fenceMatch[1].trim());
      if (inner && typeof inner === 'object') return inner as Record<string, any>;
    } catch {
      // continue
    }
  }

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      const parsed = JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
      if (parsed && typeof parsed === 'object') return parsed as Record<string, any>;
    } catch {
      return null;
    }
  }

  return null;
}

function formatGeminiErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (/GEMINI_API_KEY|Settings > Secrets/i.test(raw)) {
    return raw;
  }
  if (/PERMISSION_DENIED|API_KEY_INVALID|403|400.*key/i.test(raw)) {
    return 'API Key Gemini tidak valid atau belum memiliki izin. Periksa GEMINI_API_KEY di Settings > Secrets.';
  }
  if (/RESOURCE_EXHAUSTED|429|quota|rate limit/i.test(raw)) {
    return 'Kuota layanan AI sedang penuh sementara. Silakan tunggu beberapa detik lalu coba lagi.';
  }
  if (/NOT_FOUND|404/i.test(raw)) {
    return `Model AI (${GEMINI_MODEL}) tidak tersedia sementara. Silakan coba lagi.`;
  }
  if (/500|502|503|504|overloaded|unavailable/i.test(raw)) {
    return 'Server AI sedang sibuk sementara. Silakan coba lagi dalam beberapa detik.';
  }
  if (/timeout|timed out|abort/i.test(raw)) {
    return 'Permintaan AI melebihi batas waktu. Silakan coba lagi.';
  }
  if (/fetch failed|ECONNREFUSED|ENOTFOUND|network/i.test(raw)) {
    return 'Koneksi server ke layanan AI gagal. Periksa koneksi internet dan coba lagi.';
  }
  return raw ? `Layanan AI gagal memproses permintaan (${raw.slice(0, 140)}).` : 'Layanan AI gagal memproses permintaan.';
}

async function generateJsonWithRetry(
  params: Parameters<GoogleGenAI['models']['generateContent']>[0],
  maxAttempts = 2
): Promise<Record<string, any>> {
  const ai = getGeminiClient();
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response: GenerateContentResponse = await ai.models.generateContent(params);
      const parsed = extractJsonObject(response.text || '');
      if (!parsed) {
        throw new Error('Respons AI tidak berbentuk JSON valid.');
      }
      return parsed;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err || '');
      const isNonRetryable = /PERMISSION_DENIED|API_KEY_INVALID|NOT_FOUND|400|403|404|GEMINI_API_KEY/i.test(
        msg
      );
      if (attempt >= maxAttempts || isNonRetryable) {
        break;
      }
      await new Promise((r) => setTimeout(r, 450 * attempt));
    }
  }

  throw new Error(formatGeminiErrorMessage(lastError));
}

function formatRupiahSimple(n: number): string {
  return `Rp ${Math.round(n).toLocaleString('id-ID')}`;
}

function collectMissingDataNotes(products: ProductRecord[]): string[] {
  const notes: string[] = [];
  for (const p of products) {
    const missing: string[] = [];
    if (!p.composition?.trim()) missing.push('komposisi');
    if (!p.specifications?.trim()) missing.push('spesifikasi');
    if (!p.benefits?.trim()) missing.push('manfaat');
    if (!p.usageInstructions?.trim()) missing.push('cara pakai');
    if (missing.length > 0) {
      notes.push(`Pada ${p.name}, detail ${missing.join(', ')} belum dilengkapi oleh toko.`);
    }
  }
  return notes;
}

// --- PUBLIC EXPORTED AI FUNCTIONS ---

export async function compareProductsWithAI(
  products: ProductRecord[],
  priorities: string[],
  customNeed: string
): Promise<AIComparisonResult> {
  const compactAiText = (val: string | undefined | null, maxLen = 240): string => {
    const clean = String(val || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return 'Belum diisi toko';
    return clean.length <= maxLen ? clean : `${clean.slice(0, maxLen - 1).trimEnd()}…`;
  };

  const scopedInStockProducts = products
    .filter((p) => p.isActive !== false && (Number(p.stockQty) || 0) > 0)
    .slice(0, 10);

  if (scopedInStockProducts.length < 2) {
    throw new Error('Pilih minimal 2 produk aktif dengan stok tersedia untuk dibandingkan.');
  }

  const verifiedFacts = scopedInStockProducts.map((p) => ({
    productId: p.id,
    store_id: p.store_id ?? p.storeId,
    categorySlug: p.categorySlug,
    name: compactAiText(p.name, 100),
    brand: compactAiText(p.brand, 60),
    variant: compactAiText(p.variant, 60),
    sizeVolume: compactAiText(p.sizeVolume, 40),
    storePrice: Number(p.storePrice) || 0,
    priceTier: p.aiPriceTier ?? p.priceTier ?? 'N/A',
    stockQty: Number(p.stockQty) || 0,
    description: compactAiText(p.description),
    composition: compactAiText(p.composition),
    specifications: compactAiText(p.specifications),
    benefits: compactAiText(p.benefits),
    usageInstructions: compactAiText(p.usageInstructions),
    ageRecommendation: compactAiText(p.ageRecommendation, 80),
  }));

  const cachePayload = {
    model: GEMINI_MODEL,
    products: [...verifiedFacts].sort((a, b) => a.productId - b.productId),
    priorities: [...priorities].map((p) => p.trim().toLowerCase()).sort(),
    customNeed: customNeed.trim().toLowerCase(),
  };
  const cacheKey = crypto.createHash('sha256').update(JSON.stringify(cachePayload)).digest('hex');

  const cached = getCached(comparisonCache, cacheKey);
  if (cached) {
    return cached;
  }

  const isFormulaOrMedical =
    scopedInStockProducts.some((p) => p.categorySlug === 'susu-bayi') ||
    /alergi|sakit|diare|ruam|eksim|demam|kembung|kolik|dokter|medis|resep|muntah/.test(
      customNeed.toLowerCase()
    );
  const autoMissingNotes = collectMissingDataNotes(scopedInStockProducts);

  const systemInstruction = `Anda adalah Asisten Belanja Digital "Smart Baby Assistant" untuk toko perlengkapan bayi di Indonesia.
Tugas Anda membandingkan 2–10 produk dari data toko secara objektif, jujur, ramah, dan mudah dipahami orang tua dalam Bahasa Indonesia.
Aturan ketat:
1. Gunakan HANYA data produk toko yang diberikan. Jika suatu kolom bertuliskan "Belum diisi toko", nyatakan apa adanya di missingDataNotes dan jangan mengarang komposisi, sertifikasi BPOM, atau angka fiktif.
2. Jangan otomatis memilih produk termahal; rekomendasikan produk yang paling sesuai dengan prioritas dan kondisi konsumen.
3. recommendedProductId HARUS berupa salah satu angka productId dari daftar produk yang diberikan.
4. Sertakan setiap produk di productBreakdowns agar perbandingan lengkap.`;

  const userPrompt = `Bandingkan produk berikut untuk kebutuhan konsumen:
- Prioritas utama: ${priorities.length > 0 ? priorities.join(', ') : 'Keseimbangan terbaik harga, ukuran, dan manfaat'}
- Catatan / kondisi bayi: ${customNeed.trim() || 'Tidak ada catatan tambahan'}

Data Produk Toko:
${JSON.stringify(verifiedFacts, null, 2)}`;

  const aiParsed = await generateJsonWithRetry({
    model: GEMINI_MODEL,
    contents: userPrompt,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summaryHeadline: { type: Type.STRING },
          recommendedProductId: { type: Type.INTEGER },
          recommendedProductName: { type: Type.STRING },
          recommendationReason: { type: Type.STRING },
          keyDifferences: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          sizeAndPriceComparison: { type: Type.STRING },
          productBreakdowns: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                productId: { type: Type.INTEGER },
                productName: { type: Type.STRING },
                brand: { type: Type.STRING },
                storePrice: { type: Type.NUMBER },
                sizeVolume: { type: Type.STRING },
                compositionOrSpecs: { type: Type.STRING },
                pros: { type: Type.ARRAY, items: { type: Type.STRING } },
                consOrLimitations: { type: Type.ARRAY, items: { type: Type.STRING } },
                suitabilityScoreNote: { type: Type.STRING },
              },
            },
          },
          missingDataNotes: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          medicalConsultNotice: { type: Type.STRING },
          requiresHealthcareConsultation: { type: Type.BOOLEAN },
        },
      },
    },
  });

  const parsedRecId = Number(aiParsed.recommendedProductId);
  const matchedProduct =
    scopedInStockProducts.find((p) => p.id === parsedRecId) ||
    scopedInStockProducts.find(
      (p) =>
        typeof aiParsed.recommendedProductName === 'string' &&
        p.name.toLowerCase() === aiParsed.recommendedProductName.trim().toLowerCase()
    ) ||
    scopedInStockProducts[0];

  const rawBreakdowns = Array.isArray(aiParsed.productBreakdowns)
    ? aiParsed.productBreakdowns
    : [];

  const productBreakdowns = scopedInStockProducts.map((p) => {
    const found = rawBreakdowns.find(
      (b: any) =>
        Number(b?.productId) === p.id ||
        String(b?.productName || '').trim().toLowerCase() === p.name.trim().toLowerCase()
    );
    const defaultCompSpec = [
      p.composition?.trim() ? `Komposisi: ${p.composition.trim()}` : '',
      p.specifications?.trim() ? `Spesifikasi: ${p.specifications.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    return {
      productId: p.id,
      productName: p.name,
      brand: p.brand,
      storePrice: p.storePrice,
      sizeVolume:
        typeof found?.sizeVolume === 'string' && found.sizeVolume.trim()
          ? found.sizeVolume.trim()
          : p.sizeVolume || 'Standar',
      compositionOrSpecs:
        typeof found?.compositionOrSpecs === 'string' && found.compositionOrSpecs.trim()
          ? found.compositionOrSpecs.trim()
          : defaultCompSpec || 'Detail komposisi/spesifikasi belum dilengkapi toko.',
      pros:
        Array.isArray(found?.pros) && found.pros.length > 0
          ? found.pros.map(String)
          : [p.benefits?.trim() || p.description?.trim() || `Harga ${formatRupiahSimple(p.storePrice)}`],
      consOrLimitations:
        Array.isArray(found?.consOrLimitations) && found.consOrLimitations.length > 0
          ? found.consOrLimitations.map(String)
          : [
              !p.composition?.trim()
                ? 'Detail komposisi belum dilengkapi di katalog toko.'
                : 'Sesuaikan dengan usia dan sensitivitas bayi.',
            ],
      suitabilityScoreNote:
        typeof found?.suitabilityScoreNote === 'string' && found.suitabilityScoreNote.trim()
          ? found.suitabilityScoreNote.trim()
          : p.id === matchedProduct.id
            ? 'Paling direkomendasikan sesuai prioritas Anda.'
            : 'Alternatif pembanding yang tersedia di toko.',
    };
  });

  const aiMissingNotes = Array.isArray(aiParsed.missingDataNotes)
    ? aiParsed.missingDataNotes.map(String).filter((s) => s.trim().length > 0)
    : [];

  const requiresMedical = Boolean(aiParsed.requiresHealthcareConsultation) || isFormulaOrMedical;

  const finalResult: AIComparisonResult = {
    summaryHeadline:
      typeof aiParsed.summaryHeadline === 'string' && aiParsed.summaryHeadline.trim()
        ? aiParsed.summaryHeadline.trim()
        : `${matchedProduct.name} (${matchedProduct.brand}) paling sesuai untuk kebutuhan Anda`,
    recommendedProductId: matchedProduct.id,
    recommendedProductName: matchedProduct.name,
    recommendationReason:
      typeof aiParsed.recommendationReason === 'string' && aiParsed.recommendationReason.trim()
        ? aiParsed.recommendationReason.trim()
        : `${matchedProduct.name} memberikan keseimbangan paling sesuai berdasarkan data toko dan prioritas yang dipilih.`,
    keyDifferences:
      Array.isArray(aiParsed.keyDifferences) && aiParsed.keyDifferences.length > 0
        ? aiParsed.keyDifferences.map(String)
        : scopedInStockProducts.map(
            (p) => `${p.name} (${p.sizeVolume || 'Standar'}) — ${formatRupiahSimple(p.storePrice)}`
          ),
    sizeAndPriceComparison:
      typeof aiParsed.sizeAndPriceComparison === 'string' && aiParsed.sizeAndPriceComparison.trim()
        ? aiParsed.sizeAndPriceComparison.trim()
        : scopedInStockProducts
            .map((p) => `${p.name}: ${p.sizeVolume || 'Standar'} (${formatRupiahSimple(p.storePrice)})`)
            .join(' | '),
    productBreakdowns,
    missingDataNotes: aiMissingNotes.length > 0 ? aiMissingNotes : autoMissingNotes,
    requiresHealthcareConsultation: requiresMedical,
    medicalConsultNotice:
      typeof aiParsed.medicalConsultNotice === 'string' && aiParsed.medicalConsultNotice.trim()
        ? aiParsed.medicalConsultNotice.trim()
        : requiresMedical
          ? 'Untuk kondisi alergi, pencernaan sensitif, ruam berat, atau pemilihan susu bayi sesuai kebutuhan medis, silakan berkonsultasi terlebih dahulu dengan dokter anak atau tenaga kesehatan.'
          : '',
  };

  setCached(comparisonCache, cacheKey, finalResult);
  return finalResult;
}

export interface StaffLookupInput {
  name: string;
  brand: string;
  variant?: string;
  categoryName: string;
  barcode?: string;
  storePrice?: number;
  primaryPhotoBase64?: string;
  primaryPhotoMime?: string;
  frontPackagingBase64?: string;
  frontPackagingMime?: string;
  backPackagingBase64?: string;
  backPackagingMime?: string;
}

export async function lookupProductInfoWithAI(
  input: StaffLookupInput
): Promise<AIStaffLookupResult> {
  const photoSignature = crypto
    .createHash('sha256')
    .update(
      `${input.primaryPhotoBase64 || ''}|${input.frontPackagingBase64 || ''}|${input.backPackagingBase64 || ''}`
    )
    .digest('hex')
    .slice(0, 24);

  const cacheKey = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        model: GEMINI_MODEL,
        name: input.name.trim().toLowerCase(),
        brand: input.brand.trim().toLowerCase(),
        variant: (input.variant || '').trim().toLowerCase(),
        categoryName: input.categoryName.trim().toLowerCase(),
        barcode: (input.barcode || '').trim(),
        storePrice: Number(input.storePrice) || 0,
        photoSignature,
      })
    )
    .digest('hex');

  const cached = getCached(staffLookupCache, cacheKey);
  if (cached) {
    return cached;
  }

  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [];

  if (input.primaryPhotoBase64 && input.primaryPhotoBase64.trim().length > 20) {
    parts.push({
      inlineData: {
        mimeType: input.primaryPhotoMime || 'image/jpeg',
        data: input.primaryPhotoBase64.trim(),
      },
    });
  }
  if (input.frontPackagingBase64 && input.frontPackagingBase64.trim().length > 20) {
    parts.push({
      inlineData: {
        mimeType: input.frontPackagingMime || 'image/jpeg',
        data: input.frontPackagingBase64.trim(),
      },
    });
  }
  if (input.backPackagingBase64 && input.backPackagingBase64.trim().length > 20) {
    parts.push({
      inlineData: {
        mimeType: input.backPackagingMime || 'image/jpeg',
        data: input.backPackagingBase64.trim(),
      },
    });
  }

  const priceContext =
    input.storePrice && input.storePrice > 0
      ? formatRupiahSimple(input.storePrice)
      : 'Belum diisi';

  const promptText = `Analisis informasi produk perlengkapan ibu/bayi berikut (termasuk teks pada foto kemasan jika tersedia):
- Nama produk: ${input.name.trim() || 'Belum diisi (baca dari foto kemasan jika ada)'}
- Merek: ${input.brand.trim() || 'Belum diisi (baca dari foto kemasan jika ada)'}
- Varian: ${(input.variant || '').trim() || 'Standar'}
- Kategori: ${input.categoryName}
- Barcode: ${(input.barcode || '').trim() || '-'}
- Harga toko: ${priceContext}

Aturan:
1. Gunakan Bahasa Indonesia yang jelas, ringkas, akurat untuk katalog toko perlengkapan bayi.
2. Jangan mengarang nomor BPOM atau sertifikat medis jika tidak terlihat jelas pada foto/input.
3. Klasifikasikan tier harga pasar ke GOLD (ekonomis), PLATINUM (menengah), atau PREMIUM (flagship).`;

  parts.push({ text: promptText });

  const aiParsed = await generateJsonWithRetry({
    model: GEMINI_MODEL,
    contents: { parts },
    config: {
      systemInstruction:
        'Anda adalah asisten pengisian katalog produk toko perlengkapan bayi di Indonesia. Kembalikan JSON terstruktur Bahasa Indonesia.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          brand: { type: Type.STRING },
          variant: { type: Type.STRING },
          categorySlug: { type: Type.STRING },
          sizeVolume: { type: Type.STRING },
          description: { type: Type.STRING },
          composition: { type: Type.STRING },
          specifications: { type: Type.STRING },
          benefits: { type: Type.STRING },
          usageInstructions: { type: Type.STRING },
          ageRecommendation: { type: Type.STRING },
          recommendedPriceTier: { type: Type.STRING },
          competitorPriceNote: { type: Type.STRING },
          missingFieldsNote: { type: Type.STRING },
        },
      },
    },
  });

  const fallbackSlug = mapCategoryNameToSlug(input.categoryName || '');
  const resolvedCategory = normalizeCategorySlug(aiParsed.categorySlug, fallbackSlug);

  const cleanField = (val: unknown, fb: string): string => {
    if (typeof val !== 'string') return fb;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : fb;
  };

  const finalResult: AIStaffLookupResult = {
    name: input.name.trim() || cleanField(aiParsed.name, `Produk ${input.categoryName}`),
    brand: input.brand.trim() || cleanField(aiParsed.brand, 'Merek Toko'),
    categorySlug: resolvedCategory,
    variant: (input.variant || '').trim() || cleanField(aiParsed.variant, 'Standar'),
    sizeVolume: cleanField(aiParsed.sizeVolume, 'Standar kemasan'),
    description: cleanField(
      aiParsed.description,
      `${input.name.trim() || 'Produk'} untuk perawatan dan kebutuhan harian bayi.`
    ),
    composition: cleanField(aiParsed.composition, 'Lihat komposisi pada label kemasan resmi.'),
    specifications: cleanField(
      aiParsed.specifications,
      `Kategori ${input.categoryName}, kemasan tersegel resmi.`
    ),
    benefits: cleanField(aiParsed.benefits, 'Mendukung kenyamanan dan kebutuhan harian bayi.'),
    usageInstructions: cleanField(
      aiParsed.usageInstructions,
      'Ikuti petunjuk penggunaan dan takaran pada kemasan produk.'
    ),
    ageRecommendation: cleanField(
      aiParsed.ageRecommendation,
      'Sesuaikan dengan rentang usia yang tertera pada kemasan.'
    ),
    officialPhotoUrl: '',
    verifiedSourceSummary: 'Terisi otomatis oleh Bantuan AI',
    recommendedPriceTier: normalizePriceTier(aiParsed.recommendedPriceTier),
    competitorPriceNote: cleanField(
      aiParsed.competitorPriceNote,
      'Perkiraan kelompok harga dibanding produk sejenis di kategori ini.'
    ),
    groundingUrls: [],
    missingFieldsNote: cleanField(
      aiParsed.missingFieldsNote,
      'Keterangan produk, anjuran usia, dan komposisi telah dilengkapi Bantuan AI. Mohon cek kembali sebelum menyimpan.'
    ),
  };

  setCached(staffLookupCache, cacheKey, finalResult);
  return finalResult;
}

export async function classifyProductTierWithAI(input: {
  name: string;
  brand: string;
  categoryName: string;
  sizeVolume?: string;
  storePrice: number;
}): Promise<{
  priceTier: PriceTier;
  recommendedPriceTier: PriceTier;
  competitorPriceNote: string;
}> {
  const cacheKey = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        model: GEMINI_MODEL,
        name: input.name.trim().toLowerCase(),
        brand: input.brand.trim().toLowerCase(),
        categoryName: input.categoryName.trim().toLowerCase(),
        sizeVolume: (input.sizeVolume || '').trim().toLowerCase(),
        storePrice: Number(input.storePrice) || 0,
      })
    )
    .digest('hex');

  const cached = getCached(tierCache, cacheKey);
  if (cached) {
    return cached;
  }

  const aiParsed = await generateJsonWithRetry({
    model: GEMINI_MODEL,
    contents: `Tentukan kelompok harga (GOLD, PLATINUM, atau PREMIUM) dibanding harga kompetitor sejenis di Indonesia untuk:
- Nama Produk: ${input.name}
- Merek: ${input.brand}
- Kategori: ${input.categoryName}
- Ukuran/Isi: ${input.sizeVolume || '-'}
- Harga Toko: ${input.storePrice > 0 ? formatRupiahSimple(input.storePrice) : 'Belum diisi'}

Aturan tier:
- GOLD: harga ekonomis / paling terjangkau dibanding kompetitor kategori ini
- PLATINUM: harga menengah
- PREMIUM: harga tinggi / kelas atas`,
    config: {
      systemInstruction:
        'Anda adalah analis harga produk perlengkapan bayi di Indonesia. Balas dengan JSON terstruktur Bahasa Indonesia.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          priceTier: { type: Type.STRING },
          competitorPriceNote: { type: Type.STRING },
        },
      },
    },
  });

  const tier = normalizePriceTier(aiParsed.priceTier);
  const finalResult = {
    priceTier: tier,
    recommendedPriceTier: tier,
    competitorPriceNote:
      typeof aiParsed.competitorPriceNote === 'string' && aiParsed.competitorPriceNote.trim()
        ? aiParsed.competitorPriceNote.trim()
        : `Kelompok ${tier} ditetapkan berdasarkan perbandingan kategori ${input.categoryName}.`,
  };

  setCached(tierCache, cacheKey, finalResult);
  return finalResult;
}
