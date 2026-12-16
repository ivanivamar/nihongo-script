import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

import { Serif, T, useWide } from '@/components/ui';
import { googleSignInAvailable } from '@/lib/firebase';
import { signIn } from '@/lib/sync';
import { colors } from '@/theme';

// Grid-paper palette from the SignIn / SignInWeb artboards.
const PAPER = '#FBF7F2';
const GRID = '#EED9D0';
const BORDER = '#DAD6CF';

/** Sign-in gate: the app needs the account (Google only, no passwords); shown until someone is signed in. */
export function SignIn() {
  const wide = useWide();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    <View style={{ gap: 14 }}>
      <Pressable
        accessibilityRole="button"
        disabled={busy || !googleSignInAvailable()}
        onPress={go}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
          height: 52,
          borderRadius: 26,
          borderWidth: 1,
          borderColor: BORDER,
          backgroundColor: pressed || hovered ? colors.paper : colors.card,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          opacity: googleSignInAvailable() ? 1 : 0.5,
        })}
      >
        {busy ? <ActivityIndicator color={colors.ink} /> : <GoogleMark />}
        <T weight={400} style={{ fontSize: 15 }}>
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
      <T style={{ fontSize: 12, lineHeight: 19, color: colors.text3, textAlign: 'center' }}>Sin contraseñas: entras con tu cuenta de Google.</T>
    </View>
  );

  if (wide) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.card }} contentContainerStyle={{ flexGrow: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'stretch' }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 560, minWidth: 0, minHeight: 860, paddingVertical: 64, paddingHorizontal: 72, justifyContent: 'space-between', gap: 40, borderRightWidth: 1, borderColor: GRID }}>
          <GridPaper />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
            <Seal size={56} fontSize={34} />
            <T weight={200} style={{ fontSize: 26 }}>
              日本語<T weight={200} style={{ fontSize: 26, color: colors.vermilion }}>·</T>Script
            </T>
          </View>
          <View style={{ position: 'absolute', right: 88, top: 64, flexDirection: 'row', gap: 22, alignItems: 'flex-start' }} accessibilityLabel="毎日、少しずつ。 cada día, poco a poco">
            <VerticalLatin text="cada día, poco a poco" size={12} spacing={2.9} style={{ marginTop: 8 }} />
            <VerticalJa text="毎日、少しずつ。" size={88} lineHeight={1.05} />
          </View>
          <View style={{ gap: 24, maxWidth: 360, paddingVertical: 24, paddingHorizontal: 28, backgroundColor: colors.card, borderWidth: 1, borderColor: GRID, borderRadius: 4 }}>
            <T weight={200} style={{ fontSize: 22, lineHeight: 33 }}>
              Tu cuaderno de clase de japonés.
            </T>
            <View style={{ gap: 12 }}>
              {[
                ['書', 'Escribe a mano en clase, en el móvil.'],
                ['整', 'Ordena y repasa la lección en el ordenador.'],
                ['復', 'Repite lo que te cuesta, cuando toca.'],
              ].map(([k, t]) => (
                <View key={k} style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
                  <Serif style={{ fontSize: 22, width: 26, color: colors.vermilion }} accessibilityElementsHidden importantForAccessibility="no">
                    {k}
                  </Serif>
                  <T style={{ fontSize: 14, color: colors.text2, flexShrink: 1 }}>{t}</T>
                </View>
              ))}
            </View>
          </View>
        </View>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 440, minWidth: 0, paddingVertical: 72, paddingHorizontal: 40, alignItems: 'center', justifyContent: 'center', gap: 40 }}>
          <View style={{ width: '100%', maxWidth: 380, gap: 28 }}>
            <View style={{ gap: 4 }}>
              <T weight={200} accessibilityRole="header" style={{ fontSize: 30 }}>
                Entrar
              </T>
              <T style={{ fontSize: 14, color: colors.text2 }}>Usa la misma cuenta que en el móvil.</T>
            </View>
            {form}
          </View>
          <T style={{ fontSize: 12, color: colors.text3 }}>Uso personal · sin compartir</T>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.card }} contentContainerStyle={{ flexGrow: 1 }}>
      <View style={{ height: 380 + insets.top, borderBottomWidth: 1, borderColor: GRID }}>
        <GridPaper />
        <View style={{ position: 'absolute', left: 32, top: 64 + insets.top }}>
          <Seal size={60} fontSize={36} />
        </View>
        <View style={{ position: 'absolute', left: 32, bottom: 34, gap: 6 }}>
          <T weight={200} accessibilityRole="header" style={{ fontSize: 30 }}>
            日本語<T weight={200} style={{ fontSize: 30, color: colors.vermilion }}>·</T>Script
          </T>
          <T style={{ fontSize: 14, color: colors.text2 }}>Tu cuaderno de clase de japonés</T>
        </View>
        <View style={{ position: 'absolute', right: 28, top: 40 + insets.top, flexDirection: 'row', gap: 12, alignItems: 'flex-start' }} accessibilityLabel="毎日、少しずつ。 cada día, poco a poco">
          <VerticalLatin text="cada día, poco a poco" size={11} spacing={2.2} style={{ marginTop: 6 }} />
          <VerticalJa text="毎日、少しずつ。" size={34} lineHeight={1.1} />
        </View>
      </View>
      <View style={{ flex: 1, paddingTop: 30, paddingHorizontal: 28, paddingBottom: 24 + insets.bottom }}>
        {form}
        <T style={{ marginTop: 'auto', paddingTop: 24, fontSize: 11, lineHeight: 18, color: colors.text3, textAlign: 'center' }}>Solo para ti · nada compartido</T>
      </View>
    </ScrollView>
  );
}

/** Faint vermilion grid paper (44 px squares) filling the parent. */
function GridPaper() {
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: PAPER }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id="ns-grid" width={44} height={44} patternUnits="userSpaceOnUse">
            <Path d="M0 0.5H44M0.5 0V44" stroke={GRID} strokeWidth={1} fill="none" />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#ns-grid)" />
      </Svg>
    </View>
  );
}

/** The 書 seal: vermilion tile, slightly turned, with a paper gap and a thin outer ring. */
function Seal({ size, fontSize }: { size: number; fontSize: number }) {
  return (
    <View
      style={{ padding: 3, borderRadius: 13, borderWidth: 1, borderColor: colors.vermilion, backgroundColor: PAPER, transform: [{ rotate: '-4deg' }], alignSelf: 'flex-start' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={{ width: size, height: size, borderRadius: 10, backgroundColor: colors.vermilion, alignItems: 'center', justifyContent: 'center' }}>
        <Serif weight={300} style={{ fontSize, lineHeight: fontSize * 1.2, color: colors.paper }}>
          書
        </Serif>
      </View>
    </View>
  );
}

// In tategaki 、 and 。 sit in the top-right of their cell; horizontal fonts draw them bottom-left.
const PUNCT = new Set(['、', '。']);

/** Japanese set top-to-bottom, one character per cell (works on Android and web alike). */
function VerticalJa({ text, size, lineHeight }: { text: string; size: number; lineHeight: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size * 1.05, alignItems: 'center' }}>
      {[...text].map((c, i) => (
        <Serif
          key={i}
          style={[
            { fontSize: size, lineHeight: size * lineHeight, height: size * lineHeight, textAlign: 'center' },
            PUNCT.has(c) && { transform: [{ translateX: size * 0.55 }, { translateY: -size * 0.45 }] },
          ]}
        >
          {c}
        </Serif>
      ))}
    </View>
  );
}

/** Latin text turned 90° clockwise, as vertical-rl lays it out. */
function VerticalLatin({ text, size, spacing, style }: { text: string; size: number; spacing: number; style?: ViewStyle }) {
  const [w, setW] = useState(0);
  const line = Math.round(size * 1.5);
  const textStyle = { fontSize: size, lineHeight: line, letterSpacing: spacing, color: colors.vermilionDark };
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ width: line, height: w }, style]}>
      {/* Invisible copy in an unconstrained box: re-measures when the web font arrives. */}
      <View style={{ position: 'absolute', left: 0, top: 0, width: 2000, height: line, alignItems: 'flex-start', opacity: 0 }} pointerEvents="none">
        <T onLayout={(e) => setW(Math.ceil(e.nativeEvent.layout.width) + 1)} style={textStyle}>
          {text}
        </T>
      </View>
      {w > 0 && (
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: w,
            height: line,
            // Turning about its centre, then moving that centre to (line/2, w/2) fills the column.
            transform: [{ translateX: line / 2 - w / 2 }, { translateY: w / 2 - line / 2 }, { rotate: '90deg' }],
          }}
        >
          <T numberOfLines={1} style={textStyle}>
            {text}
          </T>
        </View>
      )}
    </View>
  );
}

function GoogleMark() {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={18} height={18} viewBox="0 0 48 48">
        <Path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.7 17.8 9.5 24 9.5z" />
        <Path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.1z" />
        <Path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z" />
        <Path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.2-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
      </Svg>
    </View>
  );
}
