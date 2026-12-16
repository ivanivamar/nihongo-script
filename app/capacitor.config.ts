import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Android app. The web build in dist/ is bundled into the APK; Google sign-in goes through
 * the native NihongoAuth plugin (android/app/src/main/java/app/nihongoscript/NihongoAuthPlugin.java),
 * because Google's web sign-in popup can't run inside an app's WebView.
 */
const config: CapacitorConfig = {
  appId: 'app.nihongoscript',
  appName: 'Nihongo Script',
  webDir: 'dist',
  backgroundColor: '#FAF9F6',
  plugins: {
    SystemBars: {
      // edge-to-edge: the page pads itself with env(safe-area-inset-*) (index.html has viewport-fit=cover)
      insetsHandling: 'native',
      initialViewportFitValueHint: 'cover',
      style: 'LIGHT', // dark status-bar icons on the paper background
    },
  },
};

export default config;
