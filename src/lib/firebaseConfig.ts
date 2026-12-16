/**
 * Firebase web config for the nihongo-script project. These values identify the
 * project; they are not secrets (Firebase says to keep them in code). Access is
 * protected by firestore.rules: each user can only read and write users/{their uid}/….
 * GitHub's secret scanning flags the apiKey anyway; that alert is a false positive.
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyDJ3z3gvOskm7Vf58ee7_PYzy9Sv69kwz0',
  authDomain: 'nihongo-script.firebaseapp.com',
  projectId: 'nihongo-script',
  storageBucket: 'nihongo-script.firebasestorage.app',
  messagingSenderId: '994756551834',
  appId: '1:994756551834:web:9d07321157d8d1bb9a6b23',
};

/**
 * OAuth "Web client ID" for Google sign-in on Android (Firebase console ›
 * Authentication › Sign-in method › Google › Web SDK configuration). Needed only
 * for the Android build; the web uses a popup and doesn't need it.
 */
export const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
