import { Platform, TextStyle } from 'react-native';

/**
 * Tokens taken from the Nihongo Script design canvas:
 * papel washi #FAF9F6, tinta sumi #1A1A18, un acento bermellón #B3412A (sello).
 * Light theme only (decision 15 dic).
 */
export const colors = {
  paper: '#FAF9F6',
  card: '#FFFFFF',
  ink: '#1A1A18',
  inkSoft: '#22252B',
  text2: '#5F5C56',
  text3: '#6B6862',
  onInkMuted: '#C9C6BF',
  line: '#E7E4DE',
  lineSoft: '#EFECE7',
  sand: '#F1EFEA',
  progressTrack: '#EAE7E1',
  vermilion: '#B3412A',
  vermilionDark: '#8E3220',
  vermilionDeep: '#6E2718',
  vermilionSoft: '#F6E9E4',
  vermilionHighlight: '#F6E1D9',
  vermilionBorder: '#E8C9BF',
  vermilionOnInk: '#E3A08F',
  indigo: '#2E4670',
  indigoSoft: '#E8ECF3',
  indigoBorder: '#C9D2E2',
  indigoDash: '#7F92B4',
  rule: '#EEF0F4',
  margin: '#F2D9D2',
  grey: '#A9A59D',
  scrim: 'rgba(26,26,24,0.32)',
} as const;

export const radius = { sm: 8, md: 12, lg: 14, xl: 18, xxl: 22, pill: 999 } as const;

type Weight = 200 | 300 | 400 | 500;

const nativeSans: Record<Weight, string> = {
  200: 'NotoSansJP_200ExtraLight',
  300: 'NotoSansJP_300Light',
  400: 'NotoSansJP_400Regular',
  500: 'NotoSansJP_500Medium',
};
const nativeSerif: Record<200 | 300, string> = {
  200: 'NotoSerifJP_200ExtraLight',
  300: 'NotoSerifJP_300Light',
};

/** Font style for UI and Japanese text. On web the Google Fonts CSS is used; on Android the bundled files. */
export function sans(weight: Weight = 300): TextStyle {
  if (Platform.OS === 'web') return { fontFamily: "'Noto Sans JP', sans-serif", fontWeight: String(weight) as TextStyle['fontWeight'] };
  return { fontFamily: nativeSans[weight] };
}

/** Noto Serif JP, for hero kanji. */
export function serif(weight: 200 | 300 = 200): TextStyle {
  if (Platform.OS === 'web') return { fontFamily: "'Noto Serif JP', serif", fontWeight: String(weight) as TextStyle['fontWeight'] };
  return { fontFamily: nativeSerif[weight] };
}

export const type = {
  eyebrow: { ...sans(300), fontSize: 11, letterSpacing: 0.66, color: colors.text3 } as TextStyle,
  overline: { ...sans(300), fontSize: 12, letterSpacing: 0.96, color: colors.text3 } as TextStyle,
  caption: { ...sans(300), fontSize: 12, color: colors.text3 } as TextStyle,
  body: { ...sans(300), fontSize: 14, color: colors.ink } as TextStyle,
  bodyMuted: { ...sans(300), fontSize: 13, color: colors.text2 } as TextStyle,
  title: { ...sans(200), fontSize: 28, color: colors.ink } as TextStyle,
};

/** Minimum touch target from the design (44 px). */
export const TOUCH = 44;
