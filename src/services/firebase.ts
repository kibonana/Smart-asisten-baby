import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import defaultFirebaseConfig from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface ResolvedFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId: string;
}

const env: Record<string, unknown> =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env as Record<string, unknown>)
    : {};

export const firebaseConfig: ResolvedFirebaseConfig = {
  apiKey: String(env.VITE_FIREBASE_API_KEY || defaultFirebaseConfig.apiKey || '').trim(),
  authDomain: String(env.VITE_FIREBASE_AUTH_DOMAIN || defaultFirebaseConfig.authDomain || '').trim(),
  projectId: String(env.VITE_FIREBASE_PROJECT_ID || defaultFirebaseConfig.projectId || '').trim(),
  storageBucket: String(
    env.VITE_FIREBASE_STORAGE_BUCKET || defaultFirebaseConfig.storageBucket || ''
  ).trim(),
  messagingSenderId: String(
    env.VITE_FIREBASE_MESSAGING_SENDER_ID || defaultFirebaseConfig.messagingSenderId || ''
  ).trim(),
  appId: String(env.VITE_FIREBASE_APP_ID || defaultFirebaseConfig.appId || '').trim(),
  firestoreDatabaseId: String(
    env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
      defaultFirebaseConfig.firestoreDatabaseId ||
      '(default)'
  ).trim(),
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.appId &&
    firebaseConfig.projectId !== 'remixed-project-id'
);

export const app: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

let firestoreDb: Firestore;
try {
  firestoreDb = initializeFirestore(
    app,
    {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  firestoreDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db: Firestore = firestoreDb;
export const auth: Auth = getAuth(app);

export function isFirestorePermissionError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    const msg = String(error || '').toLowerCase();
    return msg.includes('missing or insufficient permissions') || msg.includes('permission-denied');
  }
  const code = String((error as { code?: unknown }).code || '').toLowerCase();
  const message = String((error as { message?: unknown }).message || '').toLowerCase();
  return (
    code === 'permission-denied' ||
    code === 'firestore/permission-denied' ||
    message.includes('missing or insufficient permissions') ||
    message.includes('permission-denied')
  );
}

export function isFirestoreOfflineError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    const msg = String(error || '').toLowerCase();
    return (
      msg.includes('client is offline') ||
      msg.includes('unavailable') ||
      msg.includes('network') ||
      msg.includes('failed to fetch')
    );
  }
  const code = String((error as { code?: unknown }).code || '').toLowerCase();
  const message = String((error as { message?: unknown }).message || '').toLowerCase();
  return (
    code === 'unavailable' ||
    code === 'firestore/unavailable' ||
    message.includes('client is offline') ||
    message.includes('unavailable') ||
    message.includes('network')
  );
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  if (!isFirebaseConfigured) return false;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}
