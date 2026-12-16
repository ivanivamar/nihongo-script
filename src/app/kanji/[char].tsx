import { Link, router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { Furigana } from '@/components/Furigana';
import { Icon } from '@/components/Icon';
import { StrokeOrder } from '@/components/StrokeOrder';
import { Button, Eyebrow, Header, Screen, Scroll, Serif, STATUS_LABEL, T } from '@/components/ui';
import { kanjiByChar, plain, useDictionary } from '@/data/dictionary';
import { useStore } from '@/data/store';
import { colors } from '@/theme';

export default function KanjiScreen() {
  const { char: raw } = useLocalSearchParams<{ char: string }>();
  const char = decodeURIComponent(raw ?? '');
  useDictionary();
  const info = kanjiByChar.get(char);
  const { entries, own } = useStore(
    useShallow((s) => ({ entries: s.entries, own: s.entries.find((e) => e.type === 'kanji' && plain(e.text) === char) })),
  );
  const words = useMemo(() => entries.filter((e) => (e.type === 'word' || e.type === 'expression') && plain(e.text).includes(char)), [entries, char]);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Screen>
      <Header
        onBack={back}
        center
        title={`Kanji${own ? ` · ${STATUS_LABEL[own.status]}` : ''}`}
        right={<Button label="Practicar" variant="ghost" height={44} onPress={() => router.push(`/escritura?chars=${encodeURIComponent(char)}`)} />}
      />
      <Scroll contentStyle={{ paddingBottom: 32 }}>
        <View style={{ marginHorizontal: 24, paddingTop: 12, paddingBottom: 14, borderRadius: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, alignItems: 'center' }}>
          <StrokeOrder ch={char} size={200} />
        </View>

        <View style={{ paddingHorizontal: 24, paddingTop: 20, gap: 14 }}>
          <T style={{ fontSize: 22 }}>{info?.meaning ?? own?.meanings.join(', ') ?? 'Sin datos en el diccionario incluido'}</T>
          {info && (
            <>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Eyebrow>ON</Eyebrow>
                  <T style={{ fontSize: 18 }}>{info.on.join('・') || '—'}</T>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Eyebrow>KUN</Eyebrow>
                  <T style={{ fontSize: 18 }}>{info.kun.join('\n') || '—'}</T>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <View style={{ height: 32, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <T style={{ fontSize: 18 }}>{info.radical}</T>
                  <T style={{ fontSize: 13, color: colors.text2 }}>radical</T>
                </View>
                {info.components?.filter((c) => c !== info.radical).map((c) => (
                  <View key={c} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Icon name="plus" size={14} color={colors.text3} />
                    <View style={{ height: 32, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, justifyContent: 'center' }}>
                      <T style={{ fontSize: 18 }}>{c}</T>
                    </View>
                  </View>
                ))}
                <T style={{ marginLeft: 'auto', fontSize: 12, color: colors.text2 }}>{info.strokes} trazos{info.grade ? ` · ${info.grade <= 6 ? `${info.grade}.º de primaria` : info.grade === 8 ? 'jōyō secundaria' : 'jinmeiyō'}` : ''}</T>
              </View>
            </>
          )}
        </View>

        <View style={{ paddingHorizontal: 24, paddingTop: 20, gap: 4 }}>
          <Eyebrow>TUS PALABRAS</Eyebrow>
          {words.length === 0 && <T style={{ fontSize: 13, color: colors.text3, paddingVertical: 8 }}>Aún no tienes palabras con este kanji.</T>}
          {words.map((w, i) => (
            <Link key={w.id} href={`/entrada/${w.id}`} asChild>
              <Pressable accessibilityRole="link" style={{ paddingVertical: 8, borderBottomWidth: i === words.length - 1 ? 0 : 1, borderColor: colors.lineSoft, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
                <Furigana text={w.text} size={18} />
                <T style={{ fontSize: 13, color: colors.text2, flexShrink: 1 }} numberOfLines={1}>
                  {w.meanings[0]}
                </T>
              </Pressable>
            </Link>
          ))}
        </View>

        {info?.lookalikes?.length ? (
          <View style={{ paddingHorizontal: 24, paddingTop: 16, flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Eyebrow>SE PARECE A</Eyebrow>
            {info.lookalikes.map((l) => (
              <View key={l.char} style={{ height: 40, paddingHorizontal: 12, borderRadius: 10, backgroundColor: colors.vermilionSoft, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Serif style={{ fontSize: 22 }}>{l.char}</Serif>
                <T style={{ fontSize: 13, color: colors.vermilionDark }}>{l.meaning}</T>
              </View>
            ))}
          </View>
        ) : null}
        {own && (
          <View style={{ paddingHorizontal: 24, paddingTop: 20 }}>
            <Link href={`/entrada/${own.id}`}>
              <Furigana text={`Ver la entrada de ${char}`} size={13} color={colors.text2} ruby="hide" />
            </Link>
          </View>
        )}
      </Scroll>
    </Screen>
  );
}
