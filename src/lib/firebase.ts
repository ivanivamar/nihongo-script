import { getApp, getApps, initializeApp } from 'firebase/app';
import { browserLocalPersistence, GoogleAuthProvider, initializeAuth, browserPopupRedirectResolver, signInWithPopup, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

import { firebaseConfig } from './firebaseConfig';

// Web: auth persisted in the browser, Google sign-in with a popup.
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth: Auth = initializeAuth(app, { persistence: browserLocalPersistence, popupRedirectResolver: browserPopupRedirectResolver });
export const db: Firestore = getFirestore(app);

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  await signInWithPopup(auth, provider);
}

export async function signOutGoogle() {
  await auth.signOut();
}

export const googleSignInAvailable = () => true;
