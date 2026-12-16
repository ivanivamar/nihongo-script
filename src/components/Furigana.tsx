import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextStyle, View } from 'react-native';

import { parseFurigana } from '@/lib/furigana';
import { colors, sans, serif } from '@/theme';

type Props = {
  text: string;
  size?: number;
  weight?: 200 | 300 | 400;
  color?: string;
  serifFont?: boolean;
  /** show: always; hide: never (no space reserved); tap: reserved space, tap a word to reveal. */
  ruby?: 'show' | 'hide' | 'tap';
  rubyColor?: string;
  style?: TextStyle;
  align?: 'left' | 'center';
};

/**
 * Furigana text: kanji with kana above, built from columns so it works the
 * same on Android and web. Plain text is split per character so long
 * sentences wrap naturally.
 */
export function Furigana({
  text,
  size = 18,
  weight = 300,
  color = colors.ink,
  serifFont,
  ruby = 'show',
  rubyColor = colors.text3,
  align = 'left',
  style,
}: Props) {
  const segs = useMemo(() => parseFurigana(text), [text]);
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const anyRuby = segs.some((s) => s.ruby);
  const rubySize = Math.max(8, Math.round(size * 0.45));
  const rubyH = ruby === 'hide' || !anyRuby ? 0 : Math.round(rubySize * 1.35);
  const font = serifFont ? serif(weight === 300 ? 300 : 200) : sans(weight);

  return (
    <View
      style={[styles.row, align === 'center' && { justifyContent: 'center' }]}
      accessible
      accessibilityLabel={segs.map((s) => s.base).join('')}
    >
      {segs.map((s, i) => {
        const show = ruby === 'show' || (ruby === 'tap' && revealed[i]);
        // The reading sits above its base without widening it, so 働 is not pushed apart by はたら.
        const col = (
          <View style={[styles.col, { paddingTop: rubyH }]}>
            {rubyH > 0 && s.ruby && show && (
              <Text
                style={[
                  sans(300),
                  styles.ruby,
                  { fontSize: rubySize, lineHeight: rubyH, height: rubyH, color: rubyColor, letterSpacing: rubySize * 0.04 },
                ]}
              >
                {s.ruby}
              </Text>
            )}
            {/* Hidden reading: a faint dashed line marks where it goes (tap to reveal). */}
            {rubyH > 0 && s.ruby && !show && ruby === 'tap' && (
              <View style={{ position: 'absolute', top: rubyH - 4, left: 2, right: 2, borderBottomWidth: 1, borderStyle: 'dashed', borderColor: '#C9C6BF' }} />
            )}
            <Text style={[font, { fontSize: size, lineHeight: Math.round(size * 1.35), color }, style]}>{s.base}</Text>
          </View>
        );
        if (ruby === 'tap' && s.ruby) {
          return (
            <Pressable key={i} onPress={() => setRevealed((r) => ({ ...r, [i]: !r[i] }))} accessibilityLabel={`Mostrar lectura de ${s.base}`}>
              {col}
            </Pressable>
          );
        }
        return <View key={i}>{col}</View>;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' },
  col: { alignItems: 'center', overflow: 'visible' },
  ruby: { position: 'absolute', top: 0, left: '50%', width: 160, marginLeft: -80, textAlign: 'center' },
});
