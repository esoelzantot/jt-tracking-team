import { deleteApp, getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, inMemoryPersistence, initializeAuth, type Auth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/** When no Firebase config is present the app runs in local demo mode (browser storage only). */
export const firebaseEnabled = Boolean(config.apiKey && config.projectId);

/** Local testing against `firebase emulators:start` instead of the live project. */
const useEmulators = process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === "1";
const AUTH_EMULATOR = "http://127.0.0.1:9099";

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;

export function getFirebase() {
  if (!firebaseEnabled) return null;
  if (!app) {
    const fresh = getApps().length === 0;
    app = fresh ? initializeApp(config) : getApp();
    // Offline cache: after the first load, search works instantly even on a slow connection.
    db = fresh
      ? initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
      : getFirestore(app);
    auth = getAuth(app);
    if (fresh && useEmulators) {
      connectFirestoreEmulator(db, "127.0.0.1", 8080);
      connectAuthEmulator(auth, AUTH_EMULATOR, { disableWarnings: true });
    }
  }
  return { app, db: db!, auth: auth! };
}

/**
 * Runs `fn` with a second, throwaway Auth instance. Creating an account signs that instance in
 * as the new user, so the admin's own session is left alone.
 */
export async function withSecondaryAuth<T>(fn: (auth: Auth) => Promise<T>): Promise<T> {
  const second = initializeApp(config, `accounts-${Date.now()}`);
  try {
    const secondAuth = initializeAuth(second, { persistence: inMemoryPersistence });
    if (useEmulators) connectAuthEmulator(secondAuth, AUTH_EMULATOR, { disableWarnings: true });
    return await fn(secondAuth);
  } finally {
    await deleteApp(second);
  }
}
