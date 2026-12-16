import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { AppInfoItemRecord } from '../types';
import {
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  isFirestorePermissionError,
  OperationType,
} from './firebase';

export const APP_INFO_COLLECTION = 'app_info_items';
export const APP_INFO_MAX_QUESTION_LEN = 240;
export const APP_INFO_MAX_IMAGE_URL_LEN = 620_000; // safely below 650,000 rule limit & 1 MiB doc cap
export const APP_INFO_MAX_ITEMS = 200;

const LOCAL_CACHE_KEY = 'duluin_app_info_items_cache_v1';
const LOCAL_SYNC_EVENT = 'duluin-app-info-updated';

function clampString(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function sanitizeId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  if (cleaned.length >= 3) return cleaned;
  return `info_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function ensureIso(raw?: string): string {
  if (typeof raw === 'string' && raw.length >= 10 && raw.length <= 64) return raw;
  return new Date().toISOString();
}

function isValidImageUrl(url: string): boolean {
  return (
    typeof url === 'string' &&
    url.length >= 10 &&
    url.length <= 650_000 &&
    (url.startsWith('data:image/') || url.startsWith('https://') || url.startsWith('http://'))
  );
}

export function sortAppInfoItems(items: AppInfoItemRecord[]): AppInfoItemRecord[] {
  return [...items].sort((a, b) => {
    const orderDiff = (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    if (orderDiff !== 0) return orderDiff;
    return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
  });
}

function deserializeAppInfoItem(raw: Record<string, unknown>, fallbackId: string): AppInfoItemRecord | null {
  const id = sanitizeId(typeof raw.id === 'string' ? raw.id : fallbackId);
  const question = clampString(raw.question, APP_INFO_MAX_QUESTION_LEN);
  const answerImageUrl = typeof raw.answerImageUrl === 'string' ? raw.answerImageUrl.trim() : '';
  if (question.length < 2 || !isValidImageUrl(answerImageUrl)) return null;

  const imageWidth =
    typeof raw.imageWidth === 'number' && Number.isFinite(raw.imageWidth) && raw.imageWidth >= 1
      ? Math.round(raw.imageWidth)
      : undefined;
  const imageHeight =
    typeof raw.imageHeight === 'number' && Number.isFinite(raw.imageHeight) && raw.imageHeight >= 1
      ? Math.round(raw.imageHeight)
      : undefined;
  const sortOrder =
    typeof raw.sortOrder === 'number' && Number.isFinite(raw.sortOrder) && raw.sortOrder >= 0
      ? Math.min(100_000, Math.round(raw.sortOrder))
      : 0;
  const isActive = raw.isActive !== false;

  const record: AppInfoItemRecord = {
    id,
    question,
    answerImageUrl,
    sortOrder,
    isActive,
    createdAt: ensureIso(typeof raw.createdAt === 'string' ? raw.createdAt : undefined),
    updatedAt: ensureIso(typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined),
  };
  if (imageWidth !== undefined) record.imageWidth = imageWidth;
  if (imageHeight !== undefined) record.imageHeight = imageHeight;
  return record;
}

function serializeAppInfoItem(item: AppInfoItemRecord): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: item.id,
    question: clampString(item.question, APP_INFO_MAX_QUESTION_LEN),
    answerImageUrl: item.answerImageUrl,
    sortOrder: Math.max(0, Math.min(100_000, Math.round(item.sortOrder))),
    isActive: item.isActive !== false,
    createdAt: ensureIso(item.createdAt),
    updatedAt: ensureIso(item.updatedAt),
  };
  if (
    typeof item.imageWidth === 'number' &&
    Number.isFinite(item.imageWidth) &&
    item.imageWidth >= 1 &&
    item.imageWidth <= 10_000
  ) {
    payload.imageWidth = Math.round(item.imageWidth);
  }
  if (
    typeof item.imageHeight === 'number' &&
    Number.isFinite(item.imageHeight) &&
    item.imageHeight >= 1 &&
    item.imageHeight <= 10_000
  ) {
    payload.imageHeight = Math.round(item.imageHeight);
  }
  return payload;
}

export function loadCachedAppInfoItems(options?: { activeOnly?: boolean }): AppInfoItemRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const list = parsed
      .map((entry) =>
        entry && typeof entry === 'object'
          ? deserializeAppInfoItem(entry as Record<string, unknown>, '')
          : null
      )
      .filter((item): item is AppInfoItemRecord => Boolean(item));
    const sorted = sortAppInfoItems(list);
    return options?.activeOnly ? sorted.filter((i) => i.isActive) : sorted;
  } catch {
    return [];
  }
}

function writeCachedAppInfoItems(items: AppInfoItemRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    const sorted = sortAppInfoItems(items);
    window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(sorted));
  } catch {
    // Ignore localStorage quota overflow if many large images are cached locally;
    // Firestore remains the authoritative persistent source of truth.
  }
  try {
    window.dispatchEvent(new CustomEvent(LOCAL_SYNC_EVENT));
  } catch {
    // Ignore event dispatch issues
  }
}

export async function fetchAppInfoItems(options?: {
  activeOnly?: boolean;
}): Promise<AppInfoItemRecord[]> {
  if (!isFirebaseConfigured) {
    return loadCachedAppInfoItems(options);
  }
  try {
    const q = options?.activeOnly
      ? query(
          collection(db, APP_INFO_COLLECTION),
          where('isActive', '==', true),
          limit(APP_INFO_MAX_ITEMS)
        )
      : query(
          collection(db, APP_INFO_COLLECTION),
          where('isActive', 'in', [true, false]),
          limit(APP_INFO_MAX_ITEMS)
        );
    const snap = await getDocs(q);
    const list = snap.docs
      .map((d) => deserializeAppInfoItem(d.data() as Record<string, unknown>, d.id))
      .filter((item): item is AppInfoItemRecord => Boolean(item));
    const sorted = sortAppInfoItems(list);
    if (!options?.activeOnly) {
      writeCachedAppInfoItems(sorted);
    }
    return sorted;
  } catch (error) {
    if (isFirestorePermissionError(error)) {
      try {
        handleFirestoreError(error, OperationType.LIST, APP_INFO_COLLECTION);
      } catch {
        // Logged via handleFirestoreError; fall back cleanly without crashing preview
      }
    }
    return loadCachedAppInfoItems(options);
  }
}

export function subscribeAppInfoItems(
  onChange: (items: AppInfoItemRecord[]) => void,
  options?: { activeOnly?: boolean }
): () => void {
  const activeOnly = Boolean(options?.activeOnly);

  const emitCached = () => {
    onChange(loadCachedAppInfoItems({ activeOnly }));
  };

  if (typeof window !== 'undefined') {
    window.addEventListener(LOCAL_SYNC_EVENT, emitCached);
  }

  let unsubFirestore: Unsubscribe = () => {};
  if (isFirebaseConfigured) {
    const q = activeOnly
      ? query(
          collection(db, APP_INFO_COLLECTION),
          where('isActive', '==', true),
          limit(APP_INFO_MAX_ITEMS)
        )
      : query(
          collection(db, APP_INFO_COLLECTION),
          where('isActive', 'in', [true, false]),
          limit(APP_INFO_MAX_ITEMS)
        );
    unsubFirestore = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => deserializeAppInfoItem(d.data() as Record<string, unknown>, d.id))
          .filter((item): item is AppInfoItemRecord => Boolean(item));
        const sorted = sortAppInfoItems(list);
        if (!activeOnly) {
          writeCachedAppInfoItems(sorted);
        }
        onChange(sorted);
      },
      (error) => {
        if (isFirestorePermissionError(error)) {
          try {
            handleFirestoreError(error, OperationType.LIST, APP_INFO_COLLECTION);
          } catch {
            // Logged via handleFirestoreError
          }
        }
        emitCached();
      }
    );
  } else {
    emitCached();
  }

  return () => {
    unsubFirestore();
    if (typeof window !== 'undefined') {
      window.removeEventListener(LOCAL_SYNC_EVENT, emitCached);
    }
  };
}

export async function saveAppInfoItem(input: {
  id?: string;
  question: string;
  answerImageUrl: string;
  imageWidth?: number;
  imageHeight?: number;
  sortOrder: number;
  isActive?: boolean;
  createdAt?: string;
}): Promise<AppInfoItemRecord> {
  const cleanQuestion = clampString(input.question, APP_INFO_MAX_QUESTION_LEN);
  if (cleanQuestion.length < 2) {
    throw new Error('Pertanyaan minimal 2 karakter.');
  }
  const cleanImage = String(input.answerImageUrl || '').trim();
  if (!isValidImageUrl(cleanImage)) {
    throw new Error('Gambar jawaban tidak valid atau ukurannya melebihi batas penyimpanan.');
  }

  const now = new Date().toISOString();
  const id = input.id ? sanitizeId(input.id) : sanitizeId(`info_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const record: AppInfoItemRecord = {
    id,
    question: cleanQuestion,
    answerImageUrl: cleanImage,
    imageWidth: input.imageWidth,
    imageHeight: input.imageHeight,
    sortOrder: Math.max(0, Math.min(100_000, Math.round(input.sortOrder))),
    isActive: input.isActive !== false,
    createdAt: ensureIso(input.createdAt || now),
    updatedAt: now,
  };

  const payload = serializeAppInfoItem(record);
  const docPath = `${APP_INFO_COLLECTION}/${id}`;

  if (isFirebaseConfigured) {
    try {
      await setDoc(doc(db, APP_INFO_COLLECTION, id), payload);
    } catch (error) {
      if (isFirestorePermissionError(error)) {
        handleFirestoreError(error, OperationType.WRITE, docPath);
      }
      throw error;
    }
  }

  const existingCache = loadCachedAppInfoItems();
  const nextCache = sortAppInfoItems([
    ...existingCache.filter((item) => item.id !== id),
    record,
  ]);
  writeCachedAppInfoItems(nextCache);
  return record;
}

export async function deleteAppInfoItem(itemId: string): Promise<void> {
  const cleanId = sanitizeId(itemId);
  const docPath = `${APP_INFO_COLLECTION}/${cleanId}`;

  if (isFirebaseConfigured) {
    try {
      await deleteDoc(doc(db, APP_INFO_COLLECTION, cleanId));
    } catch (error) {
      if (isFirestorePermissionError(error)) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
      throw error;
    }
  }

  const existingCache = loadCachedAppInfoItems();
  writeCachedAppInfoItems(existingCache.filter((item) => item.id !== cleanId));
}

export async function reorderAppInfoItems(
  orderedItems: AppInfoItemRecord[]
): Promise<AppInfoItemRecord[]> {
  const now = new Date().toISOString();
  const normalized: AppInfoItemRecord[] = orderedItems.map((item, idx) => ({
    ...item,
    sortOrder: idx,
    updatedAt: now,
  }));

  if (isFirebaseConfigured && normalized.length > 0) {
    try {
      const batch = writeBatch(db);
      for (const item of normalized) {
        batch.set(doc(db, APP_INFO_COLLECTION, item.id), serializeAppInfoItem(item));
      }
      await batch.commit();
    } catch (error) {
      if (isFirestorePermissionError(error)) {
        handleFirestoreError(error, OperationType.WRITE, APP_INFO_COLLECTION);
      }
      throw error;
    }
  }

  writeCachedAppInfoItems(normalized);
  return normalized;
}

export interface ProcessedAnswerImage {
  dataUrl: string;
  width: number;
  height: number;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file gambar.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Format gambar tidak dapat dimuat.'));
    img.src = src;
  });
}

/**
 * Compresses an uploaded answer image ONLY as needed to fit Firestore limits,
 * while strictly preserving the exact original aspect ratio (e.g., 9:16 stays 9:16,
 * 16:9 stays 16:9, 3:4 stays 3:4 — zero cropping or stretching).
 */
export async function processAnswerImageFile(file: File): Promise<ProcessedAnswerImage> {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar (JPG, PNG, atau WebP).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);
  const naturalW = Math.max(1, img.naturalWidth || img.width || 1);
  const naturalH = Math.max(1, img.naturalHeight || img.height || 1);

  // If the original file is already compact and valid image data URL, keep it untouched!
  if (rawDataUrl.length <= APP_INFO_MAX_IMAGE_URL_LEN && rawDataUrl.startsWith('data:image/')) {
    return {
      dataUrl: rawDataUrl,
      width: Math.min(10_000, naturalW),
      height: Math.min(10_000, naturalH),
    };
  }

  // Otherwise proportionally scale down via canvas until <= APP_INFO_MAX_IMAGE_URL_LEN
  const maxDimSteps = [1600, 1280, 1080, 900, 760, 640];
  const qualitySteps = [0.88, 0.8, 0.72, 0.62, 0.52];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung pemrosesan gambar.');
  }

  for (const maxDim of maxDimSteps) {
    const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
    const targetW = Math.max(1, Math.round(naturalW * scale));
    const targetH = Math.max(1, Math.round(naturalH * scale));
    canvas.width = targetW;
    canvas.height = targetH;

    // Fill clean white background before drawing so transparent PNGs don't turn black in JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    for (const quality of qualitySteps) {
      const webpUrl = canvas.toDataURL('image/webp', quality);
      if (webpUrl.startsWith('data:image/webp') && webpUrl.length <= APP_INFO_MAX_IMAGE_URL_LEN) {
        return { dataUrl: webpUrl, width: targetW, height: targetH };
      }
      const jpegUrl = canvas.toDataURL('image/jpeg', quality);
      if (jpegUrl.length <= APP_INFO_MAX_IMAGE_URL_LEN) {
        return { dataUrl: jpegUrl, width: targetW, height: targetH };
      }
    }
  }

  throw new Error('Ukuran gambar terlalu besar. Gunakan gambar dengan resolusi lebih kecil.');
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function formatAspectRatioLabel(width?: number, height?: number): string {
  if (!width || !height || width <= 0 || height <= 0) return '';
  const ratio = width / height;
  const presets: Array<{ label: string; value: number }> = [
    { label: '9:16', value: 9 / 16 },
    { label: '16:9', value: 16 / 9 },
    { label: '3:4', value: 3 / 4 },
    { label: '4:3', value: 4 / 3 },
    { label: '4:5', value: 4 / 5 },
    { label: '2:3', value: 2 / 3 },
    { label: '1:1', value: 1 },
  ];
  for (const preset of presets) {
    if (Math.abs(ratio - preset.value) <= 0.03) {
      return `${preset.label} (${width}×${height})`;
    }
  }
  const divisor = gcd(width, height);
  const rw = Math.round(width / divisor);
  const rh = Math.round(height / divisor);
  if (rw <= 32 && rh <= 32) {
    return `${rw}:${rh} (${width}×${height})`;
  }
  return `${width}×${height}`;
}
