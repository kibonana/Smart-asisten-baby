export interface SafeJsonResult<T = Record<string, unknown>> {
  backendAvailable: boolean;
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
}

let cachedBackendHtmlOnly: boolean | null = null;

export function isApiBackendKnownUnavailable(): boolean {
  if (cachedBackendHtmlOnly === true) return true;
  if (typeof window !== 'undefined' && window.location) {
    const proto = (window.location.protocol || '').toLowerCase();
    if (proto === 'file:' || proto === 'capacitor:' || proto === 'ionic:') {
      return true;
    }
  }
  return false;
}

export function looksLikeHtmlPayload(rawText: string): boolean {
  const trimmed = rawText.trim().toLowerCase();
  return (
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<head') ||
    trimmed.startsWith('<body') ||
    trimmed.startsWith('<script') ||
    trimmed.startsWith('<')
  );
}

/**
 * Safely parses a Response as JSON. Returns `isJson: false` if the response is HTML
 * (for example, static SPA/Capacitor fallback serving index.html when APP_WEB_URL is empty)
 * or invalid JSON.
 */
export async function safeParseJsonResponse<T = Record<string, unknown>>(
  res: Response
): Promise<{ isJson: boolean; data: T | null }> {
  try {
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const rawText = await res.text();
    if (!rawText || !rawText.trim()) {
      return { isJson: false, data: null };
    }
    if (contentType.includes('text/html') || looksLikeHtmlPayload(rawText)) {
      cachedBackendHtmlOnly = true;
      return { isJson: false, data: null };
    }
    const parsed = JSON.parse(rawText) as T;
    if (parsed === null || typeof parsed !== 'object') {
      return { isJson: false, data: null };
    }
    cachedBackendHtmlOnly = false;
    return { isJson: true, data: parsed };
  } catch {
    return { isJson: false, data: null };
  }
}

/**
 * Fetches an optional backend endpoint safely without ever throwing SyntaxError on HTML
 * responses (`<!doctype ...>`). When the backend server is absent (such as standalone
 * Capacitor APK builds where APP_WEB_URL is empty), `backendAvailable` is `false` and
 * subsequent calls short-circuit immediately without hitting HTML routes again.
 */
export async function safeFetchJson<T = Record<string, unknown>>(
  input: RequestInfo | URL,
  init?: RequestInit & { timeoutMs?: number }
): Promise<SafeJsonResult<T>> {
  if (isApiBackendKnownUnavailable()) {
    return {
      backendAvailable: false,
      ok: false,
      status: 0,
      data: null,
      error: null,
    };
  }

  const { timeoutMs = 8000, signal: externalSignal, ...fetchInit } = init || {};

  let controller: AbortController | null = null;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  if (!externalSignal && typeof AbortController !== 'undefined' && timeoutMs > 0) {
    controller = new AbortController();
    timeoutId = setTimeout(() => controller?.abort(), timeoutMs);
  }

  try {
    const res = await fetch(input, {
      ...fetchInit,
      signal: externalSignal || controller?.signal,
    });

    const parsed = await safeParseJsonResponse<T>(res);
    if (!parsed.isJson || !parsed.data) {
      return {
        backendAvailable: false,
        ok: false,
        status: res.status,
        data: null,
        error: null,
      };
    }

    const maybeError =
      typeof (parsed.data as Record<string, unknown>).error === 'string'
        ? String((parsed.data as Record<string, unknown>).error)
        : null;

    return {
      backendAvailable: true,
      ok: res.ok,
      status: res.status,
      data: parsed.data,
      error: maybeError,
    };
  } catch {
    return {
      backendAvailable: false,
      ok: false,
      status: 0,
      data: null,
      error: null,
    };
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
  }
}

function extractMessageFromRawJson(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return null;
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.error === 'string' && parsed.error.trim()) {
      return parsed.error.trim();
    }
    if (typeof parsed.message === 'string' && parsed.message.trim()) {
      return parsed.message.trim();
    }
    if (typeof parsed.reason === 'string' && parsed.reason.trim()) {
      return parsed.reason.trim();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Converts raw errors (JSON payloads, FirestoreErrorInfo JSON strings, HTML pages,
 * network/fetch failures, or Web Bluetooth / GATT DOMExceptions) into clean,
 * non-technical user-facing Indonesian copy.
 */
export function toFriendlyErrorMessage(
  err: unknown,
  fallback = 'Terjadi kendala sementara. Silakan coba lagi.'
): string {
  let raw = '';
  if (typeof err === 'string') {
    raw = err.trim();
  } else if (err instanceof Error) {
    raw = (err.message || '').trim();
  } else if (err && typeof err === 'object') {
    const obj = err as Record<string, unknown>;
    if (typeof obj.error === 'string' && obj.error.trim()) {
      raw = obj.error.trim();
    } else if (typeof obj.message === 'string' && obj.message.trim()) {
      raw = obj.message.trim();
    }
  }

  if (!raw) return fallback;

  if (looksLikeHtmlPayload(raw)) {
    return 'Layanan server sedang tidak tersedia. Data tetap tersimpan di perangkat ini.';
  }

  const extracted = extractMessageFromRawJson(raw);
  if (extracted) {
    raw = extracted;
  } else if (raw.startsWith('{') || raw.startsWith('[')) {
    return fallback;
  }

  const lower = raw.toLowerCase();

  if (
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission-denied') ||
    lower.includes('permission_denied')
  ) {
    return 'Sinkronisasi server tertunda sementara. Perubahan tetap diproses di perangkat.';
  }

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('econnrefused') ||
    lower.includes('aborterror') ||
    lower.includes('the operation was aborted') ||
    lower.includes('err_internet_disconnected')
  ) {
    return 'Koneksi ke server sedang terputus. Periksa jaringan internet Anda lalu coba lagi.';
  }

  if (lower.includes('unexpected token') && lower.includes('json')) {
    return 'Respons server tidak sesuai format. Silakan muat ulang atau coba lagi.';
  }

  if (lower.includes('user cancelled') || lower.includes('user canceled') || lower.includes('chooser')) {
    return 'Pemilihan perangkat Bluetooth dibatalkan.';
  }

  if (
    lower.includes('gatt') ||
    lower.includes('bluetooth') ||
    lower.includes('characteristic') ||
    lower.includes('notconnectederror')
  ) {
    if (lower.includes('disconnected') || lower.includes('not connected') || lower.includes('no longer in range')) {
      return 'Koneksi printer Bluetooth terputus. Pastikan printer menyala lalu hubungkan ulang.';
    }
    if (lower.includes('not supported') || lower.includes('notsupportederror')) {
      return 'Peramban ini belum mendukung Web Bluetooth. Gunakan Chrome atau cetak melalui browser.';
    }
    return 'Printer Bluetooth belum merespons. Pastikan printer menyala dan dekat, atau gunakan Cetak Browser.';
  }

  if (
    lower.includes('firebaseerror') ||
    lower.includes('authinfo') ||
    lower.includes('operationtype') ||
    lower.includes('sqlite') ||
    lower.includes('syntaxerror')
  ) {
    return fallback;
  }

  if (raw.length > 220) {
    return `${raw.slice(0, 217).trim()}...`;
  }

  return raw;
}

