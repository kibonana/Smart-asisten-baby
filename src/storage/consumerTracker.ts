export interface TrackedConsumerReceipt {
  storeId: number;
  storeName?: string;
  receiptNumber: string;
  whatsappNumber?: string;
  createdAt: string;
}

const TRACKED_RECEIPTS_KEY = 'duluin_consumer_tracked_orders_v1';
const READY_SEEN_KEY = 'duluin_consumer_ready_seen_v1';
const MAX_TRACKED_RECEIPTS = 25;

export const CONSUMER_CANCEL_WINDOW_MS = 120_000;

export function getTrackedConsumerReceipts(): TrackedConsumerReceipt[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(TRACKED_RECEIPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is TrackedConsumerReceipt =>
          Boolean(
            item &&
              typeof item.receiptNumber === 'string' &&
              item.receiptNumber.trim() &&
              Number.isFinite(Number(item.storeId))
          )
      )
      .map((item) => ({
        storeId: Number(item.storeId),
        storeName: typeof item.storeName === 'string' ? item.storeName : undefined,
        receiptNumber: item.receiptNumber.trim(),
        whatsappNumber: typeof item.whatsappNumber === 'string' ? item.whatsappNumber : undefined,
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      }));
  } catch {
    return [];
  }
}

export function saveTrackedConsumerReceipt(entry: TrackedConsumerReceipt): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const cleanReceipt = (entry.receiptNumber || '').trim();
  if (!cleanReceipt || !Number.isFinite(Number(entry.storeId))) return;
  try {
    const existing = getTrackedConsumerReceipts().filter(
      (item) => item.receiptNumber !== cleanReceipt
    );
    const next: TrackedConsumerReceipt[] = [
      {
        storeId: Number(entry.storeId),
        storeName: entry.storeName,
        receiptNumber: cleanReceipt,
        whatsappNumber: entry.whatsappNumber,
        createdAt: entry.createdAt || new Date().toISOString(),
      },
      ...existing,
    ].slice(0, MAX_TRACKED_RECEIPTS);
    window.localStorage.setItem(TRACKED_RECEIPTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

function getReadySeenSet(): Set<string> {
  if (typeof window === 'undefined' || !window.localStorage) return new Set();
  try {
    const raw = window.localStorage.getItem(READY_SEEN_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map((v) => String(v))) : new Set();
  } catch {
    return new Set();
  }
}

export function hasSeenReadyNotification(receiptNumber: string): boolean {
  return getReadySeenSet().has(receiptNumber);
}

export function markReadyNotificationSeen(receiptNumber: string): void {
  if (typeof window === 'undefined' || !window.localStorage || !receiptNumber) return;
  try {
    const set = getReadySeenSet();
    set.add(receiptNumber);
    const list = Array.from(set).slice(-40);
    window.localStorage.setItem(READY_SEEN_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatStopwatchDuration(startIso: string, endMs: number): string {
  const startMs = Date.parse(startIso);
  if (Number.isNaN(startMs)) return '00:00';
  const totalSec = Math.max(0, Math.floor((endMs - startMs) / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatCountdownMmSs(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function playConsumerReadyChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.3);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1100);
  } catch {
    // Ignore autoplay restriction
  }
}
