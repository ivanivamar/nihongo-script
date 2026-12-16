import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Furigana } from '@/components/Furigana';
import { Button, EmptyState, Eyebrow, IconButton, Screen, Scroll, T } from '@/components/ui';
import { findWord, plain, useDictionary } from '@/data/dictionary';
import { useStore } from '@/data/store';
import type { Entry } from '@/data/types';
import { tokenize } from '@/lib/tokenize';
import { colors } from '@/theme';

/**
 * Reading practice: handout sentences without furigana. Pressing and holding a word
 * looks it up, which counts as help; then grade No pude / Con ayuda / Sin ayuda.
 */
export default function ReadingPractice() {
  const { ids } = useLocalSearchParams<{ ids?: string }>();
  useDictionary();
  const { entries, lessons, gradeEntry, addEntry } = useStore.getState();
  const list = useMemo<Entry[]>(() => {
    const wanted = ids ? ids.split(',') : [];
    const all = useStore.getState().entries.filter((e) => e.type === 'sentence');
    return wanted.length ? (wanted.map((id) => all.find((e) => e.id === id)).filter(Boolean) as Entry[]) : all;
  }, [ids]);
  const [i, setI] = useState(0);
  const [looked, setLooked] = useState<string[]>([]);
  const [shown, setShown] = useState<string | null>(null);
  const [reveal, setReveal] = useState(false);
  const [results, setResults] = useState<number[]>([]);
  const exit = () => (router.canGoBack() ? router.back() : router.replace('/repasar'));

  const entry = list[i];
  const lesson = lessons.find((l) => l.id === entry?.lessonId);
  const tokens = useMemo(() => (entry ? tokenize(plain(entry.text), entries.map((e) => e.text)) : []), [entry, entries]);

  if (!list.length) {
    return (
      <Screen>
        <View style={{ height: 64, paddingHorizontal: 12, justifyContent: 'center' }}>
          <IconButton icon="back" label="Volver" onPress={exit} />
        </View>
        <EmptyState glyph="読" title="Aún no hay frases" body="Las frases de la hoja que apuntes en clase aparecerán aquí para leerlas sin furigana." />
      </Screen>
    );
  }
  if (!entry) {
    const counts = [1, 2, 3].map((g) => results.filter((r) => r === g).length);
    return (
      <Screen>
        <EmptyState glyph="済" title="Lectura terminada" body={`Sin ayuda ${counts[2]} · con ayuda ${counts[1]} · no pude ${counts[0]}`}>
          <Button label="Hecho" variant="primary" onPress={exit} />
        </EmptyState>
      </Screen>
    );
  }

  const helped = looked.length > 0 || reveal;
  const grade = (g: 1 | 2 | 3) => {
    const value = helped && g === 3 ? 2 : g;
    gradeEntry(entry.id, value);
    setResults((r) => [...r, value]);
    setLooked([]);
    setShown(null);
    setReveal(false);
    setI(i + 1);
  };
  const shownWord = shown ? findWord(shown) : undefined;

  return (
    <Screen>
      <View style={{ height: 64, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <IconButton icon="back" label="Volver" onPress={exit} />
        <View>
          <T weight={400} style={{ fontSize: 16 }}>
            Leer frases
          </T>
          <T style={{ fontSize: 11, color: colors.text3 }}>
            {lesson ? `Lección ${lesson.number} · ` : ''}
            {i + 1} de {list.length}
          </T>
        </View>
        <T style={{ marginLeft: 'auto', paddingRight: 8, fontSize: 12, color: colors.text3 }}>sin furigana</T>
      </View>
      <View style={{ paddingHorizontal: 24 }}>
        <View style={{ height: 3, borderRadius: 2, backgroundColor: colors.progressTrack }}>
          <View style={{ width: `${(i / list.length) * 100}%`, height: 3, borderRadius: 2, backgroundColor: colors.ink }} />
        </View>
      </View>

      <Scroll style={{ marginTop: 20, marginHorizontal: 20, borderRadius: 24, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line }} contentStyle={{ padding: 24, gap: 18, flexGrow: 1 }}>
        <Eyebrow>FRASE DE LA HOJA · LEE EN VOZ ALTA</Eyebrow>
        {reveal ? (
          <View style={{ gap: 10 }}>
            <Furigana text={entry.text} size={24} />
            {entry.meanings[0] ? <T style={{ fontSize: 15, color: colors.text2 }}>{entry.meanings[0]}</T> : <T style={{ fontSize: 13, color: colors.text3 }}>Sin traducción guardada.</T>}
          </View>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {tokens.flatMap((tk, k) => {
              // Only kanji words can be looked up; kana is split so the sentence wraps naturally.
              if (!/[\u3400-\u9fff]/.test(tk.text))
                return Array.from(tk.text).map((ch, c) => (
                  <T key={`${k}-${c}`} style={{ fontSize: 24, lineHeight: 50 }}>
                    {ch}
                  </T>
                ));
              const on = looked.includes(tk.text);
              return [
                <Pressable
                  key={k}
                  onLongPress={() => {
                    setLooked((l) => (l.includes(tk.text) ? l : [...l, tk.text]));
                    setShown(tk.text);
                    const w = findWord(tk.text);
                    addEntry({ type: 'word', text: w?.text ?? tk.text, lookedUp: true, examples: [{ jp: entry.text, source: 'class' }] });
                  }}
                  delayLongPress={350}
                  accessibilityHint="Mantén pulsado para consultar"
                >
                  <T style={[{ fontSize: 24, lineHeight: 50 }, on && { backgroundColor: colors.vermilionHighlight, borderRadius: 3 }]}>{tk.text}</T>
                </Pressable>,
              ];
            })}
          </View>
        )}
        {shown && !reveal && (
          <View accessibilityLabel={`Consulta de ${shown}`} style={{ alignSelf: 'flex-start', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.ink, gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
              <Furigana text={shownWord?.text ?? shown} size={20} color={colors.paper} rubyColor={colors.onInkMuted} />
              <T style={{ fontSize: 13, color: colors.paper }}>{shownWord?.meanings.slice(0, 2).join(', ') ?? 'no está en el diccionario'}</T>
            </View>
            <T style={{ fontSize: 11, color: colors.vermilionOnInk }}>consultada · cuenta como ayuda</T>
          </View>
        )}
        <View style={{ marginTop: 'auto', gap: 10 }}>
          {!reveal && <T style={{ fontSize: 12, color: colors.text3 }}>Mantén pulsada una palabra si no la sabes leer.</T>}
          {!reveal && <Button label="Mostrar lectura y traducción" style={{ backgroundColor: colors.paper }} onPress={() => setReveal(true)} />}
        </View>
      </Scroll>

      <View style={{ paddingTop: 16, paddingHorizontal: 20, paddingBottom: 24, gap: 8 }}>
        <T style={{ fontSize: 12, color: colors.text2, textAlign: 'center' }}>¿Cómo la has leído?</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label="No pude" height={56} style={{ flex: 1, borderRadius: 14, borderColor: colors.vermilionBorder }} textStyle={{ color: colors.vermilionDark, fontSize: 13 }} onPress={() => grade(1)} />
          <Button label="Con ayuda" height={56} style={{ flex: 1, borderRadius: 14 }} textStyle={{ fontSize: 13 }} onPress={() => grade(2)} />
          <Button label="Sin ayuda" variant="primary" height={56} style={{ flex: 1, borderRadius: 14 }} textStyle={{ fontSize: 13 }} disabled={helped} onPress={() => grade(3)} />
        </View>
      </View>
    </Screen>
  );
}
