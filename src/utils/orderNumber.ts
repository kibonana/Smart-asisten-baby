const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export interface AllocatedOrderNumber {
  receiptNumber: string;
  displayOrderNumber: string;
  orderSequence: number;
  orderDateKey: string;
}

/**
 * Returns YYYYMMDD in Indonesia Western Time (WIB, UTC+7).
 * Indonesia has no DST, so adding +7h to UTC epoch is exact across all environments.
 */
export function getWibDateKey(dateInput?: string | Date | number | null): string {
  const parsed = dateInput ? new Date(dateInput) : new Date();
  const safe = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const wib = new Date(safe.getTime() + WIB_OFFSET_MS);
  const yyyy = wib.getUTCFullYear();
  const mm = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(wib.getUTCDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

export function normalizeStoreOrderPrefix(storeName?: string | null): string {
  const cleaned = String(storeName || '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'Toko';
}

export function formatOrderSequence(sequenceNumber: number): string {
  const safeSeq = Math.max(1, Math.floor(Number(sequenceNumber) || 1));
  return String(safeSeq).padStart(4, '0');
}

/**
 * Human-readable order number format: "[Nama Toko] [4 digit angka urut]"
 * Example: "Baby Fam 0001", "Baby Fam 0002" (no PO or DLN prefix).
 */
export function formatStoreDisplayOrderNumber(
  storeName: string | null | undefined,
  sequenceNumber: number
): string {
  return `${normalizeStoreOrderPrefix(storeName)} ${formatOrderSequence(sequenceNumber)}`;
}

/**
 * Internal unique per-store + per-WIB-day storage/document key.
 * Strictly matches ^[a-zA-Z0-9_-]+$ so Firestore doc IDs, SQLite UNIQUE keys,
 * URLs, and multi-day history never collide when daily sequence resets to 0001.
 */
export function buildDailyOrderKey(
  storeId: number,
  dateKey: string,
  sequenceNumber: number
): string {
  const sid = Math.max(1, Math.floor(Number(storeId) || 1));
  const cleanDate = /^\d{8}$/.test(dateKey) ? dateKey : getWibDateKey();
  return `S${sid}-${cleanDate}-${formatOrderSequence(sequenceNumber)}`;
}

/**
 * Extracts sequence & date key if an internal receiptNumber follows S{storeId}-{YYYYMMDD}-{NNNN}.
 */
export function parseDailyOrderKey(
  receiptNumber?: string | null
): { storeId: number; dateKey: string; sequence: number } | null {
  const raw = String(receiptNumber || '').trim();
  const match = /^S(\d+)-(\d{8})-(\d{4,})$/i.exec(raw);
  if (!match) return null;
  const storeId = Number(match[1]);
  const dateKey = match[2];
  const sequence = Number(match[3]);
  if (!Number.isInteger(storeId) || storeId <= 0 || !Number.isInteger(sequence) || sequence <= 0) {
    return null;
  }
  return { storeId, dateKey, sequence };
}

export function buildAllocatedOrderNumber(
  storeId: number,
  storeName: string | null | undefined,
  sequenceNumber: number,
  dateKey?: string
): AllocatedOrderNumber {
  const resolvedDateKey = dateKey && /^\d{8}$/.test(dateKey) ? dateKey : getWibDateKey();
  const safeSeq = Math.max(1, Math.floor(Number(sequenceNumber) || 1));
  return {
    receiptNumber: buildDailyOrderKey(storeId, resolvedDateKey, safeSeq),
    displayOrderNumber: formatStoreDisplayOrderNumber(storeName, safeSeq),
    orderSequence: safeSeq,
    orderDateKey: resolvedDateKey,
  };
}

/**
 * Resolves the clean user-facing order number for any order record.
 * - Uses stored displayOrderNumber (e.g. "Baby Fam 0001") when present.
 * - Reconstructs "[Nama Toko] 0001" if orderSequence or S{id}-{YYYYMMDD}-{NNNN} is present.
 * - Preserves historical legacy receipt numbers if no sequence exists.
 */
export function getOrderDisplayNumber(
  order?: {
    displayOrderNumber?: string | null;
    receiptNumber?: string | null;
    orderSequence?: number | null;
  } | null,
  storeName?: string | null
): string {
  if (!order) return '';
  const explicit = String(order.displayOrderNumber || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (explicit) return explicit;

  const seq = Number(order.orderSequence || 0);
  if (Number.isInteger(seq) && seq > 0 && storeName) {
    return formatStoreDisplayOrderNumber(storeName, seq);
  }

  const parsed = parseDailyOrderKey(order.receiptNumber);
  if (parsed) {
    return formatStoreDisplayOrderNumber(storeName || 'Toko', parsed.sequence);
  }

  return String(order.receiptNumber || '').trim();
}

/**
 * Cleans label prefixes like "Order #" or "Pesanan #" into "Order" / "Pesanan"
 * so displaying with "[Nama Toko] 0001" never produces "Order # #..." or "Order # Baby Fam 0001".
 */
export function cleanOrderPrefix(prefix?: string | null): string {
  return String(prefix || '')
    .replace(/[#:]+\s*$/g, '')
    .trim();
}

/**
 * Strips trailing ASCII or full-width colon so templates adding ":" never render "Total::".
 */
export function cleanColonLabel(label?: string | null): string {
  return String(label || '')
    .replace(/[:：]+\s*$/g, '')
    .trim();
}
