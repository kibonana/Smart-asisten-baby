import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  firebaseConfig,
  isFirebaseConfigured,
  type ResolvedFirebaseConfig,
} from '../services/firebase';

const env: Record<string, unknown> =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env as Record<string, unknown>)
    : {};

export interface FirebaseMessagingResolvedConfig extends ResolvedFirebaseConfig {
  vapidKey: string;
}

export const FIREBASE_VAPID_KEY: string = String(
  env.VITE_FIREBASE_VAPID_KEY || ''
).trim();

export const firebaseMessagingConfig: FirebaseMessagingResolvedConfig = {
  ...firebaseConfig,
  vapidKey: FIREBASE_VAPID_KEY,
};

export function isMessagingConfigured(): boolean {
  return Boolean(
    isFirebaseConfigured &&
      firebaseMessagingConfig.messagingSenderId &&
      firebaseMessagingConfig.projectId &&
      firebaseMessagingConfig.apiKey
  );
}

export function isVapidConfigured(): boolean {
  return FIREBASE_VAPID_KEY.length >= 20;
}

export function getSafeFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured) return null;
  try {
    return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  } catch {
    return null;
  }
}
