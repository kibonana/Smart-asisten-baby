const env: Record<string, unknown> =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env as Record<string, unknown>)
    : {};

const rawVersion = String(env.VITE_APP_VERSION || '1.0.0').trim();
const parsedVersionCode = Number.parseInt(String(env.VITE_APP_VERSION_CODE || '1').trim(), 10);

export interface AppVersionConfig {
  current_version: string;
  current_version_code: number;
}

export const APP_VERSION_CONFIG: AppVersionConfig = {
  current_version: rawVersion || '1.0.0',
  current_version_code: Number.isInteger(parsedVersionCode) && parsedVersionCode >= 1 ? parsedVersionCode : 1,
};

export const CURRENT_APP_VERSION = APP_VERSION_CONFIG.current_version;
export const CURRENT_APP_VERSION_CODE = APP_VERSION_CONFIG.current_version_code;
