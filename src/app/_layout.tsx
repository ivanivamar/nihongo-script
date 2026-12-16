import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useStore } from '@/data/store';
import { colors } from '@/theme';
import { appFonts } from '@/theme/fonts';
import { flushExplainQueue } from '@/lib/gemini';
import { loadDictionary } from '@/data/dictionary';
import { kvgRecognizer } from '@/lib/recognize';
import { setRecognizer } from '@/lib/recognizer';
import { SignIn } from '@/components/SignIn';
import { DesktopShell } from '@/components/ui';
import { WebShell } from '@/components/WebShell';
import { startSync, useAuthUser } from '@/lib/sync';

/** On web the Google Fonts CSS (subset per glyph) is far lighter than bundling ~35 MB of TTFs. */
function useWebFonts() {
  useEffect(() => {
    if (Platform.OS !== 'web' || document.getElementById('ns-fonts')) return;
    const link = document.createElement('link');
    link.id = 'ns-fonts';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@200;300;400;500&family=Noto+Serif+JP:wght@200;300&display=swap';
    document.head.appendChild(link);
    document.documentElement.lang = 'es';
    const style = document.createElement('style');
    style.textContent = '@media print { [data-print-hide="true"] { display: none !important; } body { background: #fff !important; } }';
    document.head.appendChild(style);
    document.body.style.backgroundColor = colors.paper;
  }, []);
}

export default function RootLayout() {
  useWebFonts();
  const [fontsLoaded] = useFonts(appFonts);
  const hydrated = useStore((s) => s.hydrated);
  const user = useAuthUser();
  useEffect(() => {
    startSync();
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    flushExplainQueue();
    loadDictionary().then(() => useStore.getState().reenrich());
    setRecognizer(kvgRecognizer);
  }, [hydrated]);

  // Blank while fonts, local data or the auth state load.
  if ((!fontsLoaded && Platform.OS !== 'web') || !hydrated || (user === undefined)) return <View style={{ flex: 1, backgroundColor: colors.paper }} />;
  // The app needs the account: nothing else is reachable until someone signs in.
  if (!user)
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <SignIn />
      </SafeAreaProvider>
    );

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <DesktopShell.Provider value={desktopShell}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper }, animation: 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="clase/empezar" options={{ presentation: 'transparentModal', animation: 'fade' }} />
        <Stack.Screen name="clase/seccion" options={{ presentation: 'transparentModal', animation: 'fade' }} />
      </Stack>
      </DesktopShell.Provider>
    </SafeAreaProvider>
  );
}

const desktopShell = (children: React.ReactNode) => <WebShell>{children}</WebShell>;
