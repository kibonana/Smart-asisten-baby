import fs from 'fs';
import path from 'path';

interface FirebaseAppletConfig {
  projectId?: string;
  apiKey?: string;
  firestoreDatabaseId?: string;
}

let cachedConfig: { projectId: string; apiKey: string; databaseId: string } | null = null;

function getFirebaseRestConfig(): { projectId: string; apiKey: string; databaseId: string } | null {
  if (cachedConfig) return cachedConfig;

  let fileCfg: FirebaseAppletConfig = {};
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      fileCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FirebaseAppletConfig;
    }
  } catch {
    fileCfg = {};
  }

  const projectId = (process.env.VITE_FIREBASE_PROJECT_ID || fileCfg.projectId || '').trim();
  const apiKey = (process.env.VITE_FIREBASE_API_KEY || fileCfg.apiKey || '').trim();
  const databaseId = (
    process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
    fileCfg.firestoreDatabaseId ||
    '(default)'
  ).trim();

  if (!projectId || !apiKey) {
    return null;
  }

  cachedConfig = { projectId, apiKey, databaseId };
  return cachedConfig;
}

function toFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (Number.isInteger(val)) {
      return { integerValue: String(val) };
    }
    return { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.map((item) => toFirestoreValue(item)),
      },
    };
  }
  if (typeof val === 'object') {
    const fields: Record<string, Record<string, unknown>> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function fromFirestoreValue(raw: any): unknown {
  if (!raw || typeof raw !== 'object') return undefined;
  if ('nullValue' in raw) return null;
  if ('booleanValue' in raw) return Boolean(raw.booleanValue);
  if ('integerValue' in raw) return Number(raw.integerValue);
  if ('doubleValue' in raw) return Number(raw.doubleValue);
  if ('stringValue' in raw) return String(raw.stringValue);
  if ('timestampValue' in raw) return String(raw.timestampValue);
  if ('arrayValue' in raw) {
    const vals = Array.isArray(raw.arrayValue?.values) ? raw.arrayValue.values : [];
    return vals.map((item: any) => fromFirestoreValue(item));
  }
  if ('mapValue' in raw) {
    const out: Record<string, unknown> = {};
    const fields = raw.mapValue?.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

export async function getFirestoreDoc(docPath: string): Promise<Record<string, any> | null> {
  const cfg = getFirebaseRestConfig();
  if (!cfg) return null;

  const cleanPath = docPath.replace(/^\/+/, '');
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(cfg.databaseId)}/documents/${cleanPath}?key=${encodeURIComponent(
    cfg.apiKey
  )}`;

  try {
    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) return null;
    const json = (await res.json()) as { fields?: Record<string, unknown> };
    if (!json.fields) return null;
    const parsed: Record<string, any> = {};
    for (const [k, v] of Object.entries(json.fields)) {
      parsed[k] = fromFirestoreValue(v);
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function patchFirestoreDoc(
  docPath: string,
  fieldsObj: Record<string, unknown>,
  updateMaskKeys?: string[]
): Promise<{ ok: boolean; status: number; error?: string }> {
  const cfg = getFirebaseRestConfig();
  if (!cfg) {
    return { ok: false, status: 503, error: 'Firebase REST config not available' };
  }

  const cleanPath = docPath.replace(/^\/+/, '');
  const maskKeys = updateMaskKeys && updateMaskKeys.length > 0 ? updateMaskKeys : Object.keys(fieldsObj);
  const queryParams = new URLSearchParams();
  queryParams.set('key', cfg.apiKey);
  for (const key of maskKeys) {
    queryParams.append('updateMask.fieldPaths', key);
  }

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(
    cfg.databaseId
  )}/documents/${cleanPath}?${queryParams.toString()}`;

  const fields: Record<string, Record<string, unknown>> = {};
  for (const [k, v] of Object.entries(fieldsObj)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }

  try {
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { ok: false, status: res.status, error: errText.slice(0, 400) };
    }
    return { ok: true, status: res.status };
  } catch (err: any) {
    return { ok: false, status: 500, error: err?.message || 'Firestore REST request failed' };
  }
}
