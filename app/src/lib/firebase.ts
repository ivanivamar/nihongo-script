import { registerPlugin } from '@capacitor/core';
import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  signInWithCredential,
  signInWithPopup,
  type Auth,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

import { firebaseConfig } from './firebaseConfig';
import { isNative } from './platform';

/** Native Google sign-in (android/app/src/main/java/app/nihongoscript/NihongoAuthPlugin.java). */
const NihongoAuth = registerPlugin<{
  signIn(): Promise<{ idToken: string; email?: string; name?: string }>;
  signOut(): Promise<void>;
}>('NihongoAuth');

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
// Web: Google sign-in with a popup. Android app: the popup can't run in the WebView, so the
// account comes from Android (Credential Manager) and is handed to Firebase as a credential.
export const auth: Auth = isNative
  ? initializeAuth(app, { persistence: indexedDBLocalPersistence })
  : initializeAuth(app, { persistence: browserLocalPersistence, popupRedirectResolver: browserPopupRedirectResolver });
export const db: Firestore = getFirestore(app);

export async function signInWithGoogle() {
  if (isNative) {
    const { idToken } = await NihongoAuth.signIn();
    await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
    return;
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  await signInWithPopup(auth, provider);
}

export async function signOutGoogle() {
  await auth.signOut();
  if (isNative) await NihongoAuth.signOut().catch(() => undefined);
}
