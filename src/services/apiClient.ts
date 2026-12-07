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
