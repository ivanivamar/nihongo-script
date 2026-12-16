import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Header, Screen, Serif, T, useWide } from '@/components/ui';
import { googleSignInAvailable } from '@/lib/firebase';
import { signIn, useAuthUser } from '@/lib/sync';
import { colors } from '@/theme';

/** Sign-in: one personal account, Google only (no passwords). */
export default function SignIn() {
  const wide = useWide();
  const user = useAuthUser();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = () => (router.canGoBack() ? router.back() : router.replace('/'));

  useEffect(() => {
    if (user) done();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      await signIn();
    } catch (e) {
      const msg = String((e as Error)?.message ?? e);
      setError(/popup-closed|cancel/i.test(msg) ? 'Has cerrado la ventana de Google antes de terminar.' : msg.replace(/^Firebase: /, ''));
    } finally {
      setBusy(false);
    }
  };

  const form = (
    <View style={{ width: '100%', maxWidth: 360, gap: 18 }}>
      <View style={{ gap: 4 }}>
        <T weight={200} accessibilityRole="header" style={{ fontSize: 30 }}>
          Entrar
        </T>
        <T style={{ fontSize: 14, color: colors.text2 }}>Usa la misma cuenta en el móvil y en el ordenador para tener tus clases en los dos.</T>
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={busy || !googleSignInAvailable()}
        onPress={go}
        style={({ pressed }) => ({ height: 52, borderRadius: 26, backgroundColor: colors.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, opacity: pressed || busy ? 0.8 : googleSignInAvailable() ? 1 : 0.4 })}
      >
        {busy ? <ActivityIndicator color={colors.paper} /> : <GoogleMark />}
        <T weight={400} style={{ fontSize: 15, color: colors.paper }}>
          Continuar con Google
        </T>
      </Pressable>
      {!googleSignInAvailable() && (
        <T style={{ fontSize: 12, color: colors.vermilionDark }}>Esta compilación de Android aún no tiene configurado el inicio con Google (falta el Web client ID; ver README).</T>
      )}
      {error && (
        <View accessibilityRole="alert" style={{ padding: 12, borderRadius: 12, backgroundColor: colors.vermilionSoft }}>
          <T style={{ fontSize: 13, color: colors.vermilionDeep }}>{error}</T>
        </View>
      )}
      <T style={{ fontSize: 12, color: colors.text3 }}>Sin contraseñas. Si no entras, la app sigue funcionando y guarda todo en este dispositivo.</T>
    </View>
  );

  if (wide) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.paper }}>
        <View style={{ flex: 1, backgroundColor: colors.ink, padding: 56, justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 6, backgroundColor: colors.vermilion, alignItems: 'center', justifyContent: 'center' }}>
              <Serif weight={300} style={{ fontSize: 24, color: colors.paper }}>
                書
              </Serif>
            </View>
            <T style={{ fontSize: 18, color: colors.paper }}>
              日本語<T style={{ fontSize: 18, color: colors.vermilionOnInk }}>·</T>Script
            </T>
          </View>
          <View style={{ gap: 6 }}>
            <Serif style={{ fontSize: 56, lineHeight: 72, color: colors.paper }}>毎日、少しずつ。</Serif>
            <T style={{ fontSize: 15, color: colors.onInkMuted }}>cada día, poco a poco</T>
          </View>
          <View style={{ gap: 12 }}>
            <T style={{ fontSize: 17, color: colors.paper }}>Tu cuaderno de clase de japonés.</T>
            {[
              ['書', 'Escribe a mano en clase, en el móvil.'],
              ['整', 'Ordena y repasa la lección en el ordenador.'],
              ['復', 'Repite lo que te cuesta, cuando toca.'],
            ].map(([k, t]) => (
              <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Serif style={{ fontSize: 22, color: colors.vermilionOnInk }}>{k}</Serif>
                <T style={{ fontSize: 14, color: colors.onInkMuted }}>{t}</T>
              </View>
            ))}
          </View>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40, gap: 32 }}>
          {form}
          <Pressable accessibilityRole="link" onPress={done}>
            <T style={{ fontSize: 12, color: colors.text3 }}>Uso personal · sin compartir · funciona sin conexión · volver</T>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <Screen>
      <Header onBack={done} />
      <View style={{ flex: 1, paddingHorizontal: 28, justifyContent: 'center', alignItems: 'center', gap: 36 }}>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <View style={{ width: 56, height: 56, borderRadius: 8, backgroundColor: colors.vermilion, alignItems: 'center', justifyContent: 'center' }}>
            <Serif weight={300} style={{ fontSize: 34, color: colors.paper }}>
              書
            </Serif>
          </View>
          <T style={{ fontSize: 18 }}>
            日本語<T style={{ fontSize: 18, color: colors.vermilion }}>·</T>Script
          </T>
          <T style={{ fontSize: 13, color: colors.text3 }}>毎日、少しずつ · cada día, poco a poco</T>
        </View>
        {form}
      </View>
    </Screen>
  );
}

function GoogleMark() {
  return (
    <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={14} height={14} viewBox="0 0 48 48">
        <Path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.7 17.8 9.5 24 9.5z" />
        <Path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.1z" />
        <Path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z" />
        <Path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.2-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
      </Svg>
    </View>
  );
}
