import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

import { firebaseConfig, GOOGLE_WEB_CLIENT_ID } from './firebaseConfig';

// Android: auth persisted with AsyncStorage; Google sign-in through the native
// Google account picker, then handed to Firebase as a credential.
// getReactNativePersistence exists in Firebase's React Native build but not in its web typings.
const { getReactNativePersistence } = FirebaseAuth as unknown as { getReactNativePersistence: (s: typeof AsyncStorage) => FirebaseAuth.Persistence };

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth: FirebaseAuth.Auth = FirebaseAuth.initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
export const db: Firestore = getFirestore(app);

type GoogleSigninModule = typeof import('@react-native-google-signin/google-signin');
let configured = false;

/** Loaded on demand: the native module isn't in Expo Go, and the app must still start there. */
function loadGoogle(): GoogleSigninModule['GoogleSignin'] | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('@react-native-google-signin/google-signin') as GoogleSigninModule).GoogleSignin;
  } catch {
    return null;
  }
}

export async function signInWithGoogle() {
  if (!GOOGLE_WEB_CLIENT_ID) throw new Error('Falta EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: mira el README, sección Sincronización.');
  const GoogleSignin = loadGoogle();
  if (!GoogleSignin) throw new Error('El inicio con Google necesita una compilación de desarrollo (npx expo run:android); Expo Go no lo incluye.');
  if (!configured) {
    GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
    configured = true;
  }
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const res = await GoogleSignin.signIn();
  if (res.type !== 'success' || !res.data.idToken) throw new Error('Inicio de sesión cancelado.');
  await FirebaseAuth.signInWithCredential(auth, FirebaseAuth.GoogleAuthProvider.credential(res.data.idToken));
}

export async function signOutGoogle() {
  await auth.signOut();
  try {
    await loadGoogle()?.signOut();
  } catch {
    // not signed in with Google on this device
  }
}

export const googleSignInAvailable = () => !!GOOGLE_WEB_CLIENT_ID;
