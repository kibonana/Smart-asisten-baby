import crypto from 'crypto';
import type {
  AIComparisonResult,
  AIStaffLookupResult,
  CategorySlug,
  PriceTier,
  ProductRecord,
} from '../src/types.ts';

const DEFAULT_CLOUDFLARE_MODEL = '@cf/meta/llama-3.1-8b-instruct';
const DEFAULT_CLOUDFLARE_VISION_MODEL = '@cf/meta/llama-3.2-11b-vision-instruct';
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
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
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

function getCached<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    map.delete(key);
    return null;
  }
  // Refresh LRU order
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

function getCloudflareConfig(): {
  configured: boolean;
  accountId: string;
  apiToken: string;
  model: string;
} {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const rawModel = (process.env.CLOUDFLARE_AI_MODEL || '').trim();
  const model = rawModel || DEFAULT_CLOUDFLARE_MODEL;

  const isValidAccount = /^[a-zA-Z0-9_-]{8,128}$/.test(accountId);
  const isValidToken = apiToken.length >= 12 && !apiToken.startsWith('MY_');
  const isValidModel = /^[@a-zA-Z0-9._/-]{3,120}$/.test(model) && !model.includes('..');

  return {
    configured: isValidAccount && isValidToken && isValidModel,
    accountId,
    apiToken,
    model: isValidModel ? model : DEFAULT_CLOUDFLARE_MODEL,
  };
}

function normalizePriceTier(raw: unknown): PriceTier {
  const up = String(raw || '').trim().toUpperCase();
  if (up === 'GOLD' || up === 'PLATINUM' || up === 'PREMIUM') {
    return up;
  }
  return 'PLATINUM';
}

function extractJsonObject(rawText: unknown): Record<string, any> | null {
  if (rawText && typeof rawText === 'object' && !Array.isArray(rawText)) {
    return rawText as Record<string, any>;
  }
  if (typeof rawText !== 'string') return null;

  const trimmed = rawText.trim();
  if (!trimmed) return null;

  // 1. Direct JSON parse
  try {
    const direct = JSON.parse(trimmed);
    if (direct && typeof direct === 'object') return direct as Record<string, any>;
  } catch {
    // continue to fenced/substring extraction
  }

  // 2. Strip markdown code fences if present
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    try {
      const inner = JSON.parse(fenceMatch[1].trim());
      if (inner && typeof inner === 'object') return inner as Record<string, any>;
    } catch {
      // continue
    }
  }

  // 3. Extract outermost {...} JSON object
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const candidate = trimmed.slice(firstBrace, lastBrace + 1);
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object') return parsed as Record<string, any>;
    } catch {
      return null;
    }
  }

  return null;
}

function extractCloudflareErrorDetail(status: number, rawBody: string): string {
  const trimmed = (rawBody || '').trim();
  let message = '';
  if (trimmed) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed?.errors) && parsed.errors.length > 0) {
        const firstErr = parsed.errors[0];
        message = String(firstErr?.message || JSON.stringify(firstErr));
      } else if (parsed?.error) {
        message = String(parsed.error);
      } else if (Array.isArray(parsed?.messages) && parsed.messages.length > 0) {
        message = String(parsed.messages[0]);
      }
    } catch {
      message = trimmed.slice(0, 220);
    }
  }
  const cleanMsg = message.replace(/\s+/g, ' ').trim().slice(0, 220);
  if (status > 0 && cleanMsg) return `HTTP ${status}: ${cleanMsg}`;
  if (status > 0) return `HTTP ${status}`;
  return cleanMsg || 'Koneksi ke Cloudflare Workers AI gagal.';
}

function formatCloudflareUserError(rawError: string): string {
  const detail = (rawError || '').trim();
  if (/401|403|Authentication|Unauthorized|Forbidden|Invalid access token/i.test(detail)) {
    return `Autentikasi Cloudflare Workers AI gagal (${detail}). Periksa CLOUDFLARE_ACCOUNT_ID dan CLOUDFLARE_API_TOKEN.`;
  }
  if (/429|rate limit|too many requests|quota/i.test(detail)) {
    return `Layanan Cloudflare Workers AI sedang sibuk / batas kuota tercapai (${detail}). Silakan coba lagi dalam beberapa detik.`;
  }
  if (/500|502|503|504|overloaded|unavailable|internal server error/i.test(detail)) {
    return `Server Cloudflare Workers AI sedang sibuk/bermasalah sementara (${detail}). Silakan coba lagi dalam beberapa detik.`;
  }
  if (/timeout|timed out|abort/i.test(detail)) {
    return `Permintaan ke layanan Cloudflare Workers AI melebihi batas waktu (${detail}). Silakan coba lagi.`;
  }
  if (/fetch failed|ECONNREFUSED|ENOTFOUND|network/i.test(detail)) {
    return `Koneksi ke server Cloudflare Workers AI gagal (${detail}). Silakan coba lagi.`;
  }
  return `Layanan Cloudflare Workers AI sedang bermasalah (${detail}).`;
}

async function callCloudflareWorkersAIWithMeta(
  systemPrompt: string,
  userPrompt: string,
  timeoutMs = 7000
): Promise<{ parsed: Record<string, any> | null; errorMessage?: string }> {
  const cfg = getCloudflareConfig();
  if (!cfg.configured) {
    return {
      parsed: null,
      errorMessage:
        'CLOUDFLARE_ACCOUNT_ID atau CLOUDFLARE_API_TOKEN belum terpasang atau tidak valid di environment variables server.',
    };
  }

  // Model path segments are validated (starts with @cf/...); keep '/' intact per Cloudflare API URL
  const encodedModelPath = cfg.model
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfg.accountId)}/ai/run/${encodedModelPath}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.2,
        max_tokens: 1600,
      }),
      signal: controller.signal,
    });

    const rawText = await res.text();
    if (!res.ok) {
      return {
        parsed: null,
        errorMessage: extractCloudflareErrorDetail(res.status, rawText),
      };
    }

    let payload: {
      success?: boolean;
      errors?: Array<{ message?: string }>;
      result?: { response?: unknown };
    };
    try {
      payload = JSON.parse(rawText);
    } catch {
      return {
        parsed: null,
        errorMessage: 'Respons dari Cloudflare Workers AI bukan JSON yang valid.',
      };
    }

    if (!payload?.success || payload.result?.response === undefined) {
      return {
        parsed: null,
        errorMessage: extractCloudflareErrorDetail(res.status, rawText),
      };
    }

    const parsed = extractJsonObject(payload.result.response);
    if (!parsed) {
      return {
        parsed: null,
        errorMessage: 'Format jawaban AI belum sesuai struktur produk yang diharapkan.',
      };
    }
    return { parsed };
  } catch (err: any) {
    const isAbort = err?.name === 'AbortError' || /abort/i.test(String(err?.message || ''));
    return {
      parsed: null,
      errorMessage: isAbort
        ? 'Request timeout ke Cloudflare Workers AI'
        : String(err?.message || err || 'Gagal menghubungi Cloudflare Workers AI'),
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function callCloudflareWorkersAI(
  systemPrompt: string,
  userPrompt: string
): Promise<Record<string, any> | null> {
  const outcome = await callCloudflareWorkersAIWithMeta(systemPrompt, userPrompt, 4500);
  return outcome.parsed;
}

async function callCloudflareVisionAI(
  input: StaffLookupInput
): Promise<{ parsed: Record<string, any> | null; errorMessage?: string }> {
  const cfg = getCloudflareConfig();
  if (!cfg.configured) {
    return {
      parsed: null,
      errorMessage:
        'CLOUDFLARE_ACCOUNT_ID atau CLOUDFLARE_API_TOKEN belum terpasang atau tidak valid di environment variables server.',
    };
  }

  const photoBase64 =
    (input.primaryPhotoBase64 && input.primaryPhotoBase64.trim().length > 20
      ? input.primaryPhotoBase64.trim()
      : '') ||
    (input.frontPackagingBase64 && input.frontPackagingBase64.trim().length > 20
      ? input.frontPackagingBase64.trim()
      : '') ||
    (input.backPackagingBase64 && input.backPackagingBase64.trim().length > 20
      ? input.backPackagingBase64.trim()
      : '');
  if (!photoBase64) {
    return { parsed: null, errorMessage: 'Foto produk belum tersedia untuk dianalisis.' };
  }

  const mime =
    input.primaryPhotoMime || input.frontPackagingMime || input.backPackagingMime || 'image/jpeg';
  const dataUri = `data:${mime};base64,${photoBase64}`;

  const rawVisionEnv = (process.env.CLOUDFLARE_VISION_MODEL || '').trim();
  const visionModel =
    /^[@a-zA-Z0-9._/-]{3,120}$/.test(rawVisionEnv) && !rawVisionEnv.includes('..')
      ? rawVisionEnv
      : DEFAULT_CLOUDFLARE_VISION_MODEL;

  const runCfModel = async (modelId: string, bodyObj: unknown, timeoutMs = 15000) => {
    const encodedModelPath = modelId
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfg.accountId)}/ai/run/${encodedModelPath}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(bodyObj),
        signal: controller.signal,
      });
      const text = await res.text();
      if (!res.ok) {
        return { ok: false, status: res.status, text };
      }
      const payload = JSON.parse(text);
      return { ok: Boolean(payload?.success), status: res.status, result: payload?.result, text };
    } catch (e: any) {
      const isAbort = e?.name === 'AbortError' || /abort/i.test(String(e?.message || ''));
      return {
        ok: false,
        status: 0,
        text: isAbort ? 'Request timeout ke Cloudflare Workers AI Vision' : String(e?.message || e),
      };
    } finally {
      clearTimeout(timer);
    }
  };

  const prompt = `Analisis foto produk bayi/ibu di Indonesia ini sesuai kemasan yang terlihat.
Data tambahan: Nama="${input.name || '-'}", Brand="${input.brand || '-'}", Kategori="${input.categoryName || '-'}", Varian="${input.variant || '-'}".
Jangan mengarang nomor BPOM atau angka fiktif. Balas HANYA 1 objek JSON valid Bahasa Indonesia dengan 6 kunci berikut:
{"description":"keterangan ringkas produk (8-16 kata)","composition":"daftar bahan-bahan / komposisi / material utama produk","ageRecommendation":"anjuran pemakaian usia (contoh 0-6 bulan / 1-3 tahun)","specifications":"jenis & ukuran kemasan nyata / info bebas BPA","benefits":"manfaat utama produk","usageInstructions":"cara pakai atau penyajian singkat"}`;

  const buildVisionPayload = () => ({
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: dataUri } },
        ],
      },
    ],
    temperature: 0.15,
    max_tokens: 400,
  });

  // Cloudflare Vision Model (15s timeout, concise 400-token output for speed)
  let r1 = await runCfModel(visionModel, buildVisionPayload(), 15000);

  // Auto-accept Meta Llama 3.2 license prompt if required on first use
  if (!r1.ok && /agree|license|5016/i.test(r1.text || '')) {
    await runCfModel(visionModel, { prompt: 'agree' }, 4000);
    r1 = await runCfModel(visionModel, buildVisionPayload(), 15000);
  }

  if (!r1.ok || r1.result?.response === undefined) {
    return {
      parsed: null,
      errorMessage: extractCloudflareErrorDetail(r1.status, r1.text),
    };
  }

  const rawVisionText =
    typeof r1.result.response === 'string'
      ? r1.result.response.trim()
      : JSON.stringify(r1.result.response);

  const directParsed = extractJsonObject(rawVisionText);
  if (directParsed) {
    return { parsed: directParsed };
  }

  // If Vision model returned Markdown/prose description instead of raw JSON, structure its real output via Cloudflare text model
  if (rawVisionText.length > 10) {
    const structured = await callCloudflareWorkersAIWithMeta(
      'Ekstrak dan ubah deskripsi produk bayi berikut menjadi HANYA 1 objek JSON valid Bahasa Indonesia tanpa markdown. Jangan mengarang nomor BPOM.',
      `Hasil pembacaan foto kemasan:
"""
${rawVisionText.slice(0, 1500)}
"""
Konteks toko: Kategori="${input.categoryName || '-'}", Nama="${input.name || '-'}", Brand="${input.brand || '-'}".
Kembalikan JSON dengan kunci persis:
{"description":"...","composition":"...","ageRecommendation":"...","specifications":"...","benefits":"...","usageInstructions":"..."}`,
      6000
    );
    if (structured.parsed) {
      return { parsed: structured.parsed };
    }

    const cleanLine = rawVisionText.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
    return {
      parsed: {
        description: cleanLine.slice(0, 180),
      },
    };
  }

  return {
    parsed: null,
    errorMessage: 'Model AI gambar tidak mengembalikan keterangan dari foto produk.',
  };
}

function normalizeCategorySlug(raw: unknown, fallbackSlug?: CategorySlug): CategorySlug {
  const val = String(raw || '').trim().toLowerCase() as CategorySlug;
  if (VALID_CATEGORY_SLUGS.includes(val)) {
    return val;
  }
  if (val.includes('susu') && !val.includes('botol')) return 'susu-bayi';
  if (val.includes('popok') || val.includes('diaper') || val.includes('celana')) return 'popok';
  if (val.includes('skin') || val.includes('sabun') || val.includes('lotion') || val.includes('bedak') || val.includes('minyak')) return 'skincare-bayi';
  if (val.includes('botol')) return 'botol-susu';
  if (val.includes('dot') || val.includes('teat') || val.includes('empeng')) return 'dot-bayi';
  if (val.includes('makan') || val.includes('sendok') || val.includes('mangkuk') || val.includes('mpasi')) return 'perlengkapan-makan';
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
  if (val.includes('ibu') || val.includes('asi') || val.includes('pompa') || val.includes('gendong')) return 'perlengkapan-ibu-bayi';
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



// --- RULE-BASED FALLBACK HELPERS ---

function parseNumericUnitVolume(sizeVolume: string): { amount: number; unit: string } | null {
  const match = sizeVolume.toLowerCase().match(/(\d+(?:[.,]\d+)?)\s*(ml|l|g|gr|gram|kg|pcs|lembar|pack)/);
  if (!match) return null;
  let val = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(val) || val <= 0) return null;
  let unit = match[2];
  if (unit === 'l') {
    val *= 1000;
    unit = 'ml';
  } else if (unit === 'kg') {
    val *= 1000;
    unit = 'g';
  } else if (unit === 'gr' || unit === 'gram') {
    unit = 'g';
  }
  return { amount: val, unit };
}

function formatRupiahSimple(n: number): string {
  return `Rp ${Math.round(n).toLocaleString('id-ID')}`;
}

function classifyTierByCategoryBenchmark(
  categoryHint: string,
  storePrice: number
): { tier: PriceTier; note: string } {
  const cat = categoryHint.toLowerCase();
  let goldMax = 65000;
  let platinumMax = 140000;

  if (cat.includes('susu')) {
    goldMax = 95000;
    platinumMax = 195000;
  } else if (cat.includes('popok') || cat.includes('diaper')) {
    goldMax = 55000;
    platinumMax = 105000;
  } else if (cat.includes('skincare') || cat.includes('kulit')) {
    goldMax = 45000;
    platinumMax = 95000;
  } else if (cat.includes('botol')) {
    goldMax = 50000;
    platinumMax = 120000;
  } else if (cat.includes('dot')) {
    goldMax = 35000;
    platinumMax = 75000;
  } else if (cat.includes('makan')) {
    goldMax = 60000;
    platinumMax = 135000;
  } else if (cat.includes('jalan') || cat.includes('stroller') || cat.includes('bepergian')) {
    goldMax = 450000;
    platinumMax = 1200000;
  } else if (cat.includes('ibu')) {
    goldMax = 90000;
    platinumMax = 190000;
  }

  if (storePrice <= 0) {
    return {
      tier: 'PLATINUM',
      note: 'Tier menengah (Platinum) ditetapkan otomatis karena harga jual toko belum diisi.',
    };
  }

  if (storePrice <= goldMax) {
    return {
      tier: 'GOLD',
      note: `Harga ${formatRupiahSimple(storePrice)} berada pada rentang ekonomis (Gold, <= ${formatRupiahSimple(goldMax)}) dibanding rata-rata kompetitor kategori ini.`,
    };
  }
  if (storePrice <= platinumMax) {
    return {
      tier: 'PLATINUM',
      note: `Harga ${formatRupiahSimple(storePrice)} berada pada rentang menengah (Platinum, ${formatRupiahSimple(goldMax + 1)}–${formatRupiahSimple(platinumMax)}) dibanding kompetitor kategori ini.`,
    };
  }
  return {
    tier: 'PREMIUM',
    note: `Harga ${formatRupiahSimple(storePrice)} berada pada segmen kelas atas/terlengkap (Premium, > ${formatRupiahSimple(platinumMax)}) dibanding kompetitor kategori ini.`,
  };
}

function buildRuleBasedComparison(
  products: ProductRecord[],
  priorities: string[],
  customNeed: string
): AIComparisonResult {
  const normalizedNeed = customNeed.toLowerCase();
  const normalizedPriorities = priorities.map((p) => p.toLowerCase());
  const priorityText = [...normalizedPriorities, normalizedNeed].join(' ');

  const minPrice = Math.min(...products.map((p) => p.storePrice || 0));
  const maxPrice = Math.max(...products.map((p) => p.storePrice || 0));

  const wantsBudget =
    priorityText.includes('harga') ||
    priorityText.includes('murah') ||
    priorityText.includes('hemat') ||
    priorityText.includes('ekonomis') ||
    priorityText.includes('terjangkau');
  const wantsQuality =
    priorityText.includes('kualitas') ||
    priorityText.includes('bahan') ||
    priorityText.includes('aman') ||
    priorityText.includes('premium') ||
    priorityText.includes('terlengkap');
  const wantsAntiColic =
    priorityText.includes('kolik') ||
    priorityText.includes('kembung') ||
    priorityText.includes('gas') ||
    priorityText.includes('pencernaan');
  const wantsEasyClean =
    priorityText.includes('bersih') ||
    priorityText.includes('praktis') ||
    priorityText.includes('mudah');
  const wantsSensitive =
    priorityText.includes('sensitif') ||
    priorityText.includes('ruam') ||
    priorityText.includes('alergi') ||
    priorityText.includes('eksim') ||
    priorityText.includes('newborn') ||
    priorityText.includes('baru lahir');

  const isFormulaOrMedical =
    products.some((p) => p.categorySlug === 'susu-bayi') ||
    /alergi|sakit|diare|ruam|eksim|demam|kembung|kolik|dokter|medis|resep|muntah/.test(
      normalizedNeed
    );

  const missingDataNotes: string[] = [];
  for (const p of products) {
    const missing: string[] = [];
    if (!p.composition?.trim()) missing.push('komposisi');
    if (!p.specifications?.trim()) missing.push('spesifikasi');
    if (!p.benefits?.trim()) missing.push('manfaat');
    if (!p.usageInstructions?.trim()) missing.push('petunjuk penggunaan');
    if (missing.length > 0) {
      missingDataNotes.push(
        `Pada ${p.name}, informasi ${missing.join(', ')} belum tersedia lengkap di data toko.`
      );
    }
  }

  const scored = products.map((p) => {
    let score = 0;
    const haystack = `${p.name} ${p.variant} ${p.description} ${p.composition} ${p.specifications} ${p.benefits} ${p.ageRecommendation}`.toLowerCase();

    // Stock availability
    if (p.stockQty > 0) score += 20;
    else score -= 35;

    // Price scoring
    const priceSpan = Math.max(1, maxPrice - minPrice);
    const priceRatioFromMin = (p.storePrice - minPrice) / priceSpan; // 0 = cheapest, 1 = priciest
    if (wantsBudget) {
      score += (1 - priceRatioFromMin) * 40;
    } else if (wantsQuality) {
      score += 12;
      if (haystack.includes('bpa') || haystack.includes('bpom') || haystack.includes('silikon') || haystack.includes('organik')) {
        score += 15;
      }
    } else {
      // Balanced value preference (Platinum / Gold value)
      score += (1 - priceRatioFromMin) * 15;
    }

    // Economic unit size comparison
    const vol = parseNumericUnitVolume(p.sizeVolume || '');
    if (vol && p.storePrice > 0 && (wantsBudget || priorityText.includes('ukuran'))) {
      const pricePerUnit = p.storePrice / vol.amount;
      score += Math.max(0, 15 - pricePerUnit * 0.02);
    }

    if (wantsAntiColic && /kolik|colic|katup|ventilasi|probiotik|prebiotik|serat|lembut/.test(haystack)) {
      score += 30;
    }
    if (wantsEasyClean && /lebar|wide|mudah|lepas|silikon|ringkas/.test(haystack)) {
      score += 22;
    }
    if (wantsSensitive && /sensitif|hypoallergenic|bebas|lembut|ceramide|soya|hidrolisat|newborn|0/.test(haystack)) {
      score += 28;
    }

    // Documentation completeness bonus
    if (p.composition?.trim()) score += 5;
    if (p.benefits?.trim()) score += 5;
    if (p.specifications?.trim()) score += 4;

    return { product: p, score };
  });

  scored.sort((a, b) => b.score - a.score || a.product.storePrice - b.product.storePrice);
  const winner = scored[0].product;

  const reasonParts: string[] = [];
  if (wantsBudget) {
    reasonParts.push(
      `menawarkan harga toko paling sesuai untuk prioritas hemat (${formatRupiahSimple(winner.storePrice)})`
    );
  } else if (wantsAntiColic) {
    reasonParts.push('lebih mendukung kenyamanan pencernaan / anti-kolik sesuai kebutuhan yang dipilih');
  } else if (wantsSensitive) {
    reasonParts.push('karakteristik komposisi dan spesifikasinya lebih ramah untuk kondisi sensitif/usia awal');
  } else if (wantsQuality) {
    reasonParts.push('memiliki kelengkapan spesifikasi, bahan, dan manfaat yang paling menonjol');
  } else {
    reasonParts.push(
      `memberikan keseimbangan terbaik antara harga (${formatRupiahSimple(winner.storePrice)}), ukuran (${winner.sizeVolume || 'standar'}), dan kelengkapan manfaat`
    );
  }
  if (winner.stockQty > 0) {
    reasonParts.push(`serta stok toko saat ini tersedia (${winner.stockQty} unit)`);
  }

  const keyDifferences: string[] = [
    `Rentang harga di toko mulai dari ${formatRupiahSimple(minPrice)} hingga ${formatRupiahSimple(maxPrice)} (selisih ${formatRupiahSimple(maxPrice - minPrice)}).`,
    ...products.map((p) => {
      const tier = p.aiPriceTier ?? p.priceTier ?? 'PLATINUM';
      const highlight = p.benefits?.trim() || p.description?.trim() || 'Informasi manfaat standar';
      return `${p.name} (${p.sizeVolume || '-'}, ${formatRupiahSimple(p.storePrice)}, kelompok ${tier}): ${highlight}`;
    }),
  ];

  const sizeAndPriceComparison = products
    .map((p) => `${p.name}: ${p.sizeVolume || 'ukuran standar'} seharga ${formatRupiahSimple(p.storePrice)}`)
    .join(' | ');

  const productBreakdowns = products.map((p) => {
    const pros: string[] = [];
    if (p.storePrice === minPrice && minPrice < maxPrice) {
      pros.push(`Harga paling ekonomis (${formatRupiahSimple(p.storePrice)})`);
    }
    if (p.benefits?.trim()) {
      pros.push(p.benefits.trim());
    } else if (p.description?.trim()) {
      pros.push(p.description.trim());
    }
    if (p.stockQty > 0) {
      pros.push(`Stok tersedia di toko (${p.stockQty})`);
    }
    if (pros.length === 0) {
      pros.push('Informasi keunggulan belum tersedia lengkap di data toko');
    }

    const consOrLimitations: string[] = [];
    if (p.stockQty <= 0) {
      consOrLimitations.push('Stok di toko saat ini kosong');
    }
    if (p.storePrice === maxPrice && maxPrice > minPrice) {
      consOrLimitations.push(
        `Harga lebih tinggi ${formatRupiahSimple(maxPrice - minPrice)} dibanding pilihan termurah`
      );
    }
    if (!p.composition?.trim()) {
      consOrLimitations.push('Detail komposisi belum tersedia di data toko');
    }
    if (consOrLimitations.length === 0) {
      consOrLimitations.push('Sesuaikan dengan usia dan sensitivitas masing-masing bayi');
    }

    const compOrSpec = [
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
      sizeVolume: p.sizeVolume || 'Standar',
      compositionOrSpecs: compOrSpec || 'Informasi komposisi/spesifikasi belum tersedia di data toko.',
      pros,
      consOrLimitations,
      suitabilityScoreNote:
        p.id === winner.id
          ? 'Paling direkomendasikan berdasarkan kecocokan harga, stok, dan prioritas Anda.'
          : p.stockQty <= 0
            ? 'Alternatif pembanding (stok toko sedang habis).'
            : 'Alternatif baik jika mempertimbangkan varian, ukuran, atau merek lain.',
    };
  });

  return {
    summaryHeadline: `${winner.name} (${winner.brand}) menjadi pilihan paling sesuai untuk kebutuhan Anda`,
    recommendedProductId: winner.id,
    recommendedProductName: winner.name,
    recommendationReason: `${winner.name} direkomendasikan karena ${reasonParts.join(' ')}.`,
    keyDifferences,
    sizeAndPriceComparison,
    productBreakdowns,
    missingDataNotes,
    requiresHealthcareConsultation: isFormulaOrMedical,
    medicalConsultNotice: isFormulaOrMedical
      ? 'Untuk kondisi alergi, pencernaan sensitif, ruam berat, atau pemilihan susu bayi sesuai kebutuhan medis, silakan berkonsultasi terlebih dahulu dengan dokter anak atau tenaga kesehatan.'
      : '',
  };
}

function buildRuleBasedStaffLookup(input: StaffLookupInput): AIStaffLookupResult {
  const cat = input.categoryName.toLowerCase();
  const displayName = input.name.trim() || `Produk ${input.categoryName}`;
  const displayBrand = input.brand.trim() || 'Merek Toko';
  const displayVariant = input.variant?.trim() || 'Standar';
  const price = Number(input.storePrice) || 0;
  const tierInfo = classifyTierByCategoryBenchmark(input.categoryName, price);

  let sizeVolume = 'Standar kemasan';
  let composition = 'Sesuai komposisi resmi yang tertera pada kemasan produk.';
  let specifications = `Kategori ${input.categoryName}, kemasan tersegel resmi dan aman untuk bayi.`;
  let benefits = `Membantu memenuhi kebutuhan harian ${input.categoryName.toLowerCase()} buah hati dengan praktis.`;
  let usageInstructions = 'Ikuti takaran, aturan pakai, dan petunjuk penyimpanan pada label kemasan.';
  let ageRecommendation = 'Sesuaikan dengan rentang usia yang tertera pada kemasan.';

  if (cat.includes('susu')) {
    sizeVolume = '400 g / 800 g';
    composition = 'Protein susu, karbohidrat, lemak nabati, vitamin, mineral, DHA, dan prebiotik (periksa label kemasan).';
    specifications = 'Susu formula/pertumbuhan bayi dalam kemasan box/kaleng higienis berizin edar BPOM.';
    benefits = 'Mendukung pemenuhan nutrisi harian serta pertumbuhan optimal sesuai tahapan usia si kecil.';
    usageInstructions = 'Cuci tangan hingga bersih, sterilisasi botol, larutkan bubuk susu dengan air matang hangat sesuai takaran kemasan.';
    ageRecommendation = 'Sesuai tahap usia pada label (0–6 bulan, 6–12 bulan, atau 1–3 tahun).';
  } else if (cat.includes('popok') || cat.includes('diaper')) {
    sizeVolume = 'Isi per pack (sesuai label)';
    composition = 'Lapisan non-woven lembut, pulp penyerap berpori, dan bahan sirkulasi udara bebas pewangi keras.';
    specifications = 'Popok sekali pakai berdaya serap tinggi dengan karet pinggang elastis dan pelindung bocor samping.';
    benefits = 'Menjaga kulit bayi tetap kering lebih lama, mengurangi kelembapan berlebih, dan nyaman bergerak.';
    usageInstructions = 'Pasang pas di pinggang bayi, periksa kerutan pelindung paha, dan ganti setiap 3–4 jam atau saat penuh.';
    ageRecommendation = 'Sesuaikan ukuran (NB/S/M/L/XL/XXL) dengan berat badan bayi.';
  } else if (cat.includes('skincare') || cat.includes('kulit')) {
    sizeVolume = '100 ml / 200 ml';
    composition = 'Formula lembut pH seimbang, pelembap alami, bebas paraben dan alkohol keras (cek kemasan resmi).';
    specifications = 'Kemasan botol/tube higienis teruji dermatologis untuk kulit sensitif bayi.';
    benefits = 'Membersihkan, melembapkan, dan menjaga kelembutan lapisan pelindung kulit bayi.';
    usageInstructions = 'Aplikasikan secukupnya secara lembut pada kulit bayi yang bersih; hentikan pemakaian bila terjadi iritasi.';
    ageRecommendation = 'Aman digunakan sejak bayi baru lahir (0+ bulan) sesuai petunjuk kemasan.';
  } else if (cat.includes('botol') || cat.includes('dot')) {
    sizeVolume = '120 ml / 150 ml / 240 ml';
    composition = 'Material PP / PPSU food-grade bebas BPA dengan dot silikon lembut.';
    specifications = 'Tahan suhu sterilisasi, desain ergonomis, dan mendukung aliran susu yang nyaman.';
    benefits = 'Membantu proses menyusui lebih nyaman dan mengurangi risiko bayi tersedak atau masuk angin.';
    usageInstructions = 'Cuci bersih dengan sabun khusus botol bayi dan sterilkan sebelum serta sesudah digunakan.';
    ageRecommendation = '0+ bulan (sesuaikan ukuran lubang dot dengan usia bayi).';
  } else if (cat.includes('makan')) {
    sizeVolume = '1 set perlengkapan makan';
    composition = 'Material food-grade bebas BPA, silikon lembut, atau PP aman untuk makanan MPASI.';
    specifications = 'Tahan panas hangat, ujung tumpul ramah gusi bayi, dan mudah dicuci.';
    benefits = 'Membantu bayi belajar makan mandiri dengan lebih aman dan higienis.';
    usageInstructions = 'Cuci bersih sebelum pemakaian pertama dan simpan di tempat kering tertutup.';
    ageRecommendation = 'Mulai 6+ bulan (masa MPASI).';
  } else if (cat.includes('ibu')) {
    sizeVolume = '1 unit / kemasan standar';
    composition = 'Material aman food-grade / kain lembut bebas bahan berbahaya sesuai fungsi produk.';
    specifications = 'Dirancang praktis untuk menunjang kenyamanan ibu menyusui dan perawatan bayi.';
    benefits = 'Memudahkan aktivitas perawatan ibu dan bayi sehari-hari di rumah maupun saat bepergian.';
    usageInstructions = 'Gunakan dan bersihkan secara berkala mengikuti buku petunjuk di dalam kemasan.';
    ageRecommendation = 'Untuk ibu dan bayi (sesuai petunjuk kemasan).';
  }

  return {
    name: displayName,
    brand: displayBrand,
    variant: displayVariant,
    sizeVolume,
    description: `${displayName} dari ${displayBrand} adalah produk ${input.categoryName.toLowerCase()} untuk mendukung kenyamanan dan perawatan harian buah hati.`,
    composition,
    specifications,
    benefits,
    usageInstructions,
    ageRecommendation,
    officialPhotoUrl: '',
    verifiedSourceSummary: 'Panduan standar kemasan produk bayi (Mode cadangan otomatis)',
    recommendedPriceTier: tierInfo.tier,
    competitorPriceNote: tierInfo.note,
    groundingUrls: [],
    missingFieldsNote:
      'Data diisi otomatis oleh sistem cadangan. Mohon cocokan ukuran isi, komposisi, dan petunjuk dengan label kemasan fisik sebelum menyimpan.',
  };
}

// --- PUBLIC EXPORTED AI FUNCTIONS ---

export async function compareProductsWithAI(
  products: ProductRecord[],
  priorities: string[],
  customNeed: string
): Promise<AIComparisonResult> {
  const cfg = getCloudflareConfig();
  const compactAiText = (val: string | undefined | null, maxLen = 220): string => {
    const clean = String(val || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return 'Informasi belum tersedia';
    return clean.length <= maxLen ? clean : `${clean.slice(0, maxLen - 1).trimEnd()}…`;
  };

  const scopedInStockProducts = products
    .filter((p) => p.isActive !== false && (Number(p.stockQty) || 0) > 0)
    .slice(0, 10);

  const verifiedFacts = scopedInStockProducts.map((p) => ({
    productId: p.id,
    store_id: p.store_id ?? p.storeId,
    categorySlug: p.categorySlug,
    name: compactAiText(p.name, 100),
    brand: compactAiText(p.brand, 60),
    variant: compactAiText(p.variant, 60),
    sizeVolume: compactAiText(p.sizeVolume, 40),
    storePrice: p.storePrice,
    priceTier: p.aiPriceTier ?? p.priceTier ?? 'N/A',
    stockQty: p.stockQty,
    description: compactAiText(p.description),
    composition: compactAiText(p.composition),
    specifications: compactAiText(p.specifications),
    benefits: compactAiText(p.benefits),
    usageInstructions: compactAiText(p.usageInstructions),
    ageRecommendation: compactAiText(p.ageRecommendation, 80),
    verifiedSource: compactAiText(p.verifiedSource || 'Data toko', 80),
  }));

  // Deterministic cache key for identical product combinations + priorities + need + model
  const cachePayload = {
    model: cfg.model,
    configured: cfg.configured,
    products: [...verifiedFacts].sort((a, b) => a.productId - b.productId),
    priorities: [...priorities].map((p) => p.trim().toLowerCase()).sort(),
    customNeed: customNeed.trim().toLowerCase(),
  };
  const cacheKey = crypto.createHash('sha256').update(JSON.stringify(cachePayload)).digest('hex');

  const cached = getCached(comparisonCache, cacheKey);
  if (cached) {
    return cached;
  }

  if (!cfg.configured) {
    throw new Error(
      'Layanan Cloudflare Workers AI belum dikonfigurasi. Pastikan CLOUDFLARE_ACCOUNT_ID dan CLOUDFLARE_API_TOKEN sudah terpasang di environment variables server.'
    );
  }

  const systemPrompt = `Anda adalah Asisten Belanja Digital "Smart Baby Assistant" untuk toko perlengkapan bayi di Indonesia.
Balas HANYA dengan satu objek JSON valid tanpa teks tambahan atau markdown.
Gunakan HANYA data produk terverifikasi yang diberikan pengguna. Jangan mengarang komposisi, sertifikasi, ukuran, atau klaim yang tidak tertulis.
Gunakan bahasa Indonesia yang sederhana, jujur, ramah, dan mudah dipahami orang tua.
Jangan otomatis memilih produk termahal; pilih yang paling cocok dengan prioritas konsumen.`;

  const userPrompt = `Bandingkan produk berikut untuk kebutuhan konsumen:
- Prioritas: ${priorities.length > 0 ? priorities.join(', ') : 'Keseimbangan terbaik harga & manfaat'}
- Kebutuhan tambahan: ${customNeed.trim() || 'Tidak ada catatan tambahan'}

Data Produk Terverifikasi:
${JSON.stringify(verifiedFacts, null, 2)}

Kembalikan JSON persis dengan struktur kunci berikut:
{
  "summaryHeadline": "string ringkas 1 kalimat",
  "recommendedProductId": number (harus salah satu productId di atas),
  "recommendedProductName": "string nama produk terpilih",
  "recommendationReason": "string penjelasan jelas mengapa produk tersebut paling cocok",
  "keyDifferences": ["string perbedaan 1", "string perbedaan 2"],
  "sizeAndPriceComparison": "string perbandingan ukuran & harga",
  "productBreakdowns": [
    {
      "productId": number,
      "productName": "string",
      "brand": "string",
      "storePrice": number,
      "sizeVolume": "string",
      "compositionOrSpecs": "string",
      "pros": ["string keunggulan"],
      "consOrLimitations": ["string kekurangan/keterbatasan"],
      "suitabilityScoreNote": "string kecocokan"
    }
  ],
  "missingDataNotes": ["string informasi yang belum tersedia bila ada"],
  "medicalConsultNotice": "string imbauan konsultasi dokter bila relevan (alergi/medis/susu)",
  "requiresHealthcareConsultation": boolean
}`;

  const cfOutcome = await callCloudflareWorkersAIWithMeta(systemPrompt, userPrompt, 12000);
  const aiParsed = cfOutcome.parsed;

  if (
    !aiParsed ||
    (typeof aiParsed.summaryHeadline !== 'string' &&
      typeof aiParsed.recommendationReason !== 'string' &&
      typeof aiParsed.recommendedProductName !== 'string')
  ) {
    throw new Error(
      formatCloudflareUserError(
        cfOutcome.errorMessage || 'Layanan Cloudflare Workers AI tidak mengembalikan hasil perbandingan yang valid.'
      )
    );
  }

  const fallback = buildRuleBasedComparison(products, priorities, customNeed);
  let finalResult: AIComparisonResult = fallback;

  {
    const validIds = new Set(products.map((p) => p.id));
    const parsedRecId = Number(aiParsed.recommendedProductId);
    const matchedProduct =
      products.find((p) => p.id === parsedRecId) ||
      products.find(
        (p) =>
          typeof aiParsed.recommendedProductName === 'string' &&
          p.name.toLowerCase() === aiParsed.recommendedProductName.trim().toLowerCase()
      ) ||
      products.find((p) => p.id === fallback.recommendedProductId)!;

    const parsedBreakdowns = Array.isArray(aiParsed.productBreakdowns)
      ? products.map((p) => {
          const found = aiParsed.productBreakdowns.find(
            (b: any) => Number(b?.productId) === p.id || String(b?.productName || '').toLowerCase() === p.name.toLowerCase()
          );
          const fbItem = fallback.productBreakdowns.find((f) => f.productId === p.id)!;
          if (!found) return fbItem;
          return {
            productId: p.id,
            productName: p.name,
            brand: p.brand,
            storePrice: p.storePrice,
            sizeVolume: typeof found.sizeVolume === 'string' && found.sizeVolume.trim() ? found.sizeVolume.trim() : p.sizeVolume || 'Standar',
            compositionOrSpecs:
              typeof found.compositionOrSpecs === 'string' && found.compositionOrSpecs.trim()
                ? found.compositionOrSpecs.trim()
                : fbItem.compositionOrSpecs,
            pros: Array.isArray(found.pros) && found.pros.length > 0 ? found.pros.map(String) : fbItem.pros,
            consOrLimitations:
              Array.isArray(found.consOrLimitations) && found.consOrLimitations.length > 0
                ? found.consOrLimitations.map(String)
                : fbItem.consOrLimitations,
            suitabilityScoreNote:
              typeof found.suitabilityScoreNote === 'string' && found.suitabilityScoreNote.trim()
                ? found.suitabilityScoreNote.trim()
                : fbItem.suitabilityScoreNote,
          };
        })
      : fallback.productBreakdowns;

    finalResult = {
      summaryHeadline:
        typeof aiParsed.summaryHeadline === 'string' && aiParsed.summaryHeadline.trim()
          ? aiParsed.summaryHeadline.trim()
          : fallback.summaryHeadline,
      recommendedProductId: validIds.has(matchedProduct.id)
        ? matchedProduct.id
        : fallback.recommendedProductId,
      recommendedProductName: matchedProduct.name,
      recommendationReason:
        typeof aiParsed.recommendationReason === 'string' && aiParsed.recommendationReason.trim()
          ? aiParsed.recommendationReason.trim()
          : fallback.recommendationReason,
      keyDifferences:
        Array.isArray(aiParsed.keyDifferences) && aiParsed.keyDifferences.length > 0
          ? aiParsed.keyDifferences.map(String)
          : fallback.keyDifferences,
      sizeAndPriceComparison:
        typeof aiParsed.sizeAndPriceComparison === 'string' &&
        aiParsed.sizeAndPriceComparison.trim()
          ? aiParsed.sizeAndPriceComparison.trim()
          : fallback.sizeAndPriceComparison,
      productBreakdowns: parsedBreakdowns,
      missingDataNotes: Array.isArray(aiParsed.missingDataNotes)
        ? aiParsed.missingDataNotes.map(String)
        : fallback.missingDataNotes,
      requiresHealthcareConsultation:
        Boolean(aiParsed.requiresHealthcareConsultation) || fallback.requiresHealthcareConsultation,
      medicalConsultNotice:
        typeof aiParsed.medicalConsultNotice === 'string' && aiParsed.medicalConsultNotice.trim()
          ? aiParsed.medicalConsultNotice.trim()
          : fallback.medicalConsultNotice,
    };
  }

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
  const cfg = getCloudflareConfig();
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
        provider: 'cloudflare-workers-ai',
        model: cfg.model,
        configured: cfg.configured,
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

  if (!cfg.configured) {
    throw new Error(
      'Layanan Cloudflare Workers AI belum dikonfigurasi. Pastikan CLOUDFLARE_ACCOUNT_ID dan CLOUDFLARE_API_TOKEN sudah terpasang di environment variables server.'
    );
  }

  const fallbackSlug = mapCategoryNameToSlug(input.categoryName || '');
  const fallback: AIStaffLookupResult = {
    ...buildRuleBasedStaffLookup(input),
    categorySlug: fallbackSlug,
  };

  const hasPhotos = Boolean(
    (input.primaryPhotoBase64 && input.primaryPhotoBase64.length > 20) ||
      (input.frontPackagingBase64 && input.frontPackagingBase64.length > 20) ||
      (input.backPackagingBase64 && input.backPackagingBase64.length > 20)
  );
  const hasTextHint = Boolean(input.name.trim() || input.brand.trim() || input.barcode?.trim());

  let aiParsed: Record<string, any> | null = null;
  let apiErrorMessage: string | undefined;

  if (hasPhotos) {
    const cfVision = await callCloudflareVisionAI(input);
    if (cfVision.parsed) {
      aiParsed = cfVision.parsed;
    } else if (cfVision.errorMessage) {
      apiErrorMessage = cfVision.errorMessage;
    }
  }

  if (!aiParsed && hasTextHint) {
    const priceContext =
      input.storePrice && input.storePrice > 0
        ? `Rp ${input.storePrice.toLocaleString('id-ID')}`
        : 'Belum diisi';

    const systemPrompt = `Asisten cepat katalog perlengkapan bayi Indonesia. Balas HANYA 1 objek JSON valid singkat Bahasa Indonesia tanpa markdown. Jangan mengarang nomor BPOM.`;

    const userPrompt = `Lengkapi info produk bayi: Nama=${input.name || '-'}, Merek=${input.brand || '-'}, Varian=${input.variant || 'Standar'}, Kategori=${input.categoryName}, Barcode=${input.barcode || '-'}, Harga=${priceContext}.
Kembalikan JSON dengan kunci persis: description, composition, specifications, benefits, usageInstructions, ageRecommendation.`;

    const cfText = await callCloudflareWorkersAIWithMeta(systemPrompt, userPrompt, 8000);
    if (cfText.parsed) {
      aiParsed = cfText.parsed;
    } else if (cfText.errorMessage) {
      apiErrorMessage = apiErrorMessage
        ? `${apiErrorMessage} | ${cfText.errorMessage}`
        : cfText.errorMessage;
    }
  }

  if (!aiParsed) {
    if (apiErrorMessage) {
      throw new Error(formatCloudflareUserError(apiErrorMessage));
    }
    throw new Error(
      'Layanan Cloudflare Workers AI tidak mengembalikan detail produk. Silakan periksa foto kemasan atau coba lagi.'
    );
  }

  const cleanField = (val: unknown, fb: string): string => {
    if (typeof val !== 'string') return fb;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : fb;
  };

  const resolvedCategory = normalizeCategorySlug(aiParsed.categorySlug, fallbackSlug);
  const tierInfo = classifyTierByCategoryBenchmark(resolvedCategory, Number(input.storePrice) || 0);

  const finalResult: AIStaffLookupResult = {
    name: input.name.trim() || cleanField(aiParsed.name, fallback.name),
    brand: input.brand.trim() || cleanField(aiParsed.brand, fallback.brand),
    categorySlug: resolvedCategory,
    variant: (input.variant || '').trim() || cleanField(aiParsed.variant, fallback.variant),
    sizeVolume: cleanField(aiParsed.sizeVolume, fallback.sizeVolume),
    description: cleanField(aiParsed.description, fallback.description),
    composition: cleanField(aiParsed.composition, fallback.composition),
    specifications: cleanField(aiParsed.specifications, fallback.specifications),
    benefits: cleanField(aiParsed.benefits, fallback.benefits),
    usageInstructions: cleanField(aiParsed.usageInstructions, fallback.usageInstructions),
    ageRecommendation: cleanField(aiParsed.ageRecommendation, fallback.ageRecommendation),
    officialPhotoUrl: '',
    verifiedSourceSummary: 'Bantuan AI · Cloudflare Workers AI',
    recommendedPriceTier: aiParsed.recommendedPriceTier
      ? normalizePriceTier(aiParsed.recommendedPriceTier)
      : tierInfo.tier,
    competitorPriceNote: cleanField(aiParsed.competitorPriceNote, tierInfo.note),
    groundingUrls: [],
    missingFieldsNote: cleanField(
      aiParsed.missingFieldsNote,
      'Keterangan produk, anjuran usia, dan bahan produk terisi otomatis oleh Bantuan AI.'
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
  const cfg = getCloudflareConfig();
  const cacheKey = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        model: cfg.model,
        configured: cfg.configured,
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

  const benchmark = classifyTierByCategoryBenchmark(input.categoryName, input.storePrice);
  const fallback = {
    priceTier: benchmark.tier,
    recommendedPriceTier: benchmark.tier,
    competitorPriceNote: benchmark.note,
  };

  const systemPrompt = `Anda adalah analis harga produk perlengkapan bayi di Indonesia.
Balas HANYA dengan satu objek JSON valid tanpa markdown.`;

  const userPrompt = `Tentukan kelompok harga (GOLD, PLATINUM, atau PREMIUM) dibanding harga kompetitor sejenis di Indonesia untuk:
- Nama Produk: ${input.name}
- Merek: ${input.brand}
- Kategori: ${input.categoryName}
- Ukuran/Isi: ${input.sizeVolume || '-'}
- Harga Toko: Rp ${input.storePrice.toLocaleString('id-ID')}

Aturan tier:
- GOLD: ekonomis / paling terjangkau dibanding kompetitor kategori ini
- PLATINUM: harga menengah
- PREMIUM: harga tinggi / kelas flagship

Kembalikan JSON:
{
  "priceTier": "GOLD" | "PLATINUM" | "PREMIUM",
  "competitorPriceNote": "string penjelasan singkat dalam Bahasa Indonesia"
}`;

  const aiParsed = await callCloudflareWorkersAI(systemPrompt, userPrompt);

  let finalResult = fallback;
  if (aiParsed && aiParsed.priceTier) {
    const tier = normalizePriceTier(aiParsed.priceTier);
    finalResult = {
      priceTier: tier,
      recommendedPriceTier: tier,
      competitorPriceNote:
        typeof aiParsed.competitorPriceNote === 'string' && aiParsed.competitorPriceNote.trim()
          ? aiParsed.competitorPriceNote.trim()
          : fallback.competitorPriceNote,
    };
  }

  setCached(tierCache, cacheKey, finalResult);
  return finalResult;
}
