import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

// Konfigurasi Firebase diambil dari environment variable Vite.
// Dapatkan nilai-nilainya di: Firebase Console -> Project Settings -> Your apps -> SDK setup.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

// Initialize with dummy values if empty to avoid crash, but log a warning.
if (!isFirebaseConfigured) {
  console.warn(
    'Firebase config is missing. Please add VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, ' +
      'VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID ' +
      'and VITE_FIREBASE_APP_ID to your .env file. See FIREBASE_GUIDE.md.'
  );
}

export const app = initializeApp(
  isFirebaseConfigured
    ? firebaseConfig
    : {
        apiKey: 'placeholder-api-key',
        authDomain: 'placeholder.firebaseapp.com',
        projectId: 'placeholder-project',
        storageBucket: 'placeholder-project.appspot.com',
        messagingSenderId: '000000000000',
        appId: '1:000000000000:web:placeholder',
      }
);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export { isFirebaseConfigured };

/**
 * Login dengan akun Google.
 * Utamakan popup; jika popup diblokir peramban, jatuhkan ke redirect penuh halaman.
 */
export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    const retriable = [
      'auth/popup-blocked',
      'auth/operation-not-supported-in-this-environment',
    ];
    if (retriable.includes(err?.code)) {
      await signInWithRedirect(auth, provider);
      return;
    }
    throw err;
  }
}

// Error login via redirect (fallback kalau popup diblokir) diteruskan ke UI
// lewat onGoogleRedirectError supaya tampil di layar, bukan cuma di console.
let pendingRedirectError = null;
let redirectErrorHandler = null;

export function onGoogleRedirectError(handler) {
  redirectErrorHandler = handler;
  if (pendingRedirectError && handler) {
    const err = pendingRedirectError;
    pendingRedirectError = null;
    handler(err);
  }
}

getRedirectResult(auth).catch((err) => {
  console.error('Google sign-in redirect error:', err);
  if (redirectErrorHandler) redirectErrorHandler(err);
  else pendingRedirectError = err;
});
